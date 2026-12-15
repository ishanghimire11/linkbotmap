"use client"; // Error boundaries must be Client Components

import Link from "next/link";
import { useEffect } from "react";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Something went wrong.</h1>
      <p className="max-w-sm text-sm text-muted-foreground">Your saved maps are safe in this browser. Try again, or start over.</p>
      <div className="mt-2 flex items-center gap-4 text-sm">
        <button
          type="button"
          onClick={() => retry()}
          className="h-9 rounded-lg bg-primary px-4 font-medium text-primary-foreground hover:opacity-85"
        >
          Try again
        </button>
        <Link href="/" className="underline underline-offset-4 hover:text-muted-foreground">
          Home
        </Link>
      </div>
    </main>
  );
}
