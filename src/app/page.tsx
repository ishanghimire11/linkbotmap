"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { DemoMap } from "@/components/home/demo-map";
import { Faq } from "@/components/home/faq";
import { HowItWorks } from "@/components/home/how-it-works";
import { ViewsShowcase } from "@/components/home/views-showcase";
import { Logo } from "@/components/logo";
import { BROKEN_COLOR, DEPTH_COLORS, ORPHAN_COLOR } from "@/components/map/colors";
import { ThemeToggle } from "@/components/theme-toggle";
import { useCrawl } from "@/hooks/use-crawl";
import { DEFAULT_CRAWL_OPTIONS } from "@/lib/crawler/types";
import { normalizeStartUrl } from "@/lib/crawler/url"; // NOT "@/lib/crawler": that pulls in server-only code
import { listMaps, parseMapFile, saveMap, type MapSummary } from "@/lib/storage/maps";

const FINDINGS = [
  {
    name: "Orphan pages",
    color: ORPHAN_COLOR,
    text: "Listed in your sitemap, but no page links to them. Visitors can't click their way there, and search engines rarely rank them.",
  },
  {
    name: "Buried pages",
    color: DEPTH_COLORS[4],
    text: "Four or more clicks from your homepage. The pages you care about should be closer to home.",
  },
  {
    name: "Weakly linked pages",
    color: DEPTH_COLORS[1],
    text: "Only one page links to them. A few more links from related pages helps people and search engines find them.",
  },
  {
    name: "Broken links",
    color: BROKEN_COLOR,
    text: "Links that end in errors or missing pages: a dead end for every visitor who follows them.",
  },
];

const AUDIENCE = [
  { who: "Site owners", text: "Find the pages you forgot about and make sure your important ones are easy to reach." },
  {
    who: "Freelancers and agencies",
    text: "Open a client meeting with a map of their site and a list of what to fix. Export it as a CSV for the proposal.",
  },
  {
    who: "Developers",
    text: "Check a site's structure before and after a redesign or migration, and catch links that broke along the way.",
  },
  { who: "SEO specialists", text: "Spot orphan pages, weak internal linking and buried content without installing a desktop crawler." },
];

const NAV = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#views", label: "Views" },
  { href: "#faq", label: "FAQ" },
];

function SectionHeading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="max-w-3xl text-4xl font-bold leading-[1.05] tracking-[-0.035em] sm:text-5xl">
      {children}
    </h2>
  );
}

export default function Home() {
  const router = useRouter();
  const { state, start, cancel } = useCrawl();
  const [userInput, setUserInput] = useState("");
  const [inputError, setInputError] = useState("");
  const [crawlingUrl, setCrawlingUrl] = useState("");
  const [recent, setRecent] = useState<MapSummary[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listMaps().then(setRecent).catch(() => setRecent([]));
  }, []);

  // "Map my site" buttons elsewhere on the page jump back to the URL box.
  function focusUrlBox() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    inputRef.current?.focus({ preventScroll: true });
  }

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

    const map = await start(url);
    if (map) {
      await saveMap(map);
      router.push(`/map/${map.id}`);
    }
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

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <header className="sticky top-0 z-30 bg-background/75 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-6 px-6">
          <Logo />
          <nav aria-label="Sections" className="hidden items-center gap-8 text-sm font-medium text-muted-foreground md:flex">
            {NAV.map((n) => (
              <a
                key={n.href}
                href={n.href}
                className="rounded transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              >
                {n.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <button
              type="button"
              onClick={focusUrlBox}
              className="ml-2 hidden h-9 rounded-full bg-foreground px-4 text-sm font-semibold text-background transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:block"
            >
              Map my site
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* ── Hero ─────────────────────────────────────────── */}
        <section className="relative">
          {/* Soft violet haze behind the map */}
          <div
            aria-hidden
            className="pointer-events-none absolute right-[-10%] top-[8%] h-[640px] w-[800px] rounded-full opacity-60 blur-3xl"
            style={{ background: "radial-gradient(closest-side, var(--glow), transparent)" }}
          />
          <div className="relative mx-auto grid max-w-6xl items-center gap-6 px-6 pb-20 pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:pb-28 lg:pt-16">
            <div className="relative z-10 max-w-xl">
              <h1 className="text-5xl font-extrabold leading-[0.98] tracking-[-0.045em] sm:text-7xl">
                See the hidden shape of your website.
              </h1>
              <p className="mt-6 max-w-[32rem] text-lg leading-relaxed text-muted-foreground sm:text-xl">
                Every page and every internal link, mapped in minutes. Spot the pages nothing links to and the ones buried
                too deep.
              </p>

              <form onSubmit={handleSubmit} className="mt-9">
                <label htmlFor="site-url" className="sr-only">
                  Website address
                </label>
                <div className="flex rounded-2xl border border-input bg-card/70 p-1.5 shadow-[0_10px_40px_-12px_var(--glow)] backdrop-blur focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/20">
                  <input
                    ref={inputRef}
                    id="site-url"
                    placeholder="yoursite.com"
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    inputMode="url"
                    autoComplete="url"
                    autoFocus
                    disabled={running}
                    aria-invalid={inputError ? true : undefined}
                    aria-describedby="url-help"
                    className="min-w-0 flex-1 bg-transparent px-4 text-base outline-none placeholder:text-muted-foreground/70 disabled:opacity-60"
                  />
                  {running ? (
                    <button
                      type="button"
                      onClick={cancel}
                      className="h-12 shrink-0 rounded-xl border border-border px-6 text-sm font-semibold transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      Cancel
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!userInput.trim()}
                      className="h-12 shrink-0 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition-[background-color,opacity] hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
                    >
                      Map my site
                    </button>
                  )}
                </div>
              </form>

              <div id="url-help" className="mt-3 min-h-6 text-sm" aria-live="polite">
                {inputError ? (
                  <p className="text-destructive">{inputError}</p>
                ) : state.status === "error" ? (
                  <p className="text-destructive">{state.message}</p>
                ) : running ? null : (
                  <p className="text-muted-foreground">
                    Free for sites up to {DEFAULT_CRAWL_OPTIONS.maxPages} pages. No sign-up needed.
                  </p>
                )}
              </div>

              {running && (
                <div className="mt-2 rounded-2xl border border-border bg-card/70 p-4 backdrop-blur" aria-live="polite">
                  <div className="flex items-baseline justify-between gap-4 text-sm">
                    <span className="font-semibold">Mapping {crawlingUrl}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {progress ? `${progress.fetched} of ${progress.discovered} pages` : "Starting"}
                    </span>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary shadow-[0_0_12px_var(--glow)] transition-[width] duration-300"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <p className="mt-2 truncate text-xs text-muted-foreground">
                    {progress
                      ? `${progress.depth} click${progress.depth === 1 ? "" : "s"} from the homepage: ${progress.currentUrl ?? ""}`
                      : "Reading robots.txt and the homepage"}
                  </p>
                </div>
              )}

              {!running && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="mt-1 rounded text-sm font-medium text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Open a saved map file
                </button>
              )}
              <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={handleOpenFile} />
            </div>

            <figure className="relative lg:-mr-24">
              <DemoMap className="glow-map mx-auto w-full max-w-[720px]" />
              <figcaption className="sr-only">An example map of a small bakery&apos;s website</figcaption>
            </figure>
          </div>

          {/* Returning visitors: their maps, right in the hero */}
          {recent.length > 0 && (
            <div className="relative mx-auto max-w-6xl px-6 pb-16">
              <h2 className="text-sm font-semibold text-muted-foreground">Your maps</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {recent.slice(0, 6).map((m) => (
                  <li key={m.id}>
                    <Link
                      href={`/map/${m.id}`}
                      className="flex items-center gap-3 rounded-full border border-border bg-card/70 px-4 py-2 text-sm transition-colors hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <span className="font-semibold">{m.site}</span>
                      <span className="tabular-nums text-muted-foreground">{m.pages} pages</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* ── How it works (band) ──────────────────────────── */}
        <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-16 border-y border-border bg-[var(--band)]">
          <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
            <SectionHeading id="how-heading">From URL to map in about two minutes.</SectionHeading>
            <div className="mt-14">
              <HowItWorks />
            </div>
          </div>
        </section>

        {/* ── Views ────────────────────────────────────────── */}
        <section id="views" aria-labelledby="views-heading" className="scroll-mt-16">
          <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
            <SectionHeading id="views-heading">Three ways to read your site.</SectionHeading>
            <div className="mt-14">
              <ViewsShowcase />
            </div>
          </div>
        </section>

        {/* ── What it finds (band) ─────────────────────────── */}
        <section aria-labelledby="finds-heading" className="border-y border-border bg-[var(--band)]">
          <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
            <SectionHeading id="finds-heading">The problems hiding in plain sight.</SectionHeading>
            <p className="mt-5 max-w-[36rem] text-lg leading-relaxed text-muted-foreground">
              Every map flags these for you, in the same colors you&apos;ll see on your own map.
            </p>
            <dl className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2">
              {FINDINGS.map((f) => (
                <div key={f.name} className="bg-background p-8">
                  <dt className="flex items-center gap-4 text-xl font-semibold tracking-[-0.01em]">
                    <span
                      aria-hidden
                      className="size-4 rounded-full ring-4 ring-background"
                      style={{ backgroundColor: f.color, boxShadow: `0 0 18px ${f.color}` }}
                    />
                    {f.name}
                  </dt>
                  <dd className="mt-3 max-w-[30rem] leading-relaxed text-muted-foreground">{f.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ── Who it's for ─────────────────────────────────── */}
        <section aria-labelledby="audience-heading">
          <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
            <SectionHeading id="audience-heading">Made for anyone responsible for a website.</SectionHeading>
            <dl className="mt-14 grid gap-x-14 gap-y-10 sm:grid-cols-2">
              {AUDIENCE.map((a) => (
                <div key={a.who} className="border-l-2 border-primary pl-6">
                  <dt className="text-lg font-semibold">{a.who}</dt>
                  <dd className="mt-2 max-w-[28rem] leading-relaxed text-muted-foreground">{a.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ── FAQ (band) ───────────────────────────────────── */}
        <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-16 border-y border-border bg-[var(--band)]">
          <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:py-28">
            <SectionHeading id="faq-heading">Questions, answered.</SectionHeading>
            <Faq />
          </div>
        </section>

        {/* ── Closing call to action ───────────────────────── */}
        <section className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <div className="relative overflow-hidden rounded-3xl border border-primary/30 bg-card px-8 py-16 text-center sm:px-16 lg:py-24">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 -top-1/2 mx-auto h-[140%] w-[80%] rounded-full blur-3xl"
              style={{ background: "radial-gradient(closest-side, var(--glow), transparent)" }}
            />
            <div className="relative">
              <h2 className="mx-auto max-w-2xl text-4xl font-extrabold leading-[1.02] tracking-[-0.04em] sm:text-6xl">
                Map your site in two minutes.
              </h2>
              <p className="mx-auto mt-5 max-w-[30rem] text-lg leading-relaxed text-muted-foreground">
                Free for sites up to {DEFAULT_CRAWL_OPTIONS.maxPages} pages. No sign-up needed.
              </p>
              <button
                type="button"
                onClick={focusUrlBox}
                className="mt-9 h-12 rounded-xl bg-primary px-8 font-semibold text-primary-foreground shadow-[0_10px_40px_-8px_var(--glow)] transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Map my site
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 text-sm text-muted-foreground sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-3">
            <Logo />
            <p>Your maps are saved in this browser, not on our servers.</p>
          </div>
          <div className="flex flex-col gap-2 sm:items-end">
            <p>Our crawler, LinkMapBot, follows each site&apos;s robots.txt.</p>
            <p>© {new Date().getFullYear()} Link Map</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
