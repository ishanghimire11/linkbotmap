// URL cleanup: the quiet hero. Decides whether /about, /about/, /About and
// /about?utm_source=x are one page or four. Pure functions, easy to test.

const TRACKING_PARAMS = new Set([
  "gclid",
  "fbclid",
  "msclkid",
  "mc_cid",
  "mc_eid",
  "_hsenc",
  "_hsmi",
  "igshid",
]);

// File types that are not web pages: skip them entirely.
const NON_PAGE_EXTENSIONS = new Set([
  "pdf", "jpg", "jpeg", "png", "gif", "svg", "webp", "avif", "ico", "bmp", "tif", "tiff",
  "mp4", "mov", "avi", "webm", "mkv", "mp3", "wav", "ogg", "m4a",
  "zip", "rar", "7z", "gz", "tar", "dmg", "exe", "msi", "apk",
  "css", "js", "mjs", "json", "xml", "rss", "txt", "csv",
  "doc", "docx", "xls", "xlsx", "ppt", "pptx", "odt", "ods",
  "woff", "woff2", "ttf", "otf", "eot",
]);

/** Turn what the user typed into a valid absolute URL. Throws if it's junk. */
export function normalizeStartUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) throw new Error("Empty URL");

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const url = new URL(withProtocol); // throws on "hello world"

  if (!url.hostname.includes(".")) {
    throw new Error("Invalid hostname"); // blocks "hello", "localhost"
  }
  url.hash = "";
  return url.toString();
}

/** example.com and www.example.com count as the same site. */
export function stripWww(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, "");
}

export type SiteScope = {
  /** Host of the (final) start URL, e.g. "www.wright.edu" */
  host: string;
  /** Host without www, e.g. "wright.edu" */
  rootHost: string;
  protocol: "http:" | "https:";
  includeSubdomains: boolean;
};

export function makeScope(startUrl: string, includeSubdomains: boolean): SiteScope {
  const u = new URL(startUrl);
  return {
    host: u.hostname.toLowerCase(),
    rootHost: stripWww(u.hostname),
    protocol: u.protocol === "http:" ? "http:" : "https:",
    includeSubdomains,
  };
}

export function isInternalHost(hostname: string, scope: SiteScope): boolean {
  const h = stripWww(hostname);
  if (h === scope.rootHost) return true;
  return scope.includeSubdomains && h.endsWith(`.${scope.rootHost}`);
}

export function hasNonPageExtension(pathname: string): boolean {
  const last = pathname.split("/").pop() ?? "";
  const dot = last.lastIndexOf(".");
  if (dot === -1) return false;
  return NON_PAGE_EXTENSIONS.has(last.slice(dot + 1).toLowerCase());
}

/**
 * Normalize a link found on a page.
 * Returns null for links we should ignore (mailto:, #anchors, files, junk).
 */
export function normalizeLink(href: string, baseUrl: string): URL | null {
  const raw = href.trim();
  if (!raw || raw.startsWith("#")) return null;
  if (/^(mailto|tel|javascript|data|sms|ftp|file|blob):/i.test(raw)) return null;

  let url: URL;
  try {
    url = new URL(raw, baseUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  url.hash = "";
  url.username = "";
  url.password = "";

  // Drop tracking params, then sort the rest so ?a=1&b=2 == ?b=2&a=1
  const kept: [string, string][] = [];
  url.searchParams.forEach((value, key) => {
    const k = key.toLowerCase();
    if (k.startsWith("utm_") || TRACKING_PARAMS.has(k)) return;
    kept.push([key, value]);
  });
  kept.sort(([a], [b]) => a.localeCompare(b));
  url.search = "";
  for (const [k, v] of kept) url.searchParams.append(k, v);

  // "/about/" -> "/about" (but keep the root "/")
  if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
    url.pathname = url.pathname.replace(/\/+$/, "");
  }

  return url;
}

/**
 * Canonical key for an internal page: unify www/non-www and http/https with
 * the start URL so the same page never shows up twice.
 */
export function canonicalInternalUrl(url: URL, scope: SiteScope): string {
  const u = new URL(url.toString());
  if (stripWww(u.hostname) === scope.rootHost) u.hostname = scope.host;
  u.protocol = scope.protocol;
  return u.toString();
}

/** "/admissions?tab=1" for display. */
export function displayPath(urlString: string, scope?: SiteScope): string {
  const u = new URL(urlString);
  const path = `${u.pathname}${u.search}`;
  if (scope && u.hostname !== scope.host) return `${u.hostname}${path}`;
  return path;
}
