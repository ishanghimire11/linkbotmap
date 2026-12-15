// The crawler: breadth-first, level by level, polite, with hard limits.
//
// Why level by level? With parallel requests, a plain queue can discover a
// page through a long path before the short one. Finishing depth 0, then
// depth 1, then depth 2... guarantees every page gets its *shortest* depth.

import { extractLinks } from "./extract";
import { fetchPage, type FetchResult } from "./fetch-page";
import { loadRobots } from "./robots";
import { loadSitemapUrls } from "./sitemap";
import type {
  CrawlCallbacks,
  CrawlLink,
  CrawlOptions,
  CrawlPage,
  SiteMap,
} from "./types";
import {
  canonicalInternalUrl,
  displayPath,
  hasNonPageExtension,
  isInternalHost,
  makeScope,
  normalizeLink,
  normalizeStartUrl,
  stripWww,
} from "./url";

export class CrawlError extends Error {}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function checkAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new CrawlError("Crawl cancelled");
}

/** Run fn over items with at most `limit` in flight. */
async function runPool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const item = items[i++];
      await fn(item);
    }
  });
  await Promise.all(workers);
}

export async function crawlSite(options: CrawlOptions, callbacks: CrawlCallbacks = {}): Promise<SiteMap> {
  const { signal, onProgress } = callbacks;
  const startedAt = Date.now();
  const deadline = startedAt + options.maxDurationMs;
  const fetchOpts = { userAgent: options.userAgent, timeoutMs: options.requestTimeoutMs, signal };

  let typedUrl: string;
  try {
    typedUrl = normalizeStartUrl(options.startUrl);
  } catch {
    throw new CrawlError("That doesn't look like a valid URL");
  }
  let startRes = await fetchPage(typedUrl, { ...fetchOpts, accept: "html" });

  // Typed "example.com" and HTTPS didn't answer? Some small sites are still HTTP-only.
  const typedProtocol = /^\s*https?:\/\//i.test(options.startUrl);
  if (!typedProtocol && startRes.status === null && !startRes.error?.startsWith("Blocked")) {
    checkAborted(signal);
    const httpUrl = typedUrl.replace(/^https:/, "http:");
    const httpRes = await fetchPage(httpUrl, { ...fetchOpts, accept: "html" });
    if (httpRes.status !== null) {
      startRes = httpRes;
      typedUrl = httpUrl;
    }
  }

  if (startRes.error === "Blocked: non-standard port") {
    throw new CrawlError("Only regular web addresses can be mapped (no custom ports like :8080).");
  }
  if (startRes.error?.startsWith("Blocked")) {
    throw new CrawlError("That address points to a private network, so it can't be crawled.");
  }
  if (startRes.error && !startRes.body) {
    const host = new URL(typedUrl).hostname;
    throw new CrawlError(
      startRes.error === "Timed out"
        ? `${host} took too long to respond. The site may be slow or down. Try again later.`
        : `We couldn't reach ${host}. Check the address, or the site may be down.`,
    );
  }
  if (startRes.status !== null && startRes.status >= 400) {
    throw new CrawlError(homepageErrorMessage(startRes.status));
  }

  const startNormalized = normalizeLink(startRes.finalUrl, startRes.finalUrl);
  if (!startNormalized) throw new CrawlError("Invalid start URL");
  const scope = makeScope(startNormalized.toString(), options.includeSubdomains);
  const startUrl = canonicalInternalUrl(startNormalized, scope);

  // 2. robots.txt + politeness
  const robots = await loadRobots(startUrl, options.userAgent, options.requestTimeoutMs, signal);
  if (!robots.isAllowed(startUrl)) {
    throw new CrawlError("This site's robots.txt doesn't allow crawling");
  }
  const crawlDelayMs = robots.crawlDelaySec ? Math.min(robots.crawlDelaySec * 1000, 2_000) : 0; 
  const intervalMs = Math.max(options.minRequestIntervalMs, crawlDelayMs);
  const concurrency = crawlDelayMs > 0 ? 1 : options.concurrency;

  let nextRequestAt = 0;
  async function waitTurn() {
    const now = Date.now();
    const at = Math.max(now, nextRequestAt);
    nextRequestAt = at + intervalMs;
    if (at > now) await sleep(at - now);
  }
 
  // 3. Graph state
  const pages: CrawlPage[] = [];
  const idByUrl = new Map<string, number>();
  const linkKeys = new Set<string>();
  const links: CrawlLink[] = [];
  const external = new Map<string, number>();
  let hitPageLimit = false;
  let hitDepthLimit = false;
  let hitTimeLimit = false;
  let robotsBlocked = 0;
  let fetched = 0;

  function addPage(url: string, depth: number | null, foundBy: CrawlPage["foundBy"]): number {
    const id = pages.length;
    pages.push({
      id,
      url,
      path: displayPath(url, scope),
      title: null,
      depth,
      status: null,
      inSitemap: false,
      foundBy,
    });
    idByUrl.set(url, id);
    return id;
  }

  function addLink(from: number, to: number) {
    if (from === to) return;
    const key = `${from}>${to}`;
    if (linkKeys.has(key)) return;
    linkKeys.add(key);
    links.push([from, to]);
  }

  /** Fetch one page, record its info, return ids of NEW pages it revealed. */
  async function processPage(id: number, depth: number, prefetched?: FetchResult): Promise<number[]> {
    checkAborted(signal);
    const page = pages[id];

    if (!robots.isAllowed(page.url)) {
      page.error = "Blocked by robots.txt";
      robotsBlocked++;
      return [];
    }

    let res = prefetched;
    if (!res) {
      // Out of time: leave the rest unfetched and return a partial map.
      if (Date.now() >= deadline) {
        hitTimeLimit = true;
        return [];
      }
      await waitTurn();
      checkAborted(signal);
      res = await fetchPage(page.url, { ...fetchOpts, accept: "html" });
    }
    fetched++;

    page.status = res.status;
    if (res.error) page.error = res.error;
    const finalNormalized = normalizeLink(res.finalUrl, res.finalUrl);
    const finalKey = finalNormalized ? canonicalInternalUrl(finalNormalized, scope) : page.url;
    if (finalKey !== page.url) page.redirectedTo = res.finalUrl;

    onProgress?.({ fetched, discovered: pages.length, depth, currentUrl: page.url });

    if (!res.body) return [];
    if (res.status !== null && res.status >= 400) return [];

    // Redirected off-site? Don't read its links.
    const finalHost = new URL(res.finalUrl).hostname;
    if (!isInternalHost(finalHost, scope)) {
      page.error = "Redirects to another site";
      return [];
    }

    // Redirected to a different page on the same site (e.g. /old -> /new)?
    // Draw it as one link to the target instead of copying the target's links.
    if (finalKey !== page.url) {
      let targetId = idByUrl.get(finalKey);
      const isNew = targetId === undefined;
      if (isNew) {
        if (depth >= options.maxDepth) {
          hitDepthLimit = true; // there are pages deeper than we go
          return [];
        }
        if (pages.length >= options.maxPages) {
          hitPageLimit = true; // there are more pages than we allow
          return [];
        }
        targetId = addPage(finalKey, depth + 1, "link");
      }
      addLink(id, targetId!);
      return isNew ? [targetId!] : [];
    }

    const { title, hrefs, baseUrl, noFollow } = extractLinks(res.body, res.finalUrl);
    page.title = title;
    if (noFollow) return [];

    const discovered: number[] = [];
    for (const href of hrefs) {
      const link = normalizeLink(href, baseUrl);
      if (!link) continue;

      if (!isInternalHost(link.hostname, scope)) {
        const domain = stripWww(link.hostname);
        external.set(domain, (external.get(domain) ?? 0) + 1);
        continue;
      }
      if (hasNonPageExtension(link.pathname)) continue;

      const target = canonicalInternalUrl(link, scope);
      let targetId = idByUrl.get(target);

      if (targetId === undefined) {
        if (depth >= options.maxDepth) {
          hitDepthLimit = true;
          return [];
        }
        if (pages.length >= options.maxPages) {
          hitPageLimit = true;
          return [];
        }
        targetId = addPage(target, depth + 1, "link");
        discovered.push(targetId);
      }
      addLink(id, targetId);
    }
    return discovered;
  }

  // 4. Crawl level by level
  const homeId = addPage(startUrl, 0, "link");
  let frontier = await processPage(homeId, 0, startRes);

  for (let depth = 1; depth <= options.maxDepth && frontier.length > 0; depth++) {
    checkAborted(signal);
    const next: number[] = [];
    await runPool(frontier, concurrency, async (id) => {
      next.push(...(await processPage(id, depth)));
    });
    frontier = next;
  }

  // 5. Sitemap: mark pages, and find orphans (listed but never linked).
  //    Only trustworthy if the crawl wasn't cut short; otherwise "not reached"
  //    may just mean "beyond our page limit".
  let sitemapUrls: string[] = [];
  const truncated = hitPageLimit || hitDepthLimit || hitTimeLimit;
  try {
    // The sitemap step gets whatever time is left (at most 30s), never more.
    const budget = Math.max(1_000, Math.min(30_000, deadline + 30_000 - Date.now()));
    const sitemapSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(budget)]) : AbortSignal.timeout(budget);
    sitemapUrls = await loadSitemapUrls(startUrl, robots.sitemaps, options.userAgent, options.requestTimeoutMs, sitemapSignal);
  } catch (e) {
    checkAborted(signal);
    void e; // sitemap problems shouldn't fail the whole crawl
  }

  const orphanCap = options.maxPages;
  let orphansAdded = 0;
  for (const raw of sitemapUrls) {
    const link = normalizeLink(raw, startUrl);
    if (!link || !isInternalHost(link.hostname, scope) || hasNonPageExtension(link.pathname)) continue;
    const key = canonicalInternalUrl(link, scope);
    const existing = idByUrl.get(key);
    if (existing !== undefined) {
      pages[existing].inSitemap = true;
    } else if (!truncated && orphansAdded < orphanCap) {
      const id = addPage(key, null, "sitemap");
      pages[id].inSitemap = true;
      orphansAdded++;
    }
  }

  return {
    id: crypto.randomUUID(),
    site: scope.host,
    startUrl,
    crawledAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    limits: {
      maxPages: options.maxPages,
      maxDepth: options.maxDepth,
      includeSubdomains: options.includeSubdomains,
    },
    pages,
    links,
    external: [...external.entries()]
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 50),
    stats: {
      pagesFetched: fetched,
      sitemapUrls: sitemapUrls.length,
      truncated,
      hitPageLimit,
      hitDepthLimit,
      hitTimeLimit,
      robotsBlocked,
    },
  };
}

/** Plain-language reason a site's homepage refused us. */
function homepageErrorMessage(status: number): string {
  if (status === 401 || status === 403) {
    return "This site blocks automated tools like Link Map, often through a security service like Cloudflare. If it's your site, allow LinkMapBot in your firewall settings and try again.";
  }
  if (status === 404) {
    return "We couldn't find a homepage at that address. Check the URL and try again.";
  }
  if (status === 429) {
    return "This site is limiting requests right now. Wait a few minutes and try again.";
  }
  if (status >= 500) {
    return `The site's server had an error (HTTP ${status}). It may be down. Try again later.`;
  }
  return `The homepage returned an error (HTTP ${status}).`;
}
