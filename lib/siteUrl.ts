/** The public address of the site, for the sitemap and link previews. Set SITE_URL in Vercel once a
 * custom domain is live; until then the Vercel address is used. */
export function siteUrl(): string {
  const raw = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://life-discovery-app.vercel.app");
  return raw.replace(/\/+$/, "");
}
