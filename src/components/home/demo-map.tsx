// Hero illustration: a small fictional website drawn as a radial tree with the
// same layout + colors as the real Tree view. It grows outward ring by ring,
// the way the crawler explores a site (one depth at a time).
// Pure SVG + CSS animation: no client JS needed.

import { colorForPage } from "@/components/map/colors";
import type { CrawlPage, SiteMap } from "@/lib/crawler/types";
import { computeInsights } from "@/lib/graph/insights";
import { computeTreeLayout } from "@/lib/graph/tree-layout";

// A made-up bakery site. [path, parentPath | null (orphan), status?]
const DEMO: [string, string | null, number?][] = [
  ["/", ""],
  ["/menu", "/"],
  ["/order", "/"],
  ["/about", "/"],
  ["/blog", "/"],
  ["/visit", "/"],
  ["/menu/cakes", "/menu"],
  ["/menu/bread", "/menu"],
  ["/menu/pastries", "/menu"],
  ["/menu/cakes/wedding", "/menu/cakes"],
  ["/menu/cakes/birthday", "/menu/cakes"],
  ["/menu/bread/sourdough", "/menu/bread"],
  ["/menu/bread/rye", "/menu/bread"],
  ["/order/pickup", "/order"],
  ["/order/delivery", "/order"],
  ["/order/catering", "/order", 404],
  ["/about/team", "/about"],
  ["/about/story", "/about"],
  ["/blog/recipes", "/blog"],
  ["/blog/news", "/blog"],
  ["/blog/recipes/starter", "/blog/recipes"],
  ["/blog/recipes/croissants", "/blog/recipes"],
  ["/blog/recipes/starter/feeding", "/blog/recipes/starter"],
  ["/blog/recipes/starter/feeding/schedule", "/blog/recipes/starter/feeding"],
  ["/blog/news/2025", "/blog/news"],
  ["/visit/hours", "/visit"],
  ["/visit/parking", "/visit"],
  ["/holiday-hours-2023", null],
];

const ORPHAN_PATH = "/holiday-hours-2023";
const DEEP_PATH = "/blog/recipes/starter/feeding/schedule";

function buildDemoMap(): SiteMap {
  const idByPath = new Map(DEMO.map(([path], i) => [path, i]));
  const depthOf = (path: string): number | null => {
    if (path === "/") return 0;
    const parent = DEMO.find(([p]) => p === path)?.[1];
    if (!parent) return null;
    const d = depthOf(parent);
    return d === null ? null : d + 1;
  };
  const pages: CrawlPage[] = DEMO.map(([path, , status], id) => ({
    id,
    url: `https://bakery.example${path}`,
    path,
    title: null,
    depth: depthOf(path),
    status: status ?? 200,
    inSitemap: true,
    foundBy: depthOf(path) === null ? "sitemap" : "link",
  }));
  const links = DEMO.flatMap(([path, parent], id): [number, number][] =>
    parent ? [[idByPath.get(parent)!, id]] : [],
  );
  return {
    id: "demo",
    site: "bakery.example",
    startUrl: "https://bakery.example/",
    crawledAt: "",
    durationMs: 0,
    limits: { maxPages: 300, maxDepth: 10, includeSubdomains: false },
    pages,
    links,
    external: [],
    stats: { pagesFetched: 0, sitemapUrls: 0, truncated: false, hitPageLimit: false, hitDepthLimit: false, robotsBlocked: 0 },
  };
}

const map = buildDemoMap();
const insights = computeInsights(map);
const { positions, treeEdges } = computeTreeLayout(map, insights);
const orphanId = map.pages.findIndex((p) => p.path === ORPHAN_PATH);
const deepId = map.pages.findIndex((p) => p.path === DEEP_PATH);
const maxDepth = Math.max(...map.pages.map((p) => p.depth ?? 0));

// The real layout puts orphans on a far outer ring. For the illustration,
// tuck the orphan into an empty spot just outside the tree instead.
const ORPHAN_ANGLE = (-38 * Math.PI) / 180;
positions[orphanId] = { x: Math.cos(ORPHAN_ANGLE) * 330, y: Math.sin(ORPHAN_ANGLE) * 330 };

// Round so the server (Node) and the browser produce identical numbers:
// trig functions can differ in the last decimal places, which breaks hydration.
for (const p of positions) {
  p.x = Math.round(p.x * 100) / 100;
  p.y = Math.round(p.y * 100) / 100;
}

const PAD = 60;
const TEXT_ROOM = 300; // horizontal space for callout labels
const xs = positions.map((p) => p.x);
const ys = positions.map((p) => p.y);
const minX = Math.min(...xs) - PAD - TEXT_ROOM;
const minY = Math.min(...ys) - PAD;
const width = Math.max(...xs) + PAD + TEXT_ROOM - minX;
const height = Math.max(...ys) + PAD - minY;

const STEP_MS = 260; // delay between rings
const delayFor = (depth: number | null) => `${((depth ?? maxDepth + 1) + 0.5) * STEP_MS}ms`;
const radiusFor = (depth: number | null) => (depth === 0 ? 24 : depth === 1 ? 16 : depth === null ? 14 : 12);

function Callout({ id, text, dx, dy }: { id: number; text: string; dx: number; dy: number }) {
  const { x, y } = positions[id];
  const tx = x + dx;
  const ty = y + dy;
  return (
    <g className="demo-callout" style={{ animationDelay: `${(maxDepth + 2.5) * STEP_MS}ms` }}>
      <line x1={x} y1={y} x2={tx} y2={ty} className="stroke-foreground/50" strokeWidth={2} />
      <text
        x={tx + (dx > 0 ? 10 : -10)}
        y={ty + 9}
        textAnchor={dx > 0 ? "start" : "end"}
        className="fill-foreground text-[27px] font-semibold"
      >
        {text}
      </text>
    </g>
  );
}

export function DemoMap({ className = "" }: { className?: string }) {
  const brokenSet = new Set(insights.broken);
  const orphan = positions[orphanId];
  const deep = positions[deepId];

  return (
    <svg
      viewBox={`${minX} ${minY} ${width} ${height}`}
      className={className}
      role="img"
      aria-label="Example: a bakery website mapped as a tree, with an orphan page and a page five clicks deep highlighted"
    >
      {/* Depth rings, like contour lines on a survey map */}
      {Array.from({ length: maxDepth + 1 }, (_, d) => d + 1).map((d) => (
        <circle
          key={d}
          cx={0}
          cy={0}
          r={d * 100}
          className="demo-ring fill-none stroke-foreground/15"
          strokeWidth={2}
          strokeDasharray="3 12"
          style={{ animationDelay: delayFor(d - 1) }}
        />
      ))}

      {treeEdges.map(([from, to]) => (
        <line
          key={`${from}-${to}`}
          x1={positions[from].x}
          y1={positions[from].y}
          x2={positions[to].x}
          y2={positions[to].y}
          className="demo-edge stroke-foreground/30"
          strokeWidth={2.5}
          style={{ animationDelay: delayFor(map.pages[to].depth) }}
        />
      ))}

      {map.pages.map((p) => (
        <circle
          key={p.id}
          cx={positions[p.id].x}
          cy={positions[p.id].y}
          r={radiusFor(p.depth)}
          fill={colorForPage(p.depth, brokenSet.has(p.id))}
          className="demo-node stroke-background"
          strokeWidth={4}
          style={{ animationDelay: delayFor(p.depth), transformOrigin: `${positions[p.id].x}px ${positions[p.id].y}px` }}
        />
      ))}

      {/* Orphan pulse */}
      <circle cx={orphan.x} cy={orphan.y} r={14} className="demo-pulse fill-none stroke-[#e11d48]" strokeWidth={3} style={{ transformOrigin: `${orphan.x}px ${orphan.y}px` }} />

      <Callout id={orphanId} text="Nothing links here" dx={orphan.x >= 0 ? 60 : -60} dy={-44} />
      <Callout id={deepId} text="5 clicks deep" dx={deep.x >= 0 ? 60 : -60} dy={44} />
    </svg>
  );
}
