"use client";

// Table view: every page in a sortable, searchable table + CSV export.
// Plain HTML table, no table library needed at this size (a few hundred rows).

import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SiteMap } from "@/lib/crawler/types";
import { downloadCsv, pagesToCsv } from "@/lib/graph/csv";
import { issuesFor, type Insights, type PageIssue } from "@/lib/graph/insights";

type SortKey = "page" | "depth" | "in" | "out" | "status";
type SortDir = "asc" | "desc";

type Props = {
  map: SiteMap;
  insights: Insights;
  /** Only show these page ids (from the Orphans/Weak/Buried/Broken buttons). null = all. */
  visibleIds: number[] | null;
  selectedId: number | null;
  onSelect: (id: number) => void;
};

const ISSUE_LABEL: Record<PageIssue["kind"], string> = {
  orphan: "Orphan",
  weak: "Weak",
  deep: "Buried",
  broken: "Broken",
};

const COLUMNS: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: "page", label: "Page", numeric: false },
  { key: "depth", label: "Depth", numeric: true },
  { key: "in", label: "In", numeric: true },
  { key: "out", label: "Out", numeric: true },
  { key: "status", label: "Status", numeric: true },
];

export function PagesTable({ map, insights, visibleIds, selectedId, onSelect }: Props) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("in");
  const [sortDir, setSortDir] = useState<SortDir>("asc"); // fewest incoming links first = problems first

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let ids = visibleIds ?? map.pages.map((p) => p.id);

    if (q) {
      ids = ids.filter((id) => {
        const p = map.pages[id];
        return p.url.toLowerCase().includes(q) || (p.title ?? "").toLowerCase().includes(q);
      });
    }

    // Value to sort by for each column. Missing values (null) always go last.
    const value = (id: number): string | number | null => {
      const p = map.pages[id];
      switch (sortKey) {
        case "page":
          return (p.title ?? p.path).toLowerCase();
        case "depth":
          return p.depth;
        case "in":
          return insights.inDegree[id];
        case "out":
          return insights.outDegree[id];
        case "status":
          return p.status;
      }
    };

    const dir = sortDir === "asc" ? 1 : -1;
    return [...ids].sort((a, b) => {
      const va = value(a);
      const vb = value(b);
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      if (va < vb) return -1 * dir;
      if (va > vb) return 1 * dir;
      return a - b; // stable tiebreak
    });
  }, [map, insights, visibleIds, query, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "page" ? "asc" : "desc");
    }
  }

  return (
    <div className="flex h-full flex-col bg-background">
      <div className="flex items-center gap-3 border-b border-border px-4 py-2.5">
        <Input
          placeholder="Search by title or URL…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-8 max-w-xs rounded-md px-3 text-sm"
          aria-label="Search pages"
        />
        <span className="text-xs text-muted-foreground">
          {rows.length} of {map.pages.length} pages
        </span>
        <Button
          variant="outline"
          size="sm"
          className="ml-auto h-8 rounded-md px-3 text-xs"
          onClick={() => downloadCsv(pagesToCsv(map, insights, rows), `${map.site}-pages.csv`)}
        >
          Export CSV
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-background shadow-[0_1px_0_var(--border)]">
            <tr>
              {COLUMNS.map((c) => (
                <th
                  key={c.key}
                  className={`px-4 py-2 text-xs font-medium text-muted-foreground ${c.numeric ? "text-right" : "text-left"}`}
                  aria-sort={sortKey === c.key ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
                >
                  <button type="button" onClick={() => toggleSort(c.key)} className="hover:text-foreground">
                    {c.label}
                    {sortKey === c.key && <span className="ml-1">{sortDir === "asc" ? "↑" : "↓"}</span>}
                  </button>
                </th>
              ))}
              <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">Issues</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((id) => {
              const p = map.pages[id];
              const issues = issuesFor(map, insights, id);
              return (
                <tr
                  key={id}
                  onClick={() => onSelect(id)}
                  className={`cursor-pointer border-b border-border hover:bg-muted/50 ${selectedId === id ? "bg-muted" : ""}`}
                >
                  <td className="max-w-[420px] px-4 py-2">
                    <div className="truncate font-medium">{p.title ?? p.path}</div>
                    <div className="truncate text-xs text-muted-foreground">{p.path}</div>
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{p.depth ?? "–"}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{insights.inDegree[id]}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{insights.outDegree[id]}</td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {p.status ?? <span className="text-muted-foreground">–</span>}
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex flex-wrap gap-1">
                      {issues.map((i) => (
                        <Badge key={i.kind} variant={i.kind === "broken" || i.kind === "orphan" ? "destructive" : "secondary"}>
                          {ISSUE_LABEL[i.kind]}
                        </Badge>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No pages match.</p>}
      </div>
    </div>
  );
}
