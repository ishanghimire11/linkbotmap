"use client";

// "Three ways to read your site": the views inside an app window, with the
// view switcher in the window's toolbar, the way it sits in the real app.

import { useState } from "react";

import { DemoMap } from "./demo-map";
import { NetworkIllustration } from "./network-illustration";
import { TableIllustration } from "./table-illustration";

const VIEWS = [
  {
    id: "tree",
    label: "Tree",
    title: "See how deep every page sits",
    text: "Your homepage in the middle, one ring per click. Pages that drift to the outer rings are the ones visitors and search engines struggle to reach.",
  },
  {
    id: "map",
    label: "Map",
    title: "Hover a page, see everything linked to it",
    text: "Pages that link to each other pull together into clusters. Hover any page to light up what links to it and what it links to.",
  },
  {
    id: "table",
    label: "Table",
    title: "Work through the fixes",
    text: "Every page in one sortable list, problems first. Filter to orphans or broken links, then export a CSV for your to-do list or your client.",
  },
] as const;

type ViewId = (typeof VIEWS)[number]["id"];

export function ViewsShowcase() {
  const [active, setActive] = useState<ViewId>("map");
  const view = VIEWS.find((v) => v.id === active)!;

  return (
    <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
      <div>
        <h3 className="text-3xl font-bold leading-[1.08] tracking-[-0.03em] sm:text-4xl">{view.title}</h3>
        <p className="mt-4 max-w-[30rem] text-lg leading-relaxed text-muted-foreground">{view.text}</p>
      </div>

      {/* App window */}
      <div className="overflow-hidden rounded-2xl border border-border bg-background shadow-[0_30px_80px_-20px_rgba(0,0,0,0.45)]">
        <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-2.5">
          <div className="flex gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
          </div>
          <div role="tablist" aria-label="Map views" className="flex rounded-lg border border-border bg-card p-0.5">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                role="tab"
                id={`tab-${v.id}`}
                aria-selected={active === v.id}
                aria-controls="view-panel"
                onClick={() => setActive(v.id)}
                className={`rounded-md px-3.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  active === v.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <span className="whitespace-nowrap text-right text-xs text-muted-foreground" aria-hidden>
            28 pages
          </span>
        </div>
        <div
          id="view-panel"
          role="tabpanel"
          aria-labelledby={`tab-${active}`}
          className="glow-map flex min-h-[300px] items-center justify-center p-6 sm:min-h-[380px] sm:p-8"
        >
          {active === "tree" && <DemoMap className="demo-static w-full max-w-[460px]" />}
          {active === "map" && <NetworkIllustration className="w-full max-w-[520px]" />}
          {active === "table" && <TableIllustration className="w-full" />}
        </div>
      </div>
    </div>
  );
}
