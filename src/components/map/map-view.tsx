"use client";

// Full map screen: header, highlight buttons, graph, legend, side panel.

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import type { SiteMap } from "@/lib/crawler/types";
import { computeInsights } from "@/lib/graph/insights";
import { downloadMapJson } from "@/lib/storage/maps";

import { BROKEN_COLOR, DEPTH_COLORS, ORPHAN_COLOR } from "./colors";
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

const MODES: { mode: HighlightMode; label: string }[] = [
  { mode: "all", label: "All pages" },
  { mode: "orphans", label: "Orphans" },
  { mode: "weak", label: "Weakly linked" },
  { mode: "deep", label: "Buried" },
  { mode: "broken", label: "Broken" },
];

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

  // Pages matching the current highlight button (the table shows only these).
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

  return (
    <div className="flex h-screen flex-col bg-background">
      <header className="flex items-center justify-between gap-4 border-b px-4 py-3">
        <div className="min-w-0">
          <Link href="/" className="text-xs text-muted-foreground hover:underline">
            ← Link Map
          </Link>
          <h1 className="truncate text-lg font-semibold">{map.site}</h1>
          <p className="text-xs text-muted-foreground">
            {map.pages.length} pages · {map.links.length.toLocaleString()} links · crawled{" "}
            {new Date(map.crawledAt).toLocaleString()} in {Math.round(map.durationMs / 1000)}s
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex rounded-md border p-0.5">
            {VIEWS.map((v) => (
              <Button
                key={v.view}
                size="sm"
                variant={view === v.view ? "default" : "ghost"}
                className="h-7 px-3 text-xs"
                onClick={() => setView(v.view)}
              >
                {v.label}
              </Button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={() => downloadMapJson(map)}>
            Download JSON
          </Button>
          <Link href="/" className={buttonVariants({ size: "sm" })}>
            New crawl
          </Link>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">
          <div className="absolute left-3 top-3 z-10 flex flex-wrap gap-1.5">
            {MODES.map(({ mode, label }) => (
              <Button
                key={mode}
                size="sm"
                variant={highlight === mode ? "default" : "outline"}
                className="h-7 text-xs"
                onClick={() => setHighlight(mode)}
              >
                {label} <span className="ml-1 opacity-70">{counts[mode]}</span>
              </Button>
            ))}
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
        </div>

        <aside className="w-[360px] shrink-0 border-l">
          {selectedId === null ? (
            <IssuesPanel map={map} insights={insights} onSelect={setSelectedId} />
          ) : (
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b px-4 py-2">
                <span className="text-xs text-muted-foreground">Page details</span>
                <Button variant="ghost" size="sm" className="h-7" onClick={() => setSelectedId(null)}>
                  Close (Esc)
                </Button>
              </div>
              <div className="min-h-0 flex-1">
                <PagePanel map={map} insights={insights} id={selectedId} onSelect={setSelectedId} />
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Legend() {
  const items = [
    { color: DEPTH_COLORS[0], label: "Homepage" },
    { color: DEPTH_COLORS[1], label: "1 click" },
    { color: DEPTH_COLORS[2], label: "2 clicks" },
    { color: DEPTH_COLORS[3], label: "3 clicks" },
    { color: DEPTH_COLORS[4], label: "4+ clicks" },
    { color: ORPHAN_COLOR, label: "Orphan" },
    { color: BROKEN_COLOR, label: "Broken" },
  ];
  return (
    <div className="absolute bottom-3 left-3 z-10 flex flex-wrap gap-x-3 gap-y-1 rounded-md border bg-background/90 px-3 py-2 text-xs backdrop-blur">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: i.color }} />
          {i.label}
        </span>
      ))}
      <span className="text-muted-foreground">· size = incoming links</span>
    </div>
  );
}
