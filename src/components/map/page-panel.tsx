"use client";

// Side panel for the selected page: details, issues, path from home,
// and clickable "linked from" / "links to" lists.

import type { SiteMap } from "@/lib/crawler/types";
import { issuesFor, pathFromHome, type Insights } from "@/lib/graph/insights";

import { colorForPage, EDGE_IN_COLOR, EDGE_OUT_COLOR } from "./colors";

type Props = {
  map: SiteMap;
  insights: Insights;
  id: number;
  onSelect: (id: number) => void;
  onClose: () => void;
};

const LIST_LIMIT = 200;
const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function PageList({
  title,
  lineColor,
  ids,
  map,
  insights,
  onSelect,
}: {
  title: string;
  lineColor: string;
  ids: number[];
  map: SiteMap;
  insights: Insights;
  onSelect: (id: number) => void;
}) {
  const broken = new Set(insights.broken);
  return (
    <section className="flex flex-col gap-2">
      <h4 className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        <span aria-hidden className="h-0.5 w-4 rounded-full" style={{ backgroundColor: lineColor }} />
        {title}
        <span className="tabular-nums">{ids.length}</span>
      </h4>
      {ids.length === 0 ? (
        <p className="text-xs text-muted-foreground">None</p>
      ) : (
        <ul className="-mx-1 flex flex-col">
          {ids.slice(0, LIST_LIMIT).map((pid) => (
            <li key={pid}>
              <button
                type="button"
                onClick={() => onSelect(pid)}
                className={`flex w-full items-center gap-2.5 rounded-md px-1 py-1.5 text-left text-[13px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground ${FOCUS_RING}`}
                title={map.pages[pid].url}
              >
                <span
                  aria-hidden
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: colorForPage(map.pages[pid].depth, broken.has(pid)) }}
                />
                <span className="truncate">{map.pages[pid].title ?? map.pages[pid].path}</span>
              </button>
            </li>
          ))}
          {ids.length > LIST_LIMIT && (
            <li className="px-1 py-1 text-xs text-muted-foreground">+{ids.length - LIST_LIMIT} more</li>
          )}
        </ul>
      )}
    </section>
  );
}

export function PagePanel({ map, insights, id, onSelect, onClose }: Props) {
  const page = map.pages[id];
  const issues = issuesFor(map, insights, id);
  const path = pathFromHome(insights, id);
  const color = colorForPage(page.depth, insights.broken.includes(id));

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-border px-5">
        <button
          type="button"
          onClick={onClose}
          className={`inline-flex items-center gap-1.5 rounded-md text-xs text-muted-foreground transition-colors hover:text-foreground ${FOCUS_RING}`}
        >
          <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
            <path d="M10 4L6 8l4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Overview
        </button>
        <kbd className="rounded border border-border px-1.5 text-[11px] text-muted-foreground">Esc</kbd>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex flex-col gap-6 p-5">
          <div className="flex gap-3">
            <span
              aria-hidden
              className="mt-[7px] size-2 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
            />
            <div className="min-w-0">
              <h3 className="text-base font-medium leading-snug tracking-tight">{page.title ?? page.path}</h3>
              <a
                href={page.url}
                target="_blank"
                rel="noreferrer"
                className={`mt-1 block break-all text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline ${FOCUS_RING}`}
              >
                {page.url} ↗
              </a>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border">
            <Stat
              label="Clicks from home"
              value={page.depth === null ? "Not reachable" : id === 0 ? "Homepage" : String(page.depth)}
            />
            <Stat label="Status" value={page.status === null ? "Not fetched" : String(page.status)} />
            <Stat label="Links in" value={String(insights.inDegree[id])} />
            <Stat label="Links out" value={String(insights.outDegree[id])} />
          </dl>

          <div className="flex flex-wrap gap-1.5 text-xs">
            <Tag>{page.inSitemap ? "In sitemap" : "Not in sitemap"}</Tag>
            {page.redirectedTo && <Tag>Redirects</Tag>}
          </div>

          {issues.length > 0 && (
            <ul className="flex flex-col gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/[0.06] p-3 text-[13px] leading-relaxed">
              {issues.map((issue) => (
                <li key={issue.kind}>{issue.text}</li>
              ))}
            </ul>
          )}

          <section className="flex flex-col gap-2">
            <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Path from homepage</h4>
            {path.length === 0 ? (
              <p className="text-xs text-muted-foreground">No path: no crawled page links here.</p>
            ) : (
              <ol className="flex flex-wrap items-center gap-1 text-xs">
                {path.map((pid, i) => (
                  <li key={pid} className="flex items-center gap-1">
                    {i > 0 && (
                      <svg viewBox="0 0 16 16" className="size-3 text-muted-foreground" aria-hidden>
                        <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelect(pid)}
                      className={`max-w-[200px] truncate rounded-md border px-2 py-0.5 transition-colors ${FOCUS_RING} ${
                        pid === id ? "border-foreground/30 bg-muted font-medium" : "border-border text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {pid === 0 ? "Home" : map.pages[pid].path}
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <PageList title="Linked from" lineColor={EDGE_IN_COLOR} ids={insights.incoming[id]} {...{ map, insights, onSelect }} />
          <PageList title="Links to" lineColor={EDGE_OUT_COLOR} ids={insights.outgoing[id]} {...{ map, insights, onSelect }} />
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-background px-3.5 py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-base font-medium tabular-nums tracking-tight">{value}</dd>
    </div>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="rounded-md border border-border px-2 py-0.5 text-muted-foreground">{children}</span>;
}
