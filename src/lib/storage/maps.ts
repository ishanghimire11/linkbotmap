// Saved maps live in the user's browser (IndexedDB), not on our server.
// Refreshing or coming back tomorrow loads instantly with zero network.

import { del, get, set } from "idb-keyval";

import type { SiteMap } from "@/lib/crawler/types";

export type MapSummary = {
  id: string;
  site: string;
  crawledAt: string;
  pages: number;
  links: number;
};

const INDEX_KEY = "maps:index";
const mapKey = (id: string) => `map:${id}`;
const MAX_SAVED = 20; // keep the 20 most recent maps

export async function listMaps(): Promise<MapSummary[]> {
  return (await get<MapSummary[]>(INDEX_KEY)) ?? [];
}

export async function getMap(id: string): Promise<SiteMap | undefined> {
  return get<SiteMap>(mapKey(id));
}

export async function saveMap(map: SiteMap): Promise<void> {
  await set(mapKey(map.id), map);
  const summary: MapSummary = {
    id: map.id,
    site: map.site,
    crawledAt: map.crawledAt,
    pages: map.pages.length,
    links: map.links.length,
  };
  const index = (await listMaps()).filter((m) => m.id !== map.id);
  index.unshift(summary);

  // Drop the oldest maps beyond the limit.
  const removed = index.splice(MAX_SAVED);
  await Promise.all(removed.map((m) => del(mapKey(m.id))));
  await set(INDEX_KEY, index);
}

export async function deleteMap(id: string): Promise<void> {
  await del(mapKey(id));
  await set(
    INDEX_KEY,
    (await listMaps()).filter((m) => m.id !== id),
  );
}

/** "Download map" button: save the JSON file to the user's computer. */
export function downloadMapJson(map: SiteMap) {
  const blob = new Blob([JSON.stringify(map)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${map.site}-link-map.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/** "Open a saved map": basic shape check before trusting a user's file. */
export function parseMapFile(text: string): SiteMap {
  const data = JSON.parse(text) as Partial<SiteMap>;
  if (!data || typeof data.id !== "string" || !Array.isArray(data.pages) || !Array.isArray(data.links)) {
    throw new Error("This doesn't look like a Link Map file");
  }
  return data as SiteMap;
}
