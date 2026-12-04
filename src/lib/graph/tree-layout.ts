// Radial tree layout: homepage in the center, one ring per click depth.
// Each page hangs off the page it was FIRST reached from (the BFS parent
// computed in insights.ts). Pages nothing reaches (orphans) go on an outer ring.
// Pure functions, no React, no libraries.

import type { SiteMap } from "@/lib/crawler/types";

import type { Insights } from "./insights";

export type TreeLayout = {
  positions: { x: number; y: number }[]; // positions[pageId]
  treeEdges: [number, number][]; // [parent, child]
};

const RING_GAP = 100; // distance between rings

export function computeTreeLayout(map: SiteMap, insights: Insights): TreeLayout {
  const n = map.pages.length;
  const positions = Array.from({ length: n }, () => ({ x: 0, y: 0 }));
  const treeEdges: [number, number][] = [];
  if (n === 0) return { positions, treeEdges };

  // 1. Children lists from the BFS parents. Sort by path so a section's
  //    pages (/admissions/...) sit next to each other on the ring.
  const children: number[][] = Array.from({ length: n }, () => []);
  for (let id = 1; id < n; id++) {
    const parent = insights.parent[id];
    if (parent !== null) {
      children[parent].push(id);
      treeEdges.push([parent, id]);
    }
  }
  for (const list of children) {
    list.sort((a, b) => map.pages[a].path.localeCompare(map.pages[b].path));
  }

  // 2. Subtree sizes: bigger branches get a bigger slice of the circle.
  //    Iterative post-order (no recursion limits on deep sites).
  const size = new Array<number>(n).fill(1);
  const order: number[] = [];
  const stack = [0];
  while (stack.length > 0) {
    const id = stack.pop()!;
    order.push(id);
    stack.push(...children[id]);
  }
  for (let i = order.length - 1; i >= 0; i--) {
    const id = order[i];
    for (const c of children[id]) size[id] += size[c];
  }

  // 3. Give each node an angle range; place it in the middle of its range,
  //    at radius = depth * RING_GAP. Children split the parent's range.
  let maxDepth = 0;
  const queue: { id: number; depth: number; start: number; end: number }[] = [
    { id: 0, depth: 0, start: 0, end: Math.PI * 2 },
  ];
  for (let qi = 0; qi < queue.length; qi++) {
    const { id, depth, start, end } = queue[qi];
    maxDepth = Math.max(maxDepth, depth);

    const angle = (start + end) / 2;
    const radius = depth * RING_GAP;
    positions[id] = { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };

    const kids = children[id];
    const total = kids.reduce((sum, c) => sum + size[c], 0);
    let cursor = start;
    for (const c of kids) {
      const slice = ((end - start) * size[c]) / total;
      queue.push({ id: c, depth: depth + 1, start: cursor, end: cursor + slice });
      cursor += slice;
    }
  }

  // 4. Unreachable pages (orphans) spread evenly on an outer ring.
  const unreachable: number[] = [];
  for (let id = 1; id < n; id++) {
    if (insights.parent[id] === null) unreachable.push(id);
  }
  const outer = (maxDepth + 1.5) * RING_GAP;
  unreachable.forEach((id, i) => {
    const angle = (i / unreachable.length) * Math.PI * 2;
    positions[id] = { x: Math.cos(angle) * outer, y: Math.sin(angle) * outer };
  });

  return { positions, treeEdges };
}
