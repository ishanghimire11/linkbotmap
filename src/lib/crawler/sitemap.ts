// sitemap.xml: the list of pages the site says it has. Comparing it with what
// we reach through links is how we find orphan pages.

import { fetchPage } from "./fetch-page";

const MAX_SITEMAP_FILES = 10;
const MAX_SITEMAP_URLS = 5_000;

function decodeXml(s: string): string {
  return s
    .replace(/^<!\[CDATA\[/, "")
    .replace(/\]\]>$/, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .trim();
}

export function parseSitemapXml(xml: string): { isIndex: boolean; locs: string[] } {
  const isIndex = /<sitemapindex[\s>]/i.test(xml);
  const locs: string[] = [];
  const re = /<loc>([\s\S]*?)<\/loc>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    const loc = decodeXml(m[1]);
    if (loc) locs.push(loc);
  }
  return { isIndex, locs };
}

/** Fetch sitemaps (following sitemap indexes) and return every page URL listed. */
export async function loadSitemapUrls(
  origin: string,
  robotsSitemaps: string[],
  userAgent: string,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<string[]> {
  const queue = robotsSitemaps.length > 0 ? [...robotsSitemaps] : [new URL("/sitemap.xml", origin).toString()];
  const seenFiles = new Set<string>();
  const urls = new Set<string>();

  while (queue.length > 0 && seenFiles.size < MAX_SITEMAP_FILES && urls.size < MAX_SITEMAP_URLS) {
    const file = queue.shift()!;
    if (seenFiles.has(file) || file.endsWith(".gz")) continue; // gzipped sitemaps: TODO
    seenFiles.add(file);

    const res = await fetchPage(file, { userAgent, timeoutMs, signal, accept: "xml" });
    if (!res.body || (res.status !== null && res.status >= 400)) continue;

    const { isIndex, locs } = parseSitemapXml(res.body);
    for (const loc of locs) {
      if (isIndex) queue.push(loc);
      else if (urls.size < MAX_SITEMAP_URLS) urls.add(loc);
    }
  }

  return [...urls];
}
