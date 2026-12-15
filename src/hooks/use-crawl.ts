"use client";

// Starts a crawl and reads the NDJSON progress stream from /api/crawl.

import { useCallback, useRef, useState } from "react";

import type { CrawlProgress, CrawlStreamEvent, SiteMap } from "@/lib/crawler/types";

type CrawlState =
  | { status: "idle" }
  | { status: "running"; progress: CrawlProgress | null }
  | { status: "done"; map: SiteMap }
  | { status: "error"; message: string };

export function useCrawl() {
  const [state, setState] = useState<CrawlState>({ status: "idle" });
  const abortRef = useRef<AbortController | null>(null);

  const start = useCallback(async (url: string): Promise<SiteMap | null> => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState({ status: "running", progress: null });

    try {
      const res = await fetch("/api/crawl", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `The server couldn't start the crawl (HTTP ${res.status}). Try again.`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // Each complete line is one JSON event; keep the unfinished tail.
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as CrawlStreamEvent;
          if (event.type === "progress") {
            setState({
              status: "running",
              progress: {
                fetched: event.fetched,
                discovered: event.discovered,
                depth: event.depth,
                currentUrl: event.currentUrl,
              },
            });
          } else if (event.type === "done") {
            setState({ status: "done", map: event.map });
            return event.map;
          } else if (event.type === "error") {
            setState({ status: "error", message: event.message });
            return null;
          }
        }
      }
      throw new Error("The connection to the server was lost before the map was finished. Try again.");
    } catch (e) {
      if (controller.signal.aborted) {
        setState({ status: "idle" });
        return null;
      }
      const message =
        e instanceof TypeError // fetch() itself failed: offline, or the connection dropped
          ? "Couldn't reach the Link Map server. Check your connection and try again."
          : e instanceof Error
            ? e.message
            : "Crawl failed";
      setState({ status: "error", message });
      return null;
    }
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return { state, start, cancel };
}
