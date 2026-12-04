"use client";

// /map/<id>: load the map from this browser's IndexedDB and show it.
// (Later: if it's not here, fetch the shared copy from Supabase Storage.)

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { MapView } from "@/components/map/map-view";
import type { SiteMap } from "@/lib/crawler/types";
import { getMap } from "@/lib/storage/maps";

export default function MapPage() {
  const { id } = useParams<{ id: string }>();
  const [map, setMap] = useState<SiteMap | null | undefined>(undefined); // undefined = loading

  useEffect(() => {
    getMap(id)
      .then((m) => setMap(m ?? null))
      .catch(() => setMap(null));
  }, [id]);

  if (map === undefined) {
    return <div className="flex h-screen items-center justify-center text-sm text-muted-foreground">Loading map…</div>;
  }

  if (map === null) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-2 text-center">
        <p className="font-medium">This map isn&apos;t saved in this browser.</p>
        <p className="text-sm text-muted-foreground">Maps live on the device that created them (sharing comes later).</p>
        <Link href="/" className="text-sm underline">
          Map a site
        </Link>
      </div>
    );
  }

  return <MapView map={map} />;
}
