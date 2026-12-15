import type { Metadata } from "next";

// Maps live in each visitor's own browser: nothing here for search engines.
export const metadata: Metadata = {
  title: "Map",
  robots: { index: false, follow: false },
};

export default function MapLayout({ children }: { children: React.ReactNode }) {
  return children;
}
