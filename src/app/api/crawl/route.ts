// POST /api/crawl  { url: string }
// Runs a crawl and streams progress back as newline-delimited JSON (NDJSON):
//   {"type":"start",...}\n{"type":"progress",...}\n ... {"type":"done","map":{...}}\n
//
// The crawl runs inside this request. crawlSite() stops starting new requests
// after DEFAULT_CRAWL_OPTIONS.maxDurationMs and returns a partial map, so it
// finishes well inside maxDuration below.
//
// Abuse limits (all configurable with env vars, see README):
//  - one crawl at a time per visitor, and a cap on crawls running at once on this server
//  - crawls per visitor per hour
//  - crawls of the same site per hour (so nobody can use us to hammer one site)

import {
  botUserAgent,
  crawlSite,
  CrawlError,
  DEFAULT_CRAWL_OPTIONS,
  normalizeStartUrl,
  type CrawlStreamEvent,
} from "@/lib/crawler";
import { envInt, rateLimit } from "@/lib/rate-limit";
import { SITE_URL } from "@/lib/site";

export const maxDuration = 300; // seconds; platforms cap this by plan
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4_096;
const PER_IP_PER_HOUR = envInt("CRAWL_LIMIT_PER_IP_PER_HOUR", 20);
const PER_SITE_PER_HOUR = envInt("CRAWL_LIMIT_PER_SITE_PER_HOUR", 10);
const MAX_CONCURRENT = envInt("MAX_CONCURRENT_CRAWLS", 8);

const USER_AGENT = botUserAgent(`${SITE_URL}/bot`);

// Per-process: who has a crawl running right now.
const activeVisitors = new Set<string>();

function clientIp(req: Request): string {
  // Set by Vercel and by most reverse proxies (nginx, Caddy, Cloudflare...).
  return (
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

/** Browsers send Origin on POST: only accept calls from our own pages. */
function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // not a browser (curl etc.): rate limits still apply
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  const allowed = new Set(
    [req.headers.get("x-forwarded-host"), req.headers.get("host"), new URL(SITE_URL).host].filter(Boolean) as string[],
  );
  return allowed.has(originHost);
}

function jsonError(message: string, status: number, retryAfterSec?: number) {
  return Response.json(
    { error: message },
    { status, headers: retryAfterSec ? { "retry-after": String(retryAfterSec) } : undefined },
  );
}

function minutes(sec: number) {
  const m = Math.max(1, Math.ceil(sec / 60));
  return `${m} minute${m === 1 ? "" : "s"}`;
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("Cross-site requests aren't allowed", 403);

  // ── Parse and validate ──────────────────────────────────────────
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return jsonError("Request too large", 413);
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return jsonError("Request too large", 413);

  let url: unknown;
  try {
    ({ url } = JSON.parse(raw));
  } catch {
    return jsonError("Invalid JSON body", 400);
  }
  if (typeof url !== "string" || !url.trim() || url.length > 2048) {
    return jsonError("Please provide a URL", 400);
  }
  let host: string;
  try {
    host = new URL(normalizeStartUrl(url)).hostname.replace(/^www\./, "");
  } catch {
    return jsonError("That doesn't look like a valid website address", 400);
  }

  // ── Limits ──────────────────────────────────────────────────────
  const ip = clientIp(req);
  if (activeVisitors.has(ip)) {
    return jsonError("You already have a crawl running. Wait for it to finish, then try again.", 429, 30);
  }
  if (MAX_CONCURRENT > 0 && activeVisitors.size >= MAX_CONCURRENT) {
    return jsonError("Link Map is busy right now. Try again in a minute.", 503, 60);
  }

  const perIp = await rateLimit(`ip:${ip}`, PER_IP_PER_HOUR, 3600);
  if (!perIp.ok) {
    return jsonError(`You've mapped a lot of sites this hour. Try again in ${minutes(perIp.retryAfterSec)}.`, 429, perIp.retryAfterSec);
  }
  const perSite = await rateLimit(`site:${host}`, PER_SITE_PER_HOUR, 3600);
  if (!perSite.ok) {
    return jsonError(
      `${host} has been mapped many times this hour. To be polite to it, try again in ${minutes(perSite.retryAfterSec)}.`,
      429,
      perSite.retryAfterSec,
    );
  }

  activeVisitors.add(ip);

  // ── Crawl, streaming progress ───────────────────────────────────
  const encoder = new TextEncoder();
  const startedAt = Date.now();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: CrawlStreamEvent) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          // client disconnected
        }
      };

      let outcome = "ok";
      let pages = 0;
      try {
        send({ type: "start", startUrl: url });
        const map = await crawlSite(
          { ...DEFAULT_CRAWL_OPTIONS, userAgent: USER_AGENT, startUrl: url },
          {
            signal: req.signal, // fires if the user cancels / closes the tab
            onProgress: (p) => send({ type: "progress", ...p }),
          },
        );
        pages = map.pages.length;
        if (map.stats.truncated) outcome = "partial";
        send({ type: "done", map });
      } catch (e) {
        // CrawlErrors are written for users; anything else is a bug: log it, show a generic message.
        const message = e instanceof CrawlError ? e.message : "Something went wrong while crawling this site. Try again.";
        outcome = e instanceof CrawlError ? "refused" : "error";
        if (!(e instanceof CrawlError)) console.error("[crawl]", host, e);
        send({ type: "error", message });
      } finally {
        activeVisitors.delete(ip);
        // One line per crawl for your logs (no IPs).
        console.log(JSON.stringify({ event: "crawl", host, outcome, pages, ms: Date.now() - startedAt }));
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
      "x-accel-buffering": "no", // nginx: don't buffer the progress stream
    },
  });
}
