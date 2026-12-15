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

// Same colors as the landing page's findings list, so people learn them once.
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
  // Phones: the side panel becomes a bottom sheet, opened by the bar or by picking a page.
  const [sheetOpen, setSheetOpen] = useState(false);

  const select = (id: number | null) => {
    setSelectedId(id);
    if (id !== null) setSheetOpen(true);
  };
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

  const crawled = new Date(map.crawledAt).toLocaleDateString(undefined, { month: "short", day: "numeric" });

  const issueCount = counts.orphans + counts.weak + counts.deep + counts.broken;

  const panel =
    selectedId === null ? (
      <IssuesPanel map={map} insights={insights} onSelect={select} />
    ) : (
      <PagePanel map={map} insights={insights} id={selectedId} onSelect={select} onClose={() => setSelectedId(null)} />
    );

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      {/* ── Header ─────────────────────────────────────────── */}
      <header className="grid h-14 shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border px-3 sm:grid-cols-[1fr_auto_1fr] sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" aria-label="Link Map home" className={`shrink-0 rounded-md ${FOCUS_RING}`}>
            <LogoMark />
          </Link>
          <span className="text-muted-foreground/50" aria-hidden>
            /
          </span>
          <div className="flex min-w-0 items-baseline gap-3">
            <h1 className="truncate text-sm font-medium">{map.site}</h1>
            <p className="hidden truncate text-xs text-muted-foreground lg:block">
              {map.pages.length.toLocaleString()} pages · {map.links.length.toLocaleString()} links · {crawled} ·{" "}
              {Math.round(map.durationMs / 1000)}s
            </p>
          </div>
        </div>

        <ViewTabs view={view} onChange={setView} className="hidden sm:flex" />

        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => downloadMapJson(map)}
            aria-label="Download map file"
            title="Download map file"
            className={`inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground ${FOCUS_RING}`}
          >
            <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />
            </svg>
          </button>
          <ThemeToggle />
          <Link
            href="/"
            className={`ml-1 inline-flex h-8 items-center whitespace-nowrap rounded-lg border border-border px-3 text-xs font-medium transition-colors hover:bg-muted ${FOCUS_RING}`}
          >
            New map
          </Link>
        </div>
      </header>

      {/* Phones: the view switcher gets its own row */}
      <div className="flex shrink-0 border-b border-border px-3 py-2 sm:hidden">
        <ViewTabs view={view} onChange={setView} className="flex w-full [&>button]:flex-1" />
      </div>

      {/* ── Filters ────────────────────────────────────────── */}
      <div
        role="toolbar"
        aria-label="Highlight pages"
        className="flex h-11 shrink-0 items-center gap-1 overflow-x-auto border-b border-border px-3"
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
              className={`inline-flex h-7 shrink-0 items-center gap-2 rounded-md px-2.5 text-xs transition-colors ${FOCUS_RING} ${
                active ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
              } ${empty && !active ? "opacity-45" : ""}`}
            >
              {color && <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: color }} />}
              {label}
              <span className="tabular-nums text-muted-foreground">{counts[mode]}</span>
            </button>
          );
        })}
      </div>

      <div className="flex min-h-0 flex-1">
        {/* ── Canvas ───────────────────────────────────────── */}
        <main className={`relative min-w-0 flex-1 ${view === "table" ? "" : "map-stage"}`}>
          {view === "table" ? (
            <PagesTable
              map={map}
              insights={insights}
              visibleIds={highlightIds}
              selectedId={selectedId}
              onSelect={select}
            />
          ) : (
            <>
              <GraphCanvas
                map={map}
                insights={insights}
                selectedId={selectedId}
                onSelect={select}
                highlight={highlight}
                view={view}
              />
              <Legend />
            </>
          )}

          {/* ── Bottom sheet (phones) ──────────────────────── */}
          {sheetOpen && (
            <div
              id="mobile-panel"
              className="absolute inset-x-0 bottom-0 z-20 h-[70%] overflow-hidden rounded-t-2xl border-t border-border bg-background shadow-[0_-8px_30px_rgba(0,0,0,0.12)] md:hidden"
            >
              {panel}
            </div>
          )}
        </main>

        {/* ── Side panel (desktop) ─────────────────────────── */}
        <aside className="hidden w-[340px] shrink-0 border-l border-border bg-background md:block">{panel}</aside>
      </div>

      <button
        type="button"
        onClick={() => setSheetOpen((o) => !o)}
        aria-expanded={sheetOpen}
        aria-controls="mobile-panel"
        className={`flex h-12 shrink-0 items-center gap-3 border-t border-border px-4 text-left text-sm md:hidden ${FOCUS_RING}`}
      >
        <span className="min-w-0 flex-1 truncate font-medium">
          {selectedId !== null ? (map.pages[selectedId].title ?? map.pages[selectedId].path) : "Overview"}
        </span>
        {selectedId === null && (
          <span className="text-xs text-muted-foreground">
            {issueCount} issue{issueCount === 1 ? "" : "s"}
          </span>
        )}
        <svg viewBox="0 0 16 16" className={`size-4 text-muted-foreground transition-transform ${sheetOpen ? "rotate-180" : ""}`} aria-hidden>
          <path d="M4 10l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}

function ViewTabs({ view, onChange, className = "" }: { view: View; onChange: (v: View) => void; className?: string }) {
  return (
    <div role="tablist" aria-label="Map views" className={`rounded-lg bg-muted p-0.5 ${className}`}>
      {VIEWS.map((v) => (
        <button
          key={v.view}
          type="button"
          role="tab"
          aria-selected={view === v.view}
          onClick={() => onChange(v.view)}
          className={`h-7 rounded-md px-3.5 text-xs font-medium transition-colors ${FOCUS_RING} ${
            view === v.view
              ? "bg-background text-foreground shadow-sm dark:bg-[#26262a]"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {v.label}
        </button>
      ))}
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
    <div className="pointer-events-none absolute bottom-4 left-4 z-10 flex max-w-[calc(100%-6rem)] flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-background/90 px-3 py-2 text-[11px] text-muted-foreground shadow-sm backdrop-blur">
      {dots.map((d) => (
        <span key={d.label} className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full" style={{ backgroundColor: d.color }} />
          {d.label}
        </span>
      ))}
      <span aria-hidden className="h-3 w-px bg-border" />
      <span className="flex items-center gap-1.5">
        <span className="h-px w-3" style={{ backgroundColor: EDGE_IN_COLOR }} />
        In
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-px w-3" style={{ backgroundColor: EDGE_OUT_COLOR }} />
        Out
      </span>
    </div>
  );
}

// Just the logo's mark (the full Logo includes text and its own link).
function LogoMark() {
  return (
    <svg viewBox="0 0 32 32" className="size-6" aria-hidden>
      <circle cx="16" cy="16" r="13" className="fill-none stroke-border" strokeDasharray="1.5 3" />
      <path d="M16 16 L16 4.5 M16 16 L26 21.5 M16 16 L6 21.5" className="stroke-foreground/45" strokeWidth="1.5" />
      <circle cx="16" cy="4.5" r="2.6" fill="#2563eb" />
      <circle cx="26" cy="21.5" r="2.6" fill="#0891b2" />
      <circle cx="6" cy="21.5" r="2.6" fill="#059669" />
      <circle cx="16" cy="16" r="4.2" className="fill-primary" />
    </svg>
  );
}
