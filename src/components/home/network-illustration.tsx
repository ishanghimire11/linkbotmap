// Static "Map view" illustration: sections of a site clustering together,
// with one page's links highlighted the way hovering does in the real app.
// Deterministic positions (seeded), rounded, so server and browser render identically.

import { DEPTH_COLORS, EDGE_IN_COLOR, EDGE_OUT_COLOR, ORPHAN_COLOR } from "@/components/map/colors";

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

type Node = { x: number; y: number; r: number; color: string };

const rand = seeded(7);
const round = (n: number) => Math.round(n * 100) / 100;

// Three section clusters around the homepage.
const CLUSTERS = [
  { cx: 150, cy: 120, count: 9, color: DEPTH_COLORS[2] },
  { cx: 340, cy: 95, count: 8, color: DEPTH_COLORS[1] },
  { cx: 270, cy: 255, count: 10, color: DEPTH_COLORS[3] },
];

const HOME: Node = { x: 255, y: 160, r: 11, color: DEPTH_COLORS[0] };
const nodes: Node[] = [HOME];
const clusterOf: number[] = [-1];

CLUSTERS.forEach((c, ci) => {
  for (let i = 0; i < c.count; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 18 + rand() * 48;
    nodes.push({
      x: round(c.cx + Math.cos(angle) * dist),
      y: round(c.cy + Math.sin(angle) * dist),
      r: i === 0 ? 9 : 4.5 + rand() * 3,
      color: c.color,
    });
    clusterOf.push(ci);
  }
});
nodes.push({ x: 445, y: 255, r: 5, color: ORPHAN_COLOR }); // orphan, off on its own
clusterOf.push(-2);

// Links: inside each cluster, plus every section hub to the homepage.
const edges: [number, number][] = [];
for (let i = 1; i < nodes.length; i++) {
  for (let j = i + 1; j < nodes.length; j++) {
    if (clusterOf[i] >= 0 && clusterOf[i] === clusterOf[j] && rand() < 0.35) edges.push([i, j]);
  }
}
let start = 1;
for (const c of CLUSTERS) {
  edges.push([0, start]);
  start += c.count;
}

const FOCUS = 1; // first hub: its links are "hovered"

export function NetworkIllustration({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 500 330" className={className} role="img" aria-label="Map view: pages cluster by section, with one page's links highlighted">
      {edges.map(([a, b]) => {
        const focused = a === FOCUS || b === FOCUS;
        return (
          <line
            key={`${a}-${b}`}
            x1={nodes[a].x}
            y1={nodes[a].y}
            x2={nodes[b].x}
            y2={nodes[b].y}
            stroke={focused ? (a === FOCUS ? EDGE_OUT_COLOR : EDGE_IN_COLOR) : undefined}
            className={focused ? undefined : "stroke-foreground/12"}
            strokeWidth={focused ? 2 : 1}
          />
        );
      })}
      {nodes.map((n, i) => (
        <circle key={i} cx={n.x} cy={n.y} r={n.r} fill={n.color} className="stroke-background" strokeWidth={2} />
      ))}
      <g>
        <line x1={nodes[FOCUS].x} y1={nodes[FOCUS].y} x2={nodes[FOCUS].x - 70} y2={nodes[FOCUS].y + 52} className="stroke-foreground/40" strokeWidth={1} />
        <rect x={nodes[FOCUS].x - 122} y={nodes[FOCUS].y + 52} width={104} height={26} rx={6} className="fill-card stroke-border" />
        <text x={nodes[FOCUS].x - 70} y={nodes[FOCUS].y + 69} textAnchor="middle" className="fill-foreground text-[12px] font-semibold">
          Our menu
        </text>
      </g>
    </svg>
  );
}
