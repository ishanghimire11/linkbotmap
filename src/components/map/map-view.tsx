"use client";

// Full map screen: header, view switcher, filter bar, graph, legend, side panel.

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { ThemeToggle } from "@/components/theme-toggle";
import type { SiteMap } from "@/lib/crawler/types";
import { computeInsights } from "@/lib/graph/insights";
import { downloadMapJson } from "@/lib/storage/maps";

import { BROKEN_COLOR, DEPTH_COLORS, EDGE_IN_COLOR, EDGE_OUT_COLOR, ORPHAN_COLOR } from "./colors";
import { GraphCanvas, type GraphView, type HighlightMode } from "./graph-canvas";
import { IssuesPanel } from "./issues-panel";
import { PagePanel } from "./page-panel";
import { PagesTable } from "./pages-table";

type View = GraphView | "table";

const VIEWS: { view: View; label: string }[] = [
  { view: "tree", label: "Tree" },
  { view: "network", label: "Map" },
  { view: "table", label: "Table" },
];

// Same colors as the landing page's "problems" section, so people learn them once.
const MODES: { mode: HighlightMode; label: string; color?: string }[] = [
  { mode: "all", label: "All pages" },
  { mode: "orphans", label: "Orphans", color: ORPHAN_COLOR },
  { mode: "weak", label: "Weakly linked", color: DEPTH_COLORS[1] },
  { mode: "deep", label: "Buried", color: DEPTH_COLORS[4] },
  { mode: "broken", label: "Broken", color: BROKEN_COLOR },
];

const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function MapView({ map }: { map: SiteMap }) {
  const insights = useMemo(() => computeInsights(map), [map]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [highlight, setHighlight] = useState<HighlightMode>("all");
  const [view, setView] = useState<View>("tree");

  // Esc clears the selection.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Pages matching the current filter (the table shows only these).
  const highlightIds: number[] | null =
    highlight === "orphans"
      ? insights.orphans
      : highlight === "weak"
        ? insights.weak
        : highlight === "deep"
          ? insights.deep
          : highlight === "broken"
            ? insights.broken
            : null;

  const counts: Record<HighlightMode, number> = {
    all: map.pages.length,
    orphans: insights.orphans.length,
    weak: insights.weak.length,
    deep: insights.deep.length,
    broken: insights.broken.length,
  };

  const crawled = new Date(map.crawledAt).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      {/* ── Header ─────────────────────────────────────────── */}
      <header className="grid h-16 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-4 border-b border-border px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            aria-label="Link Map home"
            className={`shrink-0 rounded-md ${FOCUS_RING}`}
          >
            <LogoMark />
          </Link>
          <span className="h-6 w-px shrink-0 bg-border" aria-hidden />
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-semibold leading-tight">{map.site}</h1>
            <p className="truncate text-xs text-muted-foreground">
              {map.pages.length.toLocaleString()} pages, {map.links.length.toLocaleString()} links. Crawled {crawled} in{" "}
              {Math.round(map.durationMs / 1000)}s
            </p>
          </div>
        </div>

        <div role="tablist" aria-label="Map views" className="flex rounded-full border border-border bg-card p-1">
          {VIEWS.map((v) => (
            <button
              key={v.view}
              type="button"
              role="tab"
              aria-selected={view === v.view}
              onClick={() => setView(v.view)}
              className={`rounded-full px-4 py-1 text-xs font-semibold transition-colors ${FOCUS_RING} ${
                view === v.view
                  ? "bg-primary text-primary-foreground shadow-[0_0_16px_var(--glow)]"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => downloadMapJson(map)}
            className={`hidden h-9 items-center rounded-full border border-border px-4 text-sm font-medium transition-colors hover:bg-muted sm:inline-flex ${FOCUS_RING}`}
          >
            Download map
          </button>
          <Link
            href="/"
            className={`inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 ${FOCUS_RING}`}
          >
            New crawl
          </Link>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* ── Canvas ───────────────────────────────────────── */}
        <main className="map-stage relative min-w-0 flex-1">
          <div
            role="toolbar"
            aria-label="Highlight pages"
            className="absolute left-4 top-4 z-10 flex max-w-[calc(100%-2rem)] flex-wrap gap-1 rounded-2xl border border-border bg-card/80 p-1 backdrop-blur-md"
          >
            {MODES.map(({ mode, label, color }) => {
              const active = highlight === mode;
              const empty = counts[mode] === 0 && mode !== "all";
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setHighlight(mode)}
                  className={`inline-flex h-8 items-center gap-2 rounded-xl px-3 text-xs font-medium transition-colors ${FOCUS_RING} ${
                    active ? "bg-foreground text-background" : "text-foreground/80 hover:bg-muted"
                  } ${empty && !active ? "opacity-50" : ""}`}
                >
                  {color && (
                    <span
                      aria-hidden
                      className="size-2 rounded-full"
                      style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}` }}
                    />
                  )}
                  {label}
                  <span className={`tabular-nums ${active ? "opacity-70" : "text-muted-foreground"}`}>
                    {counts[mode]}
                  </span>
                </button>
              );
            })}
          </div>

          {view === "table" ? (
            <PagesTable
              map={map}
              insights={insights}
              visibleIds={highlightIds}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          ) : (
            <>
              <GraphCanvas
                map={map}
                insights={insights}
                selectedId={selectedId}
                onSelect={setSelectedId}
                highlight={highlight}
                view={view}
              />
              <Legend />
            </>
          )}
        </main>

        {/* ── Side panel ───────────────────────────────────── */}
        <aside className="hidden w-[380px] shrink-0 border-l border-border bg-[var(--band)] md:block">
          {selectedId === null ? (
            <IssuesPanel map={map} insights={insights} onSelect={setSelectedId} />
          ) : (
            <PagePanel
              map={map}
              insights={insights}
              id={selectedId}
              onSelect={setSelectedId}
              onClose={() => setSelectedId(null)}
            />
          )}
        </aside>
      </div>
    </div>
  );
}

function Legend() {
  const dots = [
    { color: DEPTH_COLORS[0], label: "Home" },
    { color: DEPTH_COLORS[1], label: "1" },
    { color: DEPTH_COLORS[2], label: "2" },
    { color: DEPTH_COLORS[3], label: "3" },
    { color: DEPTH_COLORS[4], label: "4+ clicks" },
    { color: ORPHAN_COLOR, label: "Orphan" },
    { color: BROKEN_COLOR, label: "Broken" },
  ];
  return (
    <div className="pointer-events-none absolute bottom-4 left-4 z-10 flex flex-col gap-2 rounded-2xl border border-border bg-card/80 px-4 py-3 text-xs backdrop-blur-md">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {dots.map((d) => (
          <span key={d.label} className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: d.color, boxShadow: `0 0 6px ${d.color}` }} />
            {d.label}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: EDGE_IN_COLOR }} />
          Links in
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: EDGE_OUT_COLOR }} />
          Links out
        </span>
        <span>Bigger dot, more links in</span>
      </div>
    </div>
  );
}

// Just the logo's mark (the full Logo includes text and its own link).
function LogoMark() {
  return (
    <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
      <circle cx="16" cy="16" r="13" className="fill-none stroke-border" strokeDasharray="1.5 3" />
      <path d="M16 16 L16 4.5 M16 16 L26 21.5 M16 16 L6 21.5" className="stroke-foreground/45" strokeWidth="1.5" />
      <circle cx="16" cy="4.5" r="2.6" fill="#2563eb" />
      <circle cx="26" cy="21.5" r="2.6" fill="#0891b2" />
      <circle cx="6" cy="21.5" r="2.6" fill="#059669" />
      <circle cx="16" cy="16" r="4.2" className="fill-primary" />
    </svg>
  );
}
