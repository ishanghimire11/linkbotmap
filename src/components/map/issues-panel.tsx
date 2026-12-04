"use client";

// Overview shown when no page is selected: site stats, issue lists, external domains.

import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import type { SiteMap } from "@/lib/crawler/types";
import { DEEP_DEPTH, type Insights } from "@/lib/graph/insights";

type Props = {
  map: SiteMap;
  insights: Insights;
  onSelect: (id: number) => void;
};

function Section({
  title,
  hint,
  ids,
  map,
  insights,
  onSelect,
}: {
  title: string;
  hint: string;
  ids: number[];
  map: SiteMap;
  insights: Insights;
  onSelect: (id: number) => void;
}) {
  return (
    <details className="group" open={ids.length > 0 && ids.length <= 20}>
      <summary className="flex cursor-pointer list-none items-center justify-between py-1">
        <span className="text-sm font-medium">{title}</span>
        <span className="rounded-full bg-muted px-2 text-xs">{ids.length}</span>
      </summary>
      <p className="mb-1 text-xs text-muted-foreground">{hint}</p>
      <ul className="flex flex-col">
        {ids.slice(0, 200).map((id) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => onSelect(id)}
              className="flex w-full items-center justify-between gap-2 rounded px-1.5 py-1 text-left text-sm hover:bg-muted"
              title={map.pages[id].url}
            >
              <span className="truncate">{map.pages[id].title ?? map.pages[id].path}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{insights.inDegree[id]} in</span>
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function IssuesPanel({ map, insights, onSelect }: Props) {
  return (
    <ScrollArea className="h-full">
      <div className="flex flex-col gap-4 p-4">
        <div className="grid grid-cols-2 gap-2 text-sm">
          <Stat label="Pages" value={map.pages.length} />
          <Stat label="Internal links" value={map.links.length} />
          <Stat label="Orphans" value={insights.orphans.length} />
          <Stat label={`${DEEP_DEPTH}+ clicks deep`} value={insights.deep.length} />
        </div>

        {map.stats.truncated && (
          <p className="rounded-md border p-2 text-xs text-muted-foreground">
            {map.stats.hitPageLimit
              ? `Stopped at the ${map.limits.maxPages}-page limit, so the map shows part of this site.`
              : `Some pages are more than ${map.limits.maxDepth} clicks from the homepage, so they weren't crawled.`}{" "}
            Orphan detection needs a complete crawl, so it was skipped.
          </p>
        )}

        <Separator />
        <Section title="Orphan pages" hint="In the sitemap, but no page links to them." ids={insights.orphans} {...{ map, insights, onSelect }} />
        <Section title="Weakly linked" hint="Only one page links to them." ids={insights.weak} {...{ map, insights, onSelect }} />
        <Section title="Buried pages" hint={`${DEEP_DEPTH}+ clicks from the homepage.`} ids={insights.deep} {...{ map, insights, onSelect }} />
        <Section title="Broken / errors" hint="4xx/5xx responses, timeouts and blocked pages." ids={insights.broken} {...{ map, insights, onSelect }} />
        <Section title="Top hubs" hint="Pages with the most incoming links." ids={insights.hubs} {...{ map, insights, onSelect }} />

        {map.external.length > 0 && (
          <>
            <Separator />
            <div className="flex flex-col gap-1">
              <h4 className="text-sm font-medium">External sites linked</h4>
              {map.external.slice(0, 15).map((d) => (
                <div key={d.domain} className="flex justify-between text-sm">
                  <span className="truncate">{d.domain}</span>
                  <span className="text-xs text-muted-foreground">{d.count}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </ScrollArea>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border p-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold">{value.toLocaleString()}</div>
    </div>
  );
}
