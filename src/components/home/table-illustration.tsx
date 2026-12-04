// Static "Table view" illustration: the sortable page list, problems first.

const ROWS: { title: string; path: string; depth: string; incoming: number; status: string; issues: string[] }[] = [
  { title: "Holiday hours 2023", path: "/holiday-hours-2023", depth: "–", incoming: 0, status: "200", issues: ["Orphan"] },
  { title: "Catering", path: "/order/catering", depth: "2", incoming: 1, status: "404", issues: ["Weak", "Broken"] },
  { title: "Starter feeding schedule", path: "/blog/recipes/starter/feeding/schedule", depth: "5", incoming: 1, status: "200", issues: ["Weak", "Buried"] },
  { title: "Wedding cakes", path: "/menu/cakes/wedding", depth: "3", incoming: 2, status: "200", issues: ["Buried"] },
  { title: "Order for pickup", path: "/order/pickup", depth: "2", incoming: 14, status: "200", issues: [] },
];

const ISSUE_STYLE: Record<string, string> = {
  Orphan: "bg-destructive/12 text-destructive",
  Broken: "bg-destructive/12 text-destructive",
  Weak: "bg-muted text-muted-foreground",
  Buried: "bg-muted text-muted-foreground",
};

export function TableIllustration({ className = "" }: { className?: string }) {
  return (
    <div className={`overflow-hidden rounded-xl border border-border bg-card text-left text-[13px] ${className}`} aria-label="Table view example">
      <table className="w-full">
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            <th className="px-3 py-2 text-left font-medium">Page</th>
            <th className="px-3 py-2 text-right font-medium">Depth</th>
            <th className="whitespace-nowrap px-3 py-2 text-right font-medium">In ↑</th>
            <th className="px-3 py-2 text-right font-medium">Status</th>
            <th className="hidden px-3 py-2 text-left font-medium sm:table-cell">Issues</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => (
            <tr key={r.path} className="border-b border-border last:border-0">
              <td className="max-w-[180px] px-3 py-2.5">
                <div className="truncate font-semibold">{r.title}</div>
                <div className="truncate text-xs text-muted-foreground">{r.path}</div>
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums">{r.depth}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{r.incoming}</td>
              <td className={`px-3 py-2.5 text-right tabular-nums ${r.status === "404" ? "font-semibold text-destructive" : ""}`}>{r.status}</td>
              <td className="hidden px-3 py-2.5 sm:table-cell">
                <div className="flex flex-wrap gap-1">
                  {r.issues.map((i) => (
                    <span key={i} className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${ISSUE_STYLE[i]}`}>
                      {i}
                    </span>
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
