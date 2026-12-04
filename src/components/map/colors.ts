// One place for the map's colors so the graph and the legend always agree.

export const DEPTH_COLORS = [
  "#7c3aed", // 0: homepage (violet)
  "#2563eb", // 1 click (blue)
  "#0891b2", // 2 clicks (cyan)
  "#059669", // 3 clicks (emerald)
  "#d97706", // 4+ clicks (amber)
];
export const ORPHAN_COLOR = "#e11d48"; // rose: never reached through links
export const BROKEN_COLOR = "#71717a"; // zinc: error / 4xx / 5xx
export const FADED_COLOR = "#e4e4e7";
export const EDGE_COLOR = "#d4d4d8";
export const EDGE_IN_COLOR = "#2563eb"; // links pointing TO the selected page
export const EDGE_OUT_COLOR = "#f59e0b"; // links FROM the selected page

export function colorForPage(depth: number | null, broken: boolean): string {
  if (broken) return BROKEN_COLOR;
  if (depth === null) return ORPHAN_COLOR;
  return DEPTH_COLORS[Math.min(depth, DEPTH_COLORS.length - 1)];
}
