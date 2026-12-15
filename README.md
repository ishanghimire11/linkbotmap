# Link Map

Paste a website address and get a map of how its pages link to each other.
Link Map finds **orphan pages** (in the sitemap, but nothing links to them),
**buried pages** (4+ clicks from the homepage), **weakly linked** pages and
**broken links**, and shows them as a tree, a network map or a sortable table
with CSV export.

No accounts. Maps are saved in the visitor's browser (IndexedDB) and can be
downloaded as a file and opened again later.

## How it works

- `POST /api/crawl` crawls the site breadth-first (`src/lib/crawler/`) and
  streams progress back as newline-delimited JSON.
- The crawler follows robots.txt, reads sitemaps, sends about 4 requests per
  second at most, and stops at 200 pages, 3 clicks deep, or after 200 seconds
  (it returns a partial map instead of timing out).
- It refuses private and internal addresses, checked both before each request
  and again when connecting (so DNS rebinding can't get around it), and only
  uses ports 80 and 443.
- The browser draws the map with Sigma.js and stores it with `idb-keyval`.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Tests: `npx vitest run`.

## Deploy

### Vercel (recommended)

1. Push the repo to GitHub and import it in Vercel. No build settings needed.
2. Set environment variables (see `.env.example`). The important ones:
   - `NEXT_PUBLIC_SITE_URL`: your domain, e.g. `https://linkmap.example`.
     Optional on Vercel, since the production domain is picked up automatically.
   - `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`: strongly
     recommended. Serverless functions don't share memory, so without Redis
     the per-hour limits only apply per instance.
3. The crawl route sets `maxDuration = 300` seconds. Check that your Vercel plan
   allows it. If it allows less, lower `maxDurationMs` in
   `src/lib/crawler/types.ts` to leave about a minute of headroom.

### Any Node host (VPS, Docker, Railway, Fly, Render…)

```bash
npm ci
npm run build
npm start          # listens on $PORT, default 3000
```

- Put it behind a reverse proxy (nginx, Caddy…) that terminates HTTPS and sets
  `X-Forwarded-For` / `X-Real-IP`. Rate limits use those headers to identify
  visitors. Without a proxy every visitor looks the same.
- Don't buffer `/api/crawl` responses. The route sends `X-Accel-Buffering: no`
  for nginx, and other proxies may need it turned off by hand.
- Allow requests to run at least 4 to 5 minutes (e.g. nginx `proxy_read_timeout 300s`).
- One server needs no Redis: in-memory limits work fine there.

## Configuration

All optional. See `.env.example`.

| Variable | Default | What it does |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Vercel domain, or `http://localhost:3000` | Metadata, sitemap and the crawler's user-agent link |
| `NEXT_PUBLIC_CONTACT_EMAIL` | none | Shown on `/bot` for site owners |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | none | Shared rate limits across instances |
| `CRAWL_LIMIT_PER_IP_PER_HOUR` | 20 | Crawls one visitor can start per hour |
| `CRAWL_LIMIT_PER_SITE_PER_HOUR` | 10 | Crawls of the same site per hour, from anyone |
| `MAX_CONCURRENT_CRAWLS` | 8 | Crawls running at once on one instance |

Set any limit to `0` to turn it off. Crawl size limits (pages, depth, speed)
are in `DEFAULT_CRAWL_OPTIONS` in `src/lib/crawler/types.ts`.

## The crawler

LinkMapBot identifies itself as
`Mozilla/5.0 (compatible; LinkMapBot/1.0; +<your site>/bot)`. The `/bot` page
explains what it does and how to block it. Site owners can opt out with:

```
User-agent: LinkMapBot
Disallow: /
```
