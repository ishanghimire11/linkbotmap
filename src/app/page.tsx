"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { DemoMap } from "@/components/home/demo-map";
import { Faq } from "@/components/home/faq";
import { Logo } from "@/components/logo";
import { BROKEN_COLOR, DEPTH_COLORS, ORPHAN_COLOR } from "@/components/map/colors";
import { ThemeToggle } from "@/components/theme-toggle";
import { useCrawl } from "@/hooks/use-crawl";
import { DEFAULT_CRAWL_OPTIONS } from "@/lib/crawler/types";
import { normalizeStartUrl } from "@/lib/crawler/url"; // NOT "@/lib/crawler": that pulls in server-only code
import { listMaps, parseMapFile, saveMap, type MapSummary } from "@/lib/storage/maps";

const FINDINGS = [
  { name: "Orphan pages", color: ORPHAN_COLOR, text: "In your sitemap, but nothing links to them." },
  { name: "Buried pages", color: DEPTH_COLORS[4], text: "Four or more clicks from the homepage." },
  { name: "Weakly linked", color: DEPTH_COLORS[1], text: "Only one page links to them." },
  { name: "Broken links", color: BROKEN_COLOR, text: "Links that end in errors or missing pages." },
];

const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function timeAgo(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function Home() {
  const router = useRouter();
  const { state, start, cancel } = useCrawl();
  const [userInput, setUserInput] = useState("");
  const [inputError, setInputError] = useState("");
  const [crawlingUrl, setCrawlingUrl] = useState("");
  const [recent, setRecent] = useState<MapSummary[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listMaps().then(setRecent).catch(() => setRecent([]));
  }, []);

  async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    let url: string;
    try {
      url = normalizeStartUrl(userInput);
    } catch {
      setInputError("Enter a website address, like yoursite.com");
      return;
    }
    setInputError("");
    setCrawlingUrl(new URL(url).hostname);

    // Send what they typed: if it has no "https://", the server may fall back to http:// for older sites.
    const map = await start(userInput.trim());
    if (!map) return;
    try {
      await saveMap(map);
    } catch {
      setInputError("The map is ready, but this browser wouldn't save it (private mode or full storage). Try another browser.");
      return;
    }
    router.push(`/map/${map.id}`);
  }

  async function handleOpenFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const map = parseMapFile(await file.text());
      await saveMap(map);
      router.push(`/map/${map.id}`);
    } catch (err) {
      setInputError(err instanceof Error ? err.message : "That file couldn't be opened");
    } finally {
      e.target.value = "";
    }
  }

  const running = state.status === "running";
  const progress = running ? state.progress : null;
  const percent = progress ? Math.min(100, Math.round((progress.fetched / Math.max(progress.discovered, 1)) * 100)) : 0;
  const error = inputError || (state.status === "error" ? state.message : "");

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-6">
        <Logo />
        <ThemeToggle />
      </header>

      <main className="flex-1">
        {/* ── Hero ─────────────────────────────────────────── */}
        <section className="mx-auto max-w-xl px-6 pb-16 pt-20 text-center sm:pt-28">
          <h1 className="text-4xl font-semibold leading-[1.08] tracking-[-0.035em] sm:text-5xl">
            See how every page on your site connects.
          </h1>
          <p className="mx-auto mt-4 max-w-md text-balance text-muted-foreground">
            Paste a URL. Get a map of your internal links, and the pages nothing links to.
          </p>

          <div className="mt-10 text-left">
            {running ? (
              <CrawlProgressCard
                host={crawlingUrl}
                fetched={progress?.fetched ?? 0}
                discovered={progress?.discovered ?? 0}
                depth={progress?.depth ?? 0}
                currentUrl={progress?.currentUrl ?? null}
                started={progress !== null}
                percent={percent}
                onCancel={cancel}
              />
            ) : (
              <form onSubmit={handleSubmit}>
                <label htmlFor="site-url" className="sr-only">
                  Website address
                </label>
                <div className="flex h-12 items-center rounded-xl border border-input bg-background pl-4 pr-1.5 transition-[border-color,box-shadow] focus-within:border-foreground/40 focus-within:ring-4 focus-within:ring-foreground/5">
                  <span aria-hidden className="select-none text-muted-foreground/70">
                    https://
                  </span>
                  <input
                    id="site-url"
                    placeholder="yoursite.com"
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    inputMode="url"
                    autoComplete="off"
                    autoFocus
                    aria-invalid={error ? true : undefined}
                    aria-describedby="url-help"
                    className="min-w-0 flex-1 bg-transparent px-0.5 outline-none placeholder:text-muted-foreground/50"
                  />
                  <button
                    type="submit"
                    disabled={!userInput.trim()}
                    className={`h-9 shrink-0 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-85 disabled:opacity-35 ${FOCUS_RING}`}
                  >
                    Map site
                  </button>
                </div>
              </form>
            )}

            <div id="url-help" className="mt-3 flex min-h-5 items-center justify-between gap-4 text-[13px]" aria-live="polite">
              {error ? (
                <p className="text-destructive">{error}</p>
              ) : running ? (
                <span />
              ) : (
                <p className="text-muted-foreground">Free up to {DEFAULT_CRAWL_OPTIONS.maxPages} pages. No sign-up.</p>
              )}
              {!running && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className={`shrink-0 rounded text-muted-foreground transition-colors hover:text-foreground ${FOCUS_RING}`}
                >
                  Open a map file
                </button>
              )}
              <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={handleOpenFile} />
            </div>
          </div>

          {/* Returning visitors: their maps, right under the box */}
          {recent.length > 0 && !running && (
            <div className="mt-12 text-left">
              <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Recent maps</h2>
              <ul className="mt-3 divide-y divide-border border-y border-border">
                {recent.slice(0, 5).map((m) => (
                  <li key={m.id}>
                    <Link
                      href={`/map/${m.id}`}
                      className={`group flex items-center gap-4 rounded-sm py-3 text-sm ${FOCUS_RING}`}
                    >
                      <span className="flex-1 truncate font-medium">{m.site}</span>
                      <span className="tabular-nums text-muted-foreground">{m.pages} {m.pages === 1 ? "page" : "pages"}</span>
                      <span className="w-16 text-right tabular-nums text-muted-foreground">{timeAgo(m.crawledAt)}</span>
                      <span aria-hidden className="text-muted-foreground transition-transform group-hover:translate-x-0.5">
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* ── Example map ──────────────────────────────────── */}
        <section aria-labelledby="example-heading" className="mx-auto max-w-5xl px-6 pb-24">
          <figure className="overflow-hidden rounded-2xl border border-border bg-[var(--band)]">
            <div className="map-stage flex justify-center px-6 py-10 sm:py-14">
              <DemoMap className="w-full max-w-[520px]" />
            </div>
            <figcaption className="flex flex-col gap-4 border-t border-border px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
              <span id="example-heading" className="text-sm text-muted-foreground">
                An example map of a small bakery&apos;s website. Each ring is one click further from the homepage.
              </span>
            </figcaption>
          </figure>

          <dl className="mt-12 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {FINDINGS.map((f) => (
              <div key={f.name}>
                <dt className="flex items-center gap-2 text-sm font-medium">
                  <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: f.color }} />
                  {f.name}
                </dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* ── FAQ ──────────────────────────────────────────── */}
        <section aria-labelledby="faq-heading" className="mx-auto max-w-2xl px-6 pb-28">
          <h2 id="faq-heading" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Questions
          </h2>
          <div className="mt-3">
            <Faq />
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-6 py-6 text-[13px] text-muted-foreground sm:flex-row sm:justify-between">
          <p>Maps are saved in your browser, not on our servers.</p>
          <p>
            <Link href="/bot" className="underline-offset-4 hover:text-foreground hover:underline">
              LinkMapBot
            </Link>{" "}
            follows each site&apos;s robots.txt.
          </p>
        </div>
      </footer>
    </div>
  );
}

function CrawlProgressCard({
  host,
  fetched,
  discovered,
  depth,
  currentUrl,
  started,
  percent,
  onCancel,
}: {
  host: string;
  fetched: number;
  discovered: number;
  depth: number;
  currentUrl: string | null;
  started: boolean;
  percent: number;
  onCancel: () => void;
}) {
  let path = "";
  if (currentUrl) {
    try {
      const u = new URL(currentUrl);
      path = u.pathname + u.search;
    } catch {
      path = currentUrl;
    }
  }

  return (
    <div className="rounded-xl border border-input bg-background p-4" aria-live="polite">
      <div className="flex items-center gap-3">
        <span aria-hidden className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-foreground/40" />
          <span className="relative inline-flex size-2 rounded-full bg-foreground" />
        </span>
        <span className="flex-1 truncate text-sm font-medium">Mapping {host}</span>
        <button
          type="button"
          onClick={onCancel}
          className={`rounded text-[13px] text-muted-foreground transition-colors hover:text-foreground ${FOCUS_RING}`}
        >
          Cancel
        </button>
      </div>

      <div className="mt-4 h-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-foreground transition-[width] duration-300" style={{ width: `${percent}%` }} />
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-4 text-[13px] text-muted-foreground">
        <span className="min-w-0 truncate font-mono text-xs">
          {started ? path || "/" : "Reading robots.txt and the homepage"}
        </span>
        <span className="shrink-0 tabular-nums">
          {started ? `${fetched} / ${discovered} pages · depth ${depth}` : "Starting"}
        </span>
      </div>
    </div>
  );
}
