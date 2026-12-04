import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import Script from "next/script";

import { THEME_SCRIPT } from "@/lib/theme-script";

import "./globals.css";

const brand = Schibsted_Grotesk({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Link Map: see how every page on your site connects",
  description:
    "Paste a URL to map your website's internal links. Find orphan pages, pages buried too deep, and broken links. Free, no sign-up.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: the theme script adds the "dark" class before React loads
    <html lang="en" suppressHydrationWarning>
      <head>
        <Script id="theme" strategy="beforeInteractive">
          {THEME_SCRIPT}
        </Script>
      </head>
      <body className={`${brand.className} min-h-screen bg-background text-foreground antialiased`}>{children}</body>
    </html>
  );
}
