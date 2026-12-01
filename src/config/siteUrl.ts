/**
 * The public origin used for absolute URLs in metadata, JSON-LD and the
 * sitemap.
 *
 * `SITE_URL` is the explicit setting. Render supplies `RENDER_EXTERNAL_URL`,
 * so a Blueprint deploy works without a second variable. The localhost
 * fallback is for development only: set `SITE_URL` in production, otherwise
 * canonical links and the sitemap point at the wrong host.
 */
export function siteOrigin(env: Record<string, string | undefined> = process.env): string {
  const raw =
    env.SITE_URL?.trim() || env.RENDER_EXTERNAL_URL?.trim() || 'http://localhost:3000'
  return raw.replace(/\/+$/, '')
}
