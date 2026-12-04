// POST /api/crawl  { url: string }
// Runs a crawl and streams progress back as newline-delimited JSON (NDJSON):
//   {"type":"start",...}\n{"type":"progress",...}\n ... {"type":"done","map":{...}}\n
//
// Dev/v0 version: the crawl runs inside this request. That's fine locally, but
// Vercel functions have time limits, so the next milestone moves crawlSite()
// into a Trigger.dev background job. The crawler code doesn't change.

import { crawlSite, CrawlError, DEFAULT_CRAWL_OPTIONS, type CrawlStreamEvent } from "@/lib/crawler";

export const maxDuration = 300; // seconds (Vercel caps this by plan)

// Very simple in-memory "one crawl per visitor at a time".
// Resets on restart and isn't shared between servers: fine for dev,
// replace with Upstash rate limiting + Turnstile before launch.
const activeVisitors = new Set<string>();

function visitorKey(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export async function POST(req: Request) {
  let url: unknown;
  try {
    ({ url } = await req.json());
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (typeof url !== "string" || url.length > 2048) {
    return Response.json({ error: "Please provide a URL" }, { status: 400 });
  }

  const visitor = visitorKey(req);
  if (activeVisitors.has(visitor)) {
    return Response.json({ error: "You already have a crawl running" }, { status: 429 });
  }
  activeVisitors.add(visitor);

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: CrawlStreamEvent) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          // client disconnected
        }
      };

      try {
        send({ type: "start", startUrl: url });
        const map = await crawlSite(
          { ...DEFAULT_CRAWL_OPTIONS, startUrl: url },
          {
            signal: req.signal, // fires if the user cancels / closes the tab
            onProgress: (p) => send({ type: "progress", ...p }),
          },
        );
        send({ type: "done", map });
      } catch (e) {
        // CrawlErrors are written for users; anything else is a bug: log it, show a generic message.
        const message = e instanceof CrawlError ? e.message : "Something went wrong while crawling this site";
        if (!(e instanceof CrawlError)) console.error("[crawl]", e);
        send({ type: "error", message });
      } finally {
        activeVisitors.delete(visitor);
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
    },
  });
}
