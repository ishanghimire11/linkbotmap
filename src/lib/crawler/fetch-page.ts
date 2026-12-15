// Fetch one URL safely: manual redirects (each hop SSRF-checked), timeout,
// and a max body size so a huge file can't eat our memory.

import { Agent, fetch } from "undici";

import { isAllowedPort, isPublicHost, safeLookup } from "./ssrf";

// Every connection goes through safeLookup, so private addresses are refused
// at connect time too (not just in the pre-check below).
const dispatcher = new Agent({
  connect: { lookup: safeLookup, timeout: 10_000, autoSelectFamily: true }, // try IPv6 and IPv4, like browsers do
  keepAliveTimeout: 10_000,
  connections: 16,
});

const MAX_REDIRECTS = 5;
const MAX_BODY_BYTES = 5 * 1024 * 1024; // 5 MB is plenty for HTML

export type FetchResult = {
  /** URL after redirects. */
  finalUrl: string;
  status: number | null;
  contentType: string | null;
  /** HTML/XML text, only for text responses under the size cap. */
  body: string | null;
  error?: string;
};

type FetchOpts = {
  userAgent: string;
  timeoutMs: number;
  signal?: AbortSignal;
  /** Which content types to read the body for. */
  accept: "html" | "xml" | "text";
};

function wantsBody(contentType: string | null, accept: FetchOpts["accept"]): boolean {
  const ct = (contentType ?? "").toLowerCase();
  // robots.txt / sitemaps are often served without a content-type: read them anyway.
  if (!ct && accept !== "html") return true;
  if (accept === "html") return ct.includes("text/html") || ct.includes("application/xhtml+xml");
  if (accept === "xml") return ct.includes("xml") || ct.includes("text/plain");
  return ct.startsWith("text/") || ct.includes("xml");
}

async function readCapped(res: Awaited<ReturnType<typeof fetch>>, maxBytes: number): Promise<string | null> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null; // too big
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder("utf-8").decode(merged);
}

export async function fetchPage(url: string, opts: FetchOpts): Promise<FetchResult> {
  let current = url;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const u = new URL(current);
    if (!isAllowedPort(u)) {
      return { finalUrl: current, status: null, contentType: null, body: null, error: "Blocked: non-standard port" };
    }
    if (!(await isPublicHost(u.hostname))) {
      return { finalUrl: current, status: null, contentType: null, body: null, error: "Blocked: private or unresolvable address" };
    }

    const timeout = AbortSignal.timeout(opts.timeoutMs);
    const signal = opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout;

    let res: Awaited<ReturnType<typeof fetch>>;
    try {
      res = await fetch(current, {
        dispatcher,
        redirect: "manual",
        signal,
        headers: {
          "user-agent": opts.userAgent,
          accept:
            opts.accept === "html"
              ? "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5"
              : "application/xml,text/xml,text/plain;q=0.9,*/*;q=0.5",
        },
      });
    } catch (e) {
      if (opts.signal?.aborted) throw e; // crawl cancelled: bubble up
      const msg = timeout.aborted ? "Timed out" : "Network error";
      return { finalUrl: current, status: null, contentType: null, body: null, error: msg };
    }

    // Follow redirects ourselves so every hop gets the SSRF check.
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      await res.body?.cancel();
      if (!location) {
        return { finalUrl: current, status: res.status, contentType: null, body: null, error: "Redirect without location" };
      }
      current = new URL(location, current).toString();
      continue;
    }

    const contentType = res.headers.get("content-type");
    if (!wantsBody(contentType, opts.accept)) {
      await res.body?.cancel();
      return { finalUrl: current, status: res.status, contentType, body: null };
    }

    const body = await readCapped(res, MAX_BODY_BYTES);
    if (body === null) {
      return { finalUrl: current, status: res.status, contentType, body: null, error: "Page too large" };
    }
    return { finalUrl: current, status: res.status, contentType, body };
  }

  return { finalUrl: current, status: null, contentType: null, body: null, error: "Too many redirects" };
}
