// robots.txt: which paths we may crawl, crawl delay, and sitemap locations.

import robotsParser from "robots-parser";

import { fetchPage } from "./fetch-page";
import { BOT_NAME } from "./types";

export type Robots = {
  isAllowed: (url: string) => boolean;
  /** Seconds between requests the site asks for, if any. */
  crawlDelaySec: number | null;
  sitemaps: string[];
};

export async function loadRobots(
  origin: string,
  userAgent: string,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<Robots> {
  const robotsUrl = new URL("/robots.txt", origin).toString();
  const res = await fetchPage(robotsUrl, { userAgent, timeoutMs, signal, accept: "text" });

  // No robots.txt (404) or unreadable: everything allowed.
  if (!res.body || (res.status !== null && res.status >= 400)) {
    return { isAllowed: () => true, crawlDelaySec: null, sitemaps: [] };
  }

  const robots = robotsParser(robotsUrl, res.body);
  const botName = BOT_NAME; // match "User-agent: LinkMapBot" groups (falls back to "*")

  return {
    isAllowed: (url) => robots.isAllowed(url, botName) !== false,
    crawlDelaySec: robots.getCrawlDelay(botName) ?? null,
    sitemaps: robots.getSitemaps(),
  };
}
