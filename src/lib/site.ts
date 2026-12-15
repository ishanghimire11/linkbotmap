// The public address of this deployment. Used for metadata (Open Graph,
// sitemap) and in the crawler's user-agent, so site owners can find out
// what LinkMapBot is.
//
// Set NEXT_PUBLIC_SITE_URL in production (e.g. https://linkmap.example).
// On Vercel the production domain is picked up automatically if it isn't set.

function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export const SITE_URL = resolveSiteUrl();
export const SITE_NAME = "Link Map";
