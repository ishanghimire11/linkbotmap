// Pull the <title> and every <a href> out of an HTML page.

import * as cheerio from "cheerio";

export type Extracted = {
  title: string | null;
  hrefs: string[];
  /** Base URL to resolve relative links against (<base href> or the page URL). */
  baseUrl: string;
  /** <meta name="robots" content="nofollow"> means: don't follow links on this page. */
  noFollow: boolean;
};

export function extractLinks(html: string, pageUrl: string): Extracted {
  const $ = cheerio.load(html);

  const rawTitle = $("title").first().text().replace(/\s+/g, " ").trim();
  const title = rawTitle ? rawTitle.slice(0, 200) : null;

  let baseUrl = pageUrl;
  const baseHref = $("base[href]").first().attr("href");
  if (baseHref) {
    try {
      baseUrl = new URL(baseHref, pageUrl).toString();
    } catch {
      // ignore broken <base>
    }
  }

  const robotsMeta = ($('meta[name="robots" i]').attr("content") ?? "").toLowerCase();
  const noFollow = robotsMeta.includes("nofollow") || robotsMeta.includes("none");

  const hrefs: string[] = [];
  $("a[href], area[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (href) hrefs.push(href);
  });

  return { title, hrefs, baseUrl, noFollow };
}
