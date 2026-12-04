"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useCrawl } from "@/hooks/use-crawl";
import { DEFAULT_CRAWL_OPTIONS } from "@/lib/crawler/types";
import { normalizeStartUrl } from "@/lib/crawler/url"; // NOT "@/lib/crawler": that pulls in server-only code
import { listMaps, parseMapFile, saveMap, type MapSummary } from "@/lib/storage/maps";

export default function Home() {
  const router = useRouter();
  const { state, start, cancel } = useCrawl();
  const [userInput, setUserInput] = useState("");
  const [inputError, setInputError] = useState("");
  const [recent, setRecent] = useState<MapSummary[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listMaps().then(setRecent).catch(() => setRecent([]));
  }, []);

  async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    let url: string;
    try {
      url = normalizeStartUrl(userInput);
    } catch {
      setInputError("That doesn't look like a valid URL");
      return;
    }
    setInputError("");

    const map = await start(url);
    if (map) {
      await saveMap(map);
      router.push(`/map/${map.id}`);
    }
  }

  async function handleOpenFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const map = parseMapFile(await file.text());
      await saveMap(map);
      router.push(`/map/${map.id}`);
    } catch (err) {
      setInputError(err instanceof Error ? err.message : "Couldn't open that file");
    } finally {
      e.target.value = "";
    }
  }

  const running = state.status === "running";
  const progress = running ? state.progress : null;
  const percent = progress
    ? Math.min(100, Math.round((progress.fetched / Math.max(progress.discovered, 1)) * 100))
    : 0;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 py-16 font-sans dark:bg-black">
      <div className="flex w-full max-w-xl flex-col gap-6">
        <div className="text-center">
          <h1 className="text-4xl font-semibold tracking-tight">Link Map</h1>
          <p className="mt-2 text-muted-foreground">
            See how every page on your site connects. Find orphan and buried pages in minutes.
          </p>
        </div>

        <Card className="flex flex-col gap-4 p-6">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              placeholder="yoursite.com"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              inputMode="url"
              autoFocus
              disabled={running}
              aria-label="Website URL"
            />
            {running ? (
              <Button type="button" variant="outline" onClick={cancel}>
                Cancel
              </Button>
            ) : (
              <Button type="submit" disabled={!userInput.trim()}>
                Map my site
              </Button>
            )}
          </form>

          {inputError && <p className="text-sm text-red-500">{inputError}</p>}

          {running && (
            <div className="flex flex-col gap-2">
              <Progress value={percent} />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>
                  {progress
                    ? `Crawled ${progress.fetched} of ${progress.discovered} pages found · depth ${progress.depth}`
                    : "Starting…"}
                </span>
                <span>max {DEFAULT_CRAWL_OPTIONS.maxPages} pages</span>
              </div>
              {progress?.currentUrl && (
                <p className="truncate font-mono text-xs text-muted-foreground">{progress.currentUrl}</p>
              )}
            </div>
          )}

          {state.status === "error" && <p className="text-sm text-red-500">{state.message}</p>}

          <div className="flex items-center justify-between border-t pt-4 text-xs text-muted-foreground">
            <span>
              Up to {DEFAULT_CRAWL_OPTIONS.maxPages} pages · {DEFAULT_CRAWL_OPTIONS.maxDepth} clicks deep · no sign-up
            </span>
            <button type="button" className="underline underline-offset-2" onClick={() => fileRef.current?.click()}>
              Open a saved map
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={handleOpenFile} />
          </div>
        </Card>

        {recent.length > 0 && (
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-medium text-muted-foreground">Your recent maps</h2>
            <div className="flex flex-col divide-y rounded-lg border bg-background">
              {recent.map((m) => (
                <Link
                  key={m.id}
                  href={`/map/${m.id}`}
                  className="flex items-center justify-between px-4 py-3 text-sm hover:bg-muted"
                >
                  <span className="font-medium">{m.site}</span>
                  <span className="text-xs text-muted-foreground">
                    {m.pages} pages · {new Date(m.crawledAt).toLocaleDateString()}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
