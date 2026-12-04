// Public API of the crawler. Pure TypeScript (Node built-ins allowed):
// no Next.js or React imports anywhere in src/lib/crawler.
//
// NOTE: crawl.ts uses node:dns, so only import crawlSite from server code
// (API routes, background jobs). The browser-safe bits live in ./types and ./url.

export { crawlSite, CrawlError } from "./crawl";
export * from "./types";
export { normalizeStartUrl } from "./url";
