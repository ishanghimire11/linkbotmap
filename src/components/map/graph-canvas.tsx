"use client";

// The interactive WebGL graph: graphology (data) + sigma (rendering).
// Two views:
//  - "network": all links, positioned by ForceAtlas2 in a Web Worker
//  - "tree":    each page under the page it's first reached from, radial rings by depth

import type Graph from "graphology";
import { useEffect, useRef } from "react";
import type Sigma from "sigma";

import type { SiteMap } from "@/lib/crawler/types";
import type { Insights } from "@/lib/graph/insights";
import { computeTreeLayout } from "@/lib/graph/tree-layout";

import {
  colorForPage,
  EDGE_COLOR,
  EDGE_IN_COLOR,
  EDGE_OUT_COLOR,
  FADED_COLOR,
} from "./colors";

export type HighlightMode = "all" | "orphans" | "deep" | "weak" | "broken";
export type GraphView = "network" | "tree";

type Props = {
  map: SiteMap;
  insights: Insights;
  selectedId: number | null;
  onSelect: (id: number | null) => void;
  highlight: HighlightMode;
  view: GraphView;
};

type Layout = { start: () => void; stop: () => void; kill: () => void };

function labelFor(title: string | null, path: string): string {
  const t = title?.split(/\s[|–—-]\s/)[0]?.trim();
  return t || path;
}

export function GraphCanvas({ map, insights, selectedId, onSelect, highlight, view }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sigmaRef = useRef<Sigma | null>(null);
  const graphRef = useRef<Graph | null>(null);

  // Reducers read these refs, so changing them + sigma.refresh() restyles
  // the graph without rebuilding it.
  const stateRef = useRef({
    hovered: null as string | null,
    selected: null as string | null,
    neighbors: new Set<string>(),
    highlightSet: null as Set<string> | null,
  });
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  // Build the graph + renderer. Rebuilds when the map or the view changes.
  useEffect(() => {
    let cancelled = false;
    let layout: Layout | null = null;
    let stopTimer: ReturnType<typeof setTimeout> | undefined;
    const isTree = view === "tree";

    (async () => {
      // Dynamic imports: these libraries need the browser (WebGL, workers).
      const [{ default: GraphCtor }, { default: SigmaCtor }, fa2, { default: FA2Layout }] = await Promise.all([
        import("graphology"),
        import("sigma"),
        import("graphology-layout-forceatlas2"),
        import("graphology-layout-forceatlas2/worker"),
      ]);
      if (cancelled || !containerRef.current) return;

      // Colors that depend on the theme (read once per build; switching theme re-opens fine).
      const dark = document.documentElement.classList.contains("dark");
      const edgeColor = dark ? "#2a3459" : EDGE_COLOR;
      const fadedColor = dark ? "#1c2442" : FADED_COLOR;

      const graph = new GraphCtor({ type: "directed", multi: false });
      const maxDepth = map.limits.maxDepth;
      const brokenSet = new Set(insights.broken);
      const tree = isTree ? computeTreeLayout(map, insights) : null;

      for (const p of map.pages) {
        let x: number;
        let y: number;
        if (tree) {
          ({ x, y } = tree.positions[p.id]);
        } else {
          // Start nodes on rings by depth (orphans outside) so ForceAtlas2 settles fast.
          const ring = p.depth ?? maxDepth + 2;
          const angle = Math.random() * Math.PI * 2;
          const radius = ring * 10 + Math.random() * 4;
          x = Math.cos(angle) * radius;
          y = Math.sin(angle) * radius;
        }
        graph.addNode(String(p.id), {
          x,
          y,
          size: Math.min(3 + Math.sqrt(insights.inDegree[p.id]) * 1.6, 22),
          color: colorForPage(p.depth, brokenSet.has(p.id)),
          label: labelFor(p.title, p.path),
        });
      }

      // Network: every link. Tree: only parent -> child links.
      const edges = tree ? tree.treeEdges : map.links;
      for (const [from, to] of edges) {
        const s = String(from);
        const t = String(to);
        if (!graph.hasEdge(s, t)) graph.addEdge(s, t, { color: edgeColor, size: isTree ? 0.6 : 0.4 });
      }

      const sigma = new SigmaCtor(graph, containerRef.current, {
        hideEdgesOnMove: !isTree,
        labelRenderedSizeThreshold: 15,
        labelSize: 12,
        labelColor: { color: dark ? "#c3c9de" : "#52525b" },
        zIndex: true,

        nodeReducer: (node, data) => {
          const st = stateRef.current;
          const focus = st.hovered ?? st.selected;
          const res = { ...data };
          if (focus) {
            if (node === focus) {
              res.highlighted = true;
              res.zIndex = 2;
            } else if (st.neighbors.has(node)) {
              res.zIndex = 1;
            } else {
              res.color = fadedColor;
              res.label = "";
              res.zIndex = 0;
            }
          } else if (st.highlightSet && !st.highlightSet.has(node)) {
            res.color = fadedColor;
            res.label = "";
          } else if (st.highlightSet) {
            res.zIndex = 1;
          }
          return res;
        },

        edgeReducer: (edge, data) => {
          const st = stateRef.current;
          const focus = st.hovered ?? st.selected;
          const res = { ...data };

          // Nothing focused: network hides all edges (just dots);
          // tree keeps its branches visible, since they ARE the structure.
          if (!focus) {
            if (!isTree) res.hidden = true;
            return res;
          }

          // A page is focused: show only its links.
          const source = graph.source(edge);
          const target = graph.target(edge);
          if (source === focus) {
            res.color = EDGE_OUT_COLOR; // links FROM this page
            res.size = 1.2;
          } else if (target === focus) {
            res.color = EDGE_IN_COLOR; // links TO this page
            res.size = 1.2;
          } else {
            res.hidden = true;
          }
          return res;
        },
      });

      sigma.on("enterNode", ({ node }) => {
        stateRef.current.hovered = node;
        stateRef.current.neighbors = new Set(graph.neighbors(node));
        sigma.refresh({ skipIndexation: true });
      });
      sigma.on("leaveNode", () => {
        stateRef.current.hovered = null;
        const sel = stateRef.current.selected;
        stateRef.current.neighbors = sel ? new Set(graph.neighbors(sel)) : new Set();
        sigma.refresh({ skipIndexation: true });
      });
      sigma.on("clickNode", ({ node }) => onSelectRef.current(Number(node)));
      sigma.on("clickStage", () => onSelectRef.current(null));

      sigmaRef.current = sigma;
      graphRef.current = graph;

      // Restore the current selection's neighbors after a rebuild (view switch).
      const sel = stateRef.current.selected;
      if (sel && graph.hasNode(sel)) {
        stateRef.current.neighbors = new Set(graph.neighbors(sel));
        sigma.refresh({ skipIndexation: true });
      }

      // Network only: run ForceAtlas2 in a Web Worker, then stop once settled.
      if (!isTree) {
        const settings = fa2.default.inferSettings(graph);
        const fa2Layout = new FA2Layout(graph, { settings: { ...settings, slowDown: 5, scalingRatio: 10 } });
        layout = fa2Layout;
        fa2Layout.start();
        stopTimer = setTimeout(() => fa2Layout.stop(), 2500 + Math.min(graph.order * 8, 6000));
      }
    })();

    return () => {
      cancelled = true;
      if (stopTimer) clearTimeout(stopTimer);
      layout?.kill();
      sigmaRef.current?.kill();
      sigmaRef.current = null;
      graphRef.current = null;
    };
  }, [map, insights, view]);

  // Selection changed: update neighbors, restyle, fly the camera there.
  useEffect(() => {
    const sigma = sigmaRef.current;
    const graph = graphRef.current;
    const st = stateRef.current;
    st.selected = selectedId === null ? null : String(selectedId);
    st.neighbors = st.selected && graph?.hasNode(st.selected) ? new Set(graph.neighbors(st.selected)) : new Set();
    if (!sigma) return;
    sigma.refresh({ skipIndexation: true });

    if (st.selected) {
      const pos = sigma.getNodeDisplayData(st.selected);
      if (pos) sigma.getCamera().animate({ x: pos.x, y: pos.y, ratio: 0.4 }, { duration: 500 });
    }
  }, [selectedId]);

  // Highlight mode changed (Orphans / Deep / Weak / Broken buttons).
  useEffect(() => {
    const ids =
      highlight === "orphans"
        ? insights.orphans
        : highlight === "deep"
          ? insights.deep
          : highlight === "weak"
            ? insights.weak
            : highlight === "broken"
              ? insights.broken
              : null;
    stateRef.current.highlightSet = ids ? new Set(ids.map(String)) : null;
    sigmaRef.current?.refresh({ skipIndexation: true });
  }, [highlight, insights]);

  return <div ref={containerRef} className="h-full w-full" />;
}
