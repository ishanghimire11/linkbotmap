// FAQ: native <details>, so it works without JavaScript and is keyboard accessible.

import { DEFAULT_CRAWL_OPTIONS } from "@/lib/crawler/types";

const FAQS = [
  {
    q: "Is it free?",
    a: `Yes. Any site up to ${DEFAULT_CRAWL_OPTIONS.maxPages} pages is free to map, with no account needed.`,
  },
  {
    q: "Will crawling slow down my website?",
    a: "No. The crawler sends a few requests per second at most, waits longer if your robots.txt asks it to, and skips anything your robots.txt blocks. It only reads public pages, the same ones any visitor can open.",
  },
  {
    q: "Where are my maps stored?",
    a: "In your own browser. We don't keep a copy of your map on our servers. To move a map to another computer, download it as a file and open it there.",
  },
  {
    q: "What if my site has more pages than the limit?",
    a: `The crawl stops at ${DEFAULT_CRAWL_OPTIONS.maxPages} pages, starting from the homepage and working outward, and the map tells you it's a partial view. Orphan pages are only reported for complete crawls, since a page outside the limit isn't necessarily an orphan.`,
  },
  {
    q: "Does it work with every website?",
    a: "It works with sites that send their links in the page's HTML, which covers most business sites, blogs, stores and docs. Apps that build every page with JavaScript in the browser may show only a few pages.",
  },
  {
    q: "What is an orphan page, and why does it matter?",
    a: "A page your sitemap lists, but that no other page links to. Visitors can't click their way to it, and search engines treat pages with no internal links as unimportant, so it rarely ranks.",
  },
];

export function Faq() {
  return (
    <div className="divide-y divide-border border-y border-border">
      {FAQS.map((f) => (
        <details key={f.q} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-md py-5 text-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
            {f.q}
            <span
              aria-hidden
              className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-transform group-open:rotate-45"
            >
              <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                <path d="M8 3v10M3 8h10" />
              </svg>
            </span>
          </summary>
          <p className="max-w-[44rem] pb-6 leading-relaxed text-muted-foreground">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
