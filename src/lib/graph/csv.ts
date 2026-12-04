// Export pages + insights as CSV (opens in Excel / Google Sheets).
// Pure function, easy to test.

import type { SiteMap } from "@/lib/crawler/types";

import { issuesFor, type Insights } from "./insights";

function cell(value: string | number | boolean | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  // Quote if it contains a comma, quote or newline; double any quotes.
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function pagesToCsv(map: SiteMap, insights: Insights, ids?: number[]): string {
  const header = ["URL", "Title", "Depth", "Incoming links", "Outgoing links", "Status", "In sitemap", "Issues"];
  const rows = (ids ?? map.pages.map((p) => p.id)).map((id) => {
    const p = map.pages[id];
    return [
      p.url,
      p.title ?? "",
      p.depth ?? "",
      insights.inDegree[id],
      insights.outDegree[id],
      p.status ?? p.error ?? "",
      p.inSitemap ? "yes" : "no",
      issuesFor(map, insights, id)
        .map((i) => i.kind)
        .join("; "),
    ]
      .map(cell)
      .join(",");
  });
  return [header.join(","), ...rows].join("\n");
}

/** Trigger a CSV download in the browser. */
export function downloadCsv(csv: string, filename: string) {
  // BOM so Excel opens UTF-8 (accents, emoji) correctly.
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
