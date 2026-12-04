// Brand mark: a homepage node with three branches, one ring out.

import Link from "next/link";

export function Logo() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2 rounded-md text-[15px] font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <circle cx="16" cy="16" r="13" className="fill-none stroke-border" strokeDasharray="1.5 3" />
        <path d="M16 16 L16 4.5 M16 16 L26 21.5 M16 16 L6 21.5" className="stroke-foreground/45" strokeWidth="1.5" />
        <circle cx="16" cy="4.5" r="2.6" fill="#2563eb" />
        <circle cx="26" cy="21.5" r="2.6" fill="#0891b2" />
        <circle cx="6" cy="21.5" r="2.6" fill="#059669" />
        <circle cx="16" cy="16" r="4.2" className="fill-primary" />
      </svg>
      Link Map
    </Link>
  );
}
