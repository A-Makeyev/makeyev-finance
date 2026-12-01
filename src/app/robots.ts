import type { MetadataRoute } from 'next'
import { siteOrigin } from '@/config/siteUrl'

/**
 * Private and transient routes are disallowed in both locales. They also carry
 * `noindex` on the pages themselves, so a crawler that finds one anyway is
 * told twice, and the admin and API areas never depend on this file for
 * access control: the server checks the session on every request.
 */
export default function robots(): MetadataRoute.Robots {
  const origin = siteOrigin()
  const privatePaths = [
    '/admin',
    '/api',
    '/client',
    '/profile',
    '/login',
    '/shop/bag',
    '/shop/thank-you',
    '/shop/wishlist',
  ]
  const disallow = privatePaths.flatMap((path) => [path, `/en${path}`])

  return {
    rules: [{ userAgent: '*', allow: '/', disallow }],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  }
}
