"use client";

// Overview shown when no page is selected: site health, issue lists, external domains.

import type { SiteMap } from "@/lib/crawler/types";
import { DEEP_DEPTH, type Insights } from "@/lib/graph/insights";

import { BROKEN_COLOR, DEPTH_COLORS, ORPHAN_COLOR } from "./colors";

type Props = {
  map: SiteMap;
  insights: Insights;
  onSelect: (id: number) => void;
};

function Section({
  title,
  hint,
  color,
  ids,
  map,
  insights,
  onSelect,
}: {
  title: string;
  hint: string;
  color?: string;
  ids: number[];
  map: SiteMap;
  insights: Insights;
  onSelect: (id: number) => void;
}) {
  return (
    <details className="group rounded-xl border border-border bg-card" open={ids.length > 0 && ids.length <= 12}>
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3 focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        {color ? (
          <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color, boxShadow: `0 0 10px ${color}` }} />
        ) : (
          <span aria-hidden className="size-2.5 shrink-0 rounded-full border border-muted-foreground" />
        )}
        <span className="flex-1 text-sm font-semibold">{title}</span>
        <span className="text-sm tabular-nums text-muted-foreground">{ids.length}</span>
        <svg viewBox="0 0 16 16" className="size-3.5 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden>
          <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="px-2 pb-2">
        <p className="px-2 pb-2 text-xs text-muted-foreground">{hint}</p>
        {ids.length === 0 ? (
          <p className="px-2 pb-1 text-sm text-muted-foreground">Nothing here. Nice.</p>
        ) : (
          <ul className="flex flex-col">
            {ids.slice(0, 200).map((id) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onSelect(id)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                  title={map.pages[id].url}
                >
                  <span className="truncate">{map.pages[id].title ?? map.pages[id].path}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{insights.inDegree[id]} in</span>
                </button>
              </li>
            ))}
            {ids.length > 200 && <li className="px-2 py-1 text-xs text-muted-foreground">+{ids.length - 200} more in the Table view</li>}
          </ul>
        )}
      </div>
    </details>
  );
}

export function IssuesPanel({ map, insights, onSelect }: Props) {
  const issueCount = insights.orphans.length + insights.weak.length + insights.deep.length + insights.broken.length;

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex flex-col gap-5 p-5">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Site overview</h2>
          <p className="text-sm text-muted-foreground">
            {issueCount === 0
              ? "No problems found. Click any page to see its links."
              : "Click a page in a list, or on the map, to see its links."}
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-2">
          <Stat label="Pages" value={map.pages.length} />
          <Stat label="Internal links" value={map.links.length} />
          <Stat label="Orphans" value={insights.orphans.length} color={ORPHAN_COLOR} />
          <Stat label="Broken" value={insights.broken.length} color={BROKEN_COLOR} />
        </dl>

        {map.stats.truncated && (
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed">
            {map.stats.hitPageLimit
              ? `This site has more than ${map.limits.maxPages} pages, so the map shows the first ${map.limits.maxPages}.`
              : `Some pages are more than ${map.limits.maxDepth} clicks from the homepage, so the map stops there.`}{" "}
            Orphans can only be found on a complete crawl, so that check was skipped.
          </p>
        )}

        <div className="flex flex-col gap-2">
          <Section title="Orphan pages" hint="In your sitemap, but no page links to them." color={ORPHAN_COLOR} ids={insights.orphans} {...{ map, insights, onSelect }} />
          <Section title="Broken pages" hint="Errors, missing pages, timeouts and blocked pages." color={BROKEN_COLOR} ids={insights.broken} {...{ map, insights, onSelect }} />
          <Section title="Buried pages" hint={`${DEEP_DEPTH} or more clicks from the homepage.`} color={DEPTH_COLORS[4]} ids={insights.deep} {...{ map, insights, onSelect }} />
          <Section title="Weakly linked" hint="Only one page links to them." color={DEPTH_COLORS[1]} ids={insights.weak} {...{ map, insights, onSelect }} />
          <Section title="Top hubs" hint="The pages with the most links pointing to them." ids={insights.hubs} {...{ map, insights, onSelect }} />
        </div>

        {map.external.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Other sites you link to</h3>
            <ul className="flex flex-col rounded-xl border border-border bg-card p-2">
              {map.external.slice(0, 15).map((d) => (
                <li key={d.domain} className="flex justify-between gap-3 px-2 py-1 text-sm">
                  <span className="truncate">{d.domain}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{d.count}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <dt className="flex items-center gap-2 text-xs text-muted-foreground">
        {color && <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: color }} />}
        {label}
      </dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{value.toLocaleString()}</dd>
    </div>
  );
}
