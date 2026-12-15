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
    <details className="group" open={ids.length > 0 && ids.length <= 12}>
      <summary className="flex h-11 cursor-pointer list-none items-center gap-3 rounded-md px-1 focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        {color ? (
          <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
        ) : (
          <span aria-hidden className="size-2 shrink-0 rounded-full border border-muted-foreground" />
        )}
        <span className="flex-1 text-sm">{title}</span>
        <span className="text-sm tabular-nums text-muted-foreground">{ids.length}</span>
        <svg viewBox="0 0 16 16" className="size-3.5 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden>
          <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="pb-3">
        <p className="px-1 pb-2 text-xs text-muted-foreground">{hint}</p>
        {ids.length === 0 ? (
          <p className="px-1 text-xs text-muted-foreground">Nothing here.</p>
        ) : (
          <ul className="flex flex-col">
            {ids.slice(0, 200).map((id) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onSelect(id)}
                  className="flex w-full items-center justify-between gap-3 rounded-md px-1 py-1.5 text-left text-[13px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  title={map.pages[id].url}
                >
                  <span className="truncate">{map.pages[id].title ?? map.pages[id].path}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{insights.inDegree[id]} in</span>
                </button>
              </li>
            ))}
            {ids.length > 200 && <li className="px-1 py-1 text-xs text-muted-foreground">+{ids.length - 200} more in the Table view</li>}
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
      <div className="flex flex-col gap-6 p-5">
        <div>
          <h2 className="text-sm font-medium">Overview</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {issueCount === 0
              ? "No problems found. Click any page to see its links."
              : "Click a page in a list, or on the map, to see its links."}
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border">
          <Stat label="Pages" value={map.pages.length} />
          <Stat label="Internal links" value={map.links.length} />
          <Stat label="Orphans" value={insights.orphans.length} color={ORPHAN_COLOR} />
          <Stat label="Broken" value={insights.broken.length} color={BROKEN_COLOR} />
        </dl>

        {map.stats.truncated && (
          <p className="rounded-lg border border-amber-500/25 bg-amber-500/[0.06] p-3 text-xs leading-relaxed text-muted-foreground">
            {map.stats.hitTimeLimit
              ? "This site responded slowly, so the crawl stopped early and the map shows what it reached in time."
              : map.stats.hitPageLimit
                ? `This site has more than ${map.limits.maxPages} pages, so the map shows the first ${map.limits.maxPages}.`
                : `Some pages are more than ${map.limits.maxDepth} clicks from the homepage, so the map stops there.`}{" "}
            Orphans can only be found on a complete crawl, so that check was skipped.
          </p>
        )}

        <div className="flex flex-col divide-y divide-border border-y border-border">
          <Section title="Orphan pages" hint="In your sitemap, but no page links to them." color={ORPHAN_COLOR} ids={insights.orphans} {...{ map, insights, onSelect }} />
          <Section title="Broken pages" hint="Errors, missing pages, timeouts and blocked pages." color={BROKEN_COLOR} ids={insights.broken} {...{ map, insights, onSelect }} />
          <Section title="Buried pages" hint={`${DEEP_DEPTH} or more clicks from the homepage.`} color={DEPTH_COLORS[4]} ids={insights.deep} {...{ map, insights, onSelect }} />
          <Section title="Weakly linked" hint="Only one page links to them." color={DEPTH_COLORS[1]} ids={insights.weak} {...{ map, insights, onSelect }} />
          <Section title="Top hubs" hint="The pages with the most links pointing to them." ids={insights.hubs} {...{ map, insights, onSelect }} />
        </div>

        {map.external.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Other sites you link to</h3>
            <ul className="flex flex-col">
              {map.external.slice(0, 15).map((d) => (
                <li key={d.domain} className="flex justify-between gap-3 px-1 py-1 text-[13px]">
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
    <div className="bg-background px-3.5 py-3">
      <dt className="flex items-center gap-2 text-xs text-muted-foreground">
        {color && <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: color }} />}
        {label}
      </dt>
      <dd className="mt-1 text-xl font-medium tabular-nums tracking-tight">{value.toLocaleString()}</dd>
    </div>
  );
}
