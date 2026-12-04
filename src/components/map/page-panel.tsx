"use client";

// Side panel for the selected page: details, issues, path from home,
// and clickable "linked from" / "links to" lists.

import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import type { SiteMap } from "@/lib/crawler/types";
import { issuesFor, pathFromHome, type Insights } from "@/lib/graph/insights";

type Props = {
  map: SiteMap;
  insights: Insights;
  id: number;
  onSelect: (id: number) => void;
};

const LIST_LIMIT = 200;

function PageList({ title, ids, map, onSelect }: { title: string; ids: number[]; map: SiteMap; onSelect: (id: number) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <h4 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {title} ({ids.length})
      </h4>
      {ids.length === 0 ? (
        <p className="text-sm text-muted-foreground">None</p>
      ) : (
        <ul className="flex flex-col">
          {ids.slice(0, LIST_LIMIT).map((pid) => (
            <li key={pid}>
              <button
                type="button"
                onClick={() => onSelect(pid)}
                className="w-full truncate rounded px-1.5 py-1 text-left text-sm hover:bg-muted"
                title={map.pages[pid].url}
              >
                {map.pages[pid].title ?? map.pages[pid].path}
              </button>
            </li>
          ))}
          {ids.length > LIST_LIMIT && (
            <li className="px-1.5 text-xs text-muted-foreground">+{ids.length - LIST_LIMIT} more</li>
          )}
        </ul>
      )}
    </div>
  );
}

export function PagePanel({ map, insights, id, onSelect }: Props) {
  const page = map.pages[id];
  const issues = issuesFor(map, insights, id);
  const path = pathFromHome(insights, id);

  return (
    <ScrollArea className="h-full">
      <div className="flex flex-col gap-4 p-4">
        <div>
          <h3 className="text-base font-semibold leading-snug">{page.title ?? page.path}</h3>
          <a
            href={page.url}
            target="_blank"
            rel="noreferrer"
            className="break-all text-xs text-muted-foreground underline-offset-2 hover:underline"
          >
            {page.url} ↗
          </a>
        </div>

        <div className="grid grid-cols-2 gap-2 text-sm">
          <Stat label="Depth" value={page.depth === null ? "Not reachable" : `${page.depth} click${page.depth === 1 ? "" : "s"}`} />
          <Stat label="Status" value={page.status === null ? "Not fetched" : String(page.status)} />
          <Stat label="Incoming links" value={String(insights.inDegree[id])} />
          <Stat label="Outgoing links" value={String(insights.outDegree[id])} />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {page.inSitemap ? <Badge variant="secondary">In sitemap</Badge> : <Badge variant="outline">Not in sitemap</Badge>}
          {page.redirectedTo && <Badge variant="outline">Redirects</Badge>}
          {id === 0 && <Badge>Homepage</Badge>}
        </div>

        {issues.length > 0 && (
          <div className="flex flex-col gap-1.5 rounded-md border border-amber-300/60 bg-amber-50 p-3 text-sm dark:bg-amber-950/30">
            {issues.map((issue) => (
              <p key={issue.kind}>⚠ {issue.text}</p>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-1">
          <h4 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Path from homepage</h4>
          {path.length === 0 ? (
            <p className="text-sm text-muted-foreground">No path: no crawled page links here.</p>
          ) : (
            <p className="text-sm leading-relaxed">
              {path.map((pid, i) => (
                <span key={pid}>
                  {i > 0 && <span className="text-muted-foreground"> → </span>}
                  <button type="button" className="underline-offset-2 hover:underline" onClick={() => onSelect(pid)}>
                    {pid === 0 ? "Home" : map.pages[pid].path}
                  </button>
                </span>
              ))}
            </p>
          )}
        </div>

        <Separator />
        <PageList title="Linked from" ids={insights.incoming[id]} map={map} onSelect={onSelect} />
        <Separator />
        <PageList title="Links to" ids={insights.outgoing[id]} map={map} onSelect={onSelect} />
      </div>
    </ScrollArea>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border p-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}
