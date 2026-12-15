// Fixed-window rate limits for the crawl API.
//
// With UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN set, counts live in
// Redis and are shared by every server instance (what you want on Vercel or
// any multi-instance host). Without them, counts are kept in this process's
// memory: fine for a single server, weaker on serverless.
// Server-only. No SDK needed: Upstash's REST API is plain fetch.

type Result = { ok: boolean; retryAfterSec: number };

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL?.replace(/\/+$/, "");
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

export const sharedRateLimits = Boolean(REDIS_URL && REDIS_TOKEN);

// ── In-memory fallback ──────────────────────────────────────────────
const memory = new Map<string, { count: number; resetAt: number }>();
let lastSweep = 0;

function hitMemory(key: string, limit: number, windowSec: number): Result {
  const now = Date.now();
  if (now - lastSweep > 60_000) {
    lastSweep = now;
    for (const [k, w] of memory) if (w.resetAt <= now) memory.delete(k);
  }
  let w = memory.get(key);
  if (!w || w.resetAt <= now) {
    w = { count: 0, resetAt: now + windowSec * 1000 };
    memory.set(key, w);
  }
  w.count++;
  return { ok: w.count <= limit, retryAfterSec: Math.ceil((w.resetAt - now) / 1000) };
}

// ── Upstash Redis ───────────────────────────────────────────────────
async function hitRedis(key: string, limit: number, windowSec: number): Promise<Result> {
  const res = await fetch(`${REDIS_URL}/pipeline`, {
    method: "POST",
    headers: { authorization: `Bearer ${REDIS_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify([
      ["INCR", key],
      ["EXPIRE", key, String(windowSec), "NX"],
      ["TTL", key],
    ]),
    signal: AbortSignal.timeout(2_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Upstash ${res.status}`);
  const [incr, , ttl] = (await res.json()) as { result: number }[];
  return { ok: incr.result <= limit, retryAfterSec: Math.max(1, ttl.result) };
}

/** Count one hit against `key`; ok=false once it goes over `limit` within the window. */
export async function rateLimit(key: string, limit: number, windowSec: number): Promise<Result> {
  if (limit <= 0) return { ok: true, retryAfterSec: 0 };
  if (sharedRateLimits) {
    try {
      return await hitRedis(`linkmap:rl:${key}`, limit, windowSec);
    } catch (e) {
      console.error("[rate-limit] Redis unavailable, using in-memory limits", e);
    }
  }
  return hitMemory(key, limit, windowSec);
}

/** Read a positive integer from an env var, or use the default. */
export function envInt(name: string, fallback: number): number {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}
