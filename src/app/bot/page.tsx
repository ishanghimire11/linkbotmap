import type { Metadata } from "next";

import { Logo } from "@/components/logo";
import { BOT_NAME, DEFAULT_CRAWL_OPTIONS } from "@/lib/crawler/types";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: `${BOT_NAME}, the Link Map crawler`,
  description: `What ${BOT_NAME} is, how it behaves, and how to block it with robots.txt.`,
  alternates: { canonical: "/bot" },
};

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export default function BotPage() {
  const perSecond = Math.round(1000 / DEFAULT_CRAWL_OPTIONS.minRequestIntervalMs);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex h-16 w-full max-w-2xl items-center px-6">
        <Logo />
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 pb-24 pt-12">
        <h1 className="text-3xl font-semibold tracking-tight">{BOT_NAME}</h1>
        <p className="mt-4 leading-relaxed text-muted-foreground">
          {BOT_NAME} is the crawler behind <a href={SITE_URL} className="text-foreground underline underline-offset-4">Link Map</a>.
          It visits a website only when someone asks Link Map to map that site, and reads its public pages to draw a map of
          how they link to each other.
        </p>

        <h2 className="mt-12 text-sm font-medium uppercase tracking-wider text-muted-foreground">How it behaves</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed">
          <li>Follows your robots.txt, including rules for <code className="font-mono text-sm">{BOT_NAME}</code> and for <code className="font-mono text-sm">*</code>.</li>
          <li>Honors <code className="font-mono text-sm">Crawl-delay</code> (up to 2 seconds between requests).</li>
          <li>Sends at most about {perSecond} requests per second, and at most {DEFAULT_CRAWL_OPTIONS.maxPages} pages per visit.</li>
          <li>Only reads HTML pages. It skips images, PDFs and other files, and never submits forms.</li>
          <li>
            Identifies itself with this user-agent:
            <code className="mt-2 block break-all rounded-md bg-muted px-3 py-2 font-mono text-xs">
              Mozilla/5.0 (compatible; {BOT_NAME}/1.0; +{SITE_URL}/bot)
            </code>
          </li>
        </ul>

        <h2 className="mt-12 text-sm font-medium uppercase tracking-wider text-muted-foreground">Blocking it</h2>
        <p className="mt-4 leading-relaxed">Add this to your site&apos;s robots.txt:</p>
        <pre className="mt-3 rounded-md bg-muted px-4 py-3 font-mono text-sm">
          {`User-agent: ${BOT_NAME}\nDisallow: /`}
        </pre>

        {CONTACT && (
          <p className="mt-12 leading-relaxed text-muted-foreground">
            Questions or problems? Email{" "}
            <a href={`mailto:${CONTACT}`} className="text-foreground underline underline-offset-4">
              {CONTACT}
            </a>
            .
          </p>
        )}
      </main>
    </div>
  );
}
