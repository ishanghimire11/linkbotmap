// Run with: npx vitest   (install first: npm i -D vitest)
import { describe, expect, it } from "vitest";

import { computeInsights, issuesFor, pathFromHome } from "../../graph/insights";
import { isPrivateIp } from "../ssrf";
import { parseSitemapXml } from "../sitemap";
import type { SiteMap } from "../types";
import { canonicalInternalUrl, hasNonPageExtension, isInternalHost, makeScope, normalizeLink, normalizeStartUrl } from "../url";

const assert = {
  equal: (a: unknown, b: unknown, _m?: string) => expect(a).toEqual(b),
  deepEqual: (a: unknown, b: unknown) => expect(a).toEqual(b),
  throws: (fn: () => unknown) => expect(fn).toThrow(),
};

describe("crawler + insights", () => {
  it("normalizes start URLs, links, scope, sitemaps, IPs and computes insights", () => {
    assert.equal(normalizeStartUrl("wright.edu"), "https://wright.edu/");
    assert.equal(normalizeStartUrl("  HTTP://Wright.EDU/about#x "), "http://wright.edu/about");
    assert.throws(() => normalizeStartUrl("hello"));
    assert.throws(() => normalizeStartUrl("hello world"));
    assert.throws(() => normalizeStartUrl(""));

    const base = "https://www.wright.edu/academics/";
const n = (h: string) => normalizeLink(h, base)?.toString() ?? null;
assert.equal(n("/about/"), "https://www.wright.edu/about");
assert.equal(n("../about?utm_source=x&b=2&a=1#top"), "https://www.wright.edu/about?a=1&b=2");
assert.equal(n("cs"), "https://www.wright.edu/academics/cs");
assert.equal(n("mailto:a@b.com"), null);
assert.equal(n("#section"), null);
assert.equal(n("javascript:void(0)"), null);
assert.equal(n("tel:123"), null);
assert.equal(n("/"), "https://www.wright.edu/");
assert.equal(n("https://user:pw@www.wright.edu/x"), "https://www.wright.edu/x");

const scope = makeScope("https://www.wright.edu/", false);
assert.equal(isInternalHost("wright.edu", scope), true);
assert.equal(isInternalHost("WWW.wright.edu", scope), true);
assert.equal(isInternalHost("library.wright.edu", scope), false);
assert.equal(isInternalHost("library.wright.edu", makeScope("https://www.wright.edu/", true)), true);
assert.equal(isInternalHost("notwright.edu", makeScope("https://www.wright.edu/", true)), false);
assert.equal(canonicalInternalUrl(new URL("http://wright.edu/x"), scope), "https://www.wright.edu/x");
assert.equal(hasNonPageExtension("/files/report.PDF"), true);
assert.equal(hasNonPageExtension("/blog/v1.2-release"), false);
assert.equal(hasNonPageExtension("/about"), false);

const sm = parseSitemapXml(`<?xml version="1.0"?><urlset><url><loc>https://a.com/x?a=1&amp;b=2</loc></url><url><loc><![CDATA[https://a.com/y]]></loc></url></urlset>`);
assert.deepEqual(sm, { isIndex: false, locs: ["https://a.com/x?a=1&b=2", "https://a.com/y"] });
assert.equal(parseSitemapXml(`<sitemapindex><sitemap><loc>https://a.com/s1.xml</loc></sitemap></sitemapindex>`).isIndex, true);

for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.1.69", "172.20.0.1", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1", "0.0.0.0"]) assert.equal(isPrivateIp(ip), true, ip);
for (const ip of ["8.8.8.8", "130.108.1.1", "2606:4700::1111"]) assert.equal(isPrivateIp(ip), false, ip);

const page = (id: number, depth: number | null, extra: Partial<SiteMap["pages"][number]> = {}) =>
  ({ id, url: `https://a.com/${id}`, path: `/${id}`, title: `P${id}`, depth, status: depth === null ? null : 200, inSitemap: true, foundBy: depth === null ? "sitemap" : "link", ...extra }) as SiteMap["pages"][number];
const map: SiteMap = {
  id: "t", site: "a.com", startUrl: "https://a.com/", crawledAt: "", durationMs: 0,
  limits: { maxPages: 500, maxDepth: 3, includeSubdomains: false },
  pages: [page(0, 0), page(1, 1), page(2, 1), page(3, 2), page(4, 3, { status: 404 }), page(5, null)],
  links: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [1, 0], [2, 0]],
  external: [], stats: { pagesFetched: 5, sitemapUrls: 6, truncated: false, hitPageLimit: false, hitDepthLimit: false, robotsBlocked: 0 },
};
const ins = computeInsights(map);
assert.deepEqual(ins.inDegree, [2, 1, 1, 2, 1, 0]);
assert.deepEqual(ins.orphans, [5]);
assert.deepEqual(ins.weak.sort(), [1, 2, 4]);
assert.deepEqual(ins.deep, [4]);
assert.deepEqual(ins.broken, [4]);
assert.deepEqual(pathFromHome(ins, 4), [0, 1, 3, 4]);
assert.deepEqual(pathFromHome(ins, 5), []);
assert.deepEqual(pathFromHome(ins, 0), [0]);
assert.equal(issuesFor(map, ins, 5)[0].kind, "orphan");
assert.deepEqual(issuesFor(map, ins, 4).map((i) => i.kind), ["weak", "deep", "broken"]);
  });
});
