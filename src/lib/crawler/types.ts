// Shared types for the crawler and the map UI.
// Pure TypeScript: no Next.js or React imports in src/lib/crawler, ever.

export type CrawlOptions = {
  /** What the user typed, e.g. "wright.edu" */
  startUrl: string;
  /** Max pages (nodes) to discover and fetch. */
  maxPages: number;
  /** Max clicks from the homepage. Pages at this depth are fetched, but
   *  new pages found on them are not added. */
  maxDepth: number;
  /** Treat sub.example.com as part of example.com */
  includeSubdomains: boolean;
  /** Parallel requests. Keep small (2–4) to be polite. */
  concurrency: number;
  /** Minimum gap between request starts, in ms (politeness). */
  minRequestIntervalMs: number;
  /** Per-request timeout, in ms. */
  requestTimeoutMs: number;
  /** User-agent sent to sites. Should contain BOT_NAME and a link to a page about the bot. */
  userAgent: string;
  /** Stop starting new requests after this long and return what we have (ms).
   *  Keeps the crawl inside the host's request time limit. */
  maxDurationMs: number;
};

/** The token sites use in robots.txt ("User-agent: LinkMapBot"). */
export const BOT_NAME = "LinkMapBot";

export function botUserAgent(infoUrl: string): string {
  return `Mozilla/5.0 (compatible; ${BOT_NAME}/1.0; +${infoUrl})`;
}

export const DEFAULT_CRAWL_OPTIONS: Omit<CrawlOptions, "startUrl"> = {
  maxPages: 200,
  maxDepth: 3,
  includeSubdomains: false,
  concurrency: 4,
  minRequestIntervalMs: 250, // ~4 requests/sec max
  requestTimeoutMs: 10_000,
  userAgent: botUserAgent("https://example.com/bot"), // the API route replaces this with the real site's /bot page
  maxDurationMs: 200_000, // the route's maxDuration is 300s: leaves room for the sitemap step and slow last requests
};

export type CrawlPage = {
  id: number;
  /** Normalized absolute URL (the node key). */
  url: string;
  /** Path + query, for display ("/admissions"). */
  path: string;
  title: string | null;
  /** Clicks from the homepage. null = never reached through links (sitemap only). */
  depth: number | null;
  /** HTTP status of the final response. null = not fetched. */
  status: number | null;
  /** Where a redirect ended up, if it redirected. */
  redirectedTo?: string;
  inSitemap: boolean;
  /** "link" = discovered by following links, "sitemap" = only in sitemap.xml */
  foundBy: "link" | "sitemap";
  /** Why the page couldn't be fetched/parsed, if it failed. */
  error?: string;
};

/** [fromPageId, toPageId] */
export type CrawlLink = [number, number];

export type ExternalDomain = { domain: string; count: number };

export type SiteMap = {
  id: string;
  site: string; // hostname, e.g. "www.wright.edu"
  startUrl: string; // final start URL after redirects
  crawledAt: string; // ISO date
  durationMs: number;
  limits: Pick<CrawlOptions, "maxPages" | "maxDepth" | "includeSubdomains">;
  pages: CrawlPage[];
  links: CrawlLink[];
  external: ExternalDomain[];
  stats: {
    pagesFetched: number;
    sitemapUrls: number;
    truncated: boolean;
    hitPageLimit: boolean;
    hitDepthLimit: boolean;
    /** Stopped early because the crawl ran out of time. Optional: older saved maps don't have it. */
    hitTimeLimit?: boolean;
    robotsBlocked: number;
  };
};

export type CrawlProgress = {
  fetched: number;
  discovered: number;
  depth: number;
  currentUrl?: string;
};

export type CrawlCallbacks = {
  onProgress?: (p: CrawlProgress) => void;
  signal?: AbortSignal;
};

/** Events streamed from /api/crawl as newline-delimited JSON. */
export type CrawlStreamEvent =
  | { type: "start"; startUrl: string }
  | ({ type: "progress" } & CrawlProgress)
  | { type: "done"; map: SiteMap }
  | { type: "error"; message: string };
