// Everything the UI shows is computed here, in the browser, from the map file:
// incoming/outgoing counts, orphans, deep pages, weak pages, hubs, paths.
// Pure functions, no React.

import type { SiteMap } from "@/lib/crawler/types";

export const DEEP_DEPTH = 3; // "buried": 3+ clicks from the homepage
export const WEAK_MAX_INCOMING = 1; // "weakly linked": 1 or fewer incoming links

export type Insights = {
  inDegree: number[];
  outDegree: number[];
  incoming: number[][]; // incoming[id] = ids of pages linking TO id
  outgoing: number[][]; // outgoing[id] = ids of pages id links TO
  parent: (number | null)[]; // shortest-path parent from the homepage
  orphans: number[];
  deep: number[];
  weak: number[];
  broken: number[];
  hubs: number[];
};

export function computeInsights(map: SiteMap): Insights {
  const n = map.pages.length;
  const inDegree = new Array<number>(n).fill(0);
  const outDegree = new Array<number>(n).fill(0);
  const incoming: number[][] = Array.from({ length: n }, () => []);
  const outgoing: number[][] = Array.from({ length: n }, () => []);

  for (const [from, to] of map.links) {
    outDegree[from]++;
    inDegree[to]++;
    outgoing[from].push(to);
    incoming[to].push(from);
  }

  // BFS from the homepage (id 0) for shortest paths.
  const parent: (number | null)[] = new Array(n).fill(null);
  const seen = new Uint8Array(n);
  if (n > 0) {
    seen[0] = 1;
    const queue = [0];
    for (let qi = 0; qi < queue.length; qi++) {
      const cur = queue[qi];
      for (const next of outgoing[cur]) {
        if (!seen[next]) {
          seen[next] = 1;
          parent[next] = cur;
          queue.push(next);
        }
      }
    }
  }

  const orphans: number[] = [];
  const deep: number[] = [];
  const weak: number[] = [];
  const broken: number[] = [];

  for (const p of map.pages) {
    if (p.id === 0) continue;
    const isOrphan = inDegree[p.id] === 0;
    if (isOrphan) orphans.push(p.id);
    else if (inDegree[p.id] <= WEAK_MAX_INCOMING) weak.push(p.id);
    if (p.depth !== null && p.depth >= DEEP_DEPTH) deep.push(p.id);
    if ((p.status !== null && p.status >= 400) || (p.error && p.error !== "Blocked by robots.txt")) {
      broken.push(p.id);
    }
  }

  const hubs = map.pages
    .map((p) => p.id)
    .sort((a, b) => inDegree[b] - inDegree[a])
    .slice(0, 10);

  return { inDegree, outDegree, incoming, outgoing, parent, orphans, deep, weak, broken, hubs };
}

/** Homepage -> ... -> id, using the BFS parents. Empty if unreachable. */
export function pathFromHome(insights: Insights, id: number): number[] {
  if (id === 0) return [0];
  if (insights.parent[id] === null) return [];
  const path = [id];
  let cur: number | null = id;
  while (cur !== null && cur !== 0) {
    cur = insights.parent[cur];
    if (cur !== null) path.push(cur);
  }
  return path.reverse();
}

export type PageIssue = { kind: "orphan" | "deep" | "weak" | "broken"; text: string };

export function issuesFor(map: SiteMap, insights: Insights, id: number): PageIssue[] {
  const p = map.pages[id];
  const issues: PageIssue[] = [];
  if (id !== 0 && insights.inDegree[id] === 0) {
    issues.push({
      kind: "orphan",
      text:
        p.foundBy === "sitemap"
          ? "Orphan: listed in the sitemap, but no page links to it. Google may struggle to find or rank it."
          : "Orphan: no crawled page links to it.",
    });
  } else if (id !== 0 && insights.inDegree[id] <= WEAK_MAX_INCOMING) {
    issues.push({ kind: "weak", text: `Weakly linked: only ${insights.inDegree[id]} page links here.` });
  }
  if (p.depth !== null && p.depth >= DEEP_DEPTH) {
    issues.push({ kind: "deep", text: `Buried: ${p.depth} clicks from the homepage.` });
  }
  if (p.status !== null && p.status >= 400) {
    issues.push({ kind: "broken", text: `Broken: returns HTTP ${p.status}.` });
  } else if (p.error) {
    issues.push({ kind: "broken", text: p.error });
  }
  return issues;
}
