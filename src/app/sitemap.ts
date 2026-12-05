import type { MetadataRoute } from 'next'
import { siteOrigin } from '@/config/siteUrl'
import { SHOP_THEMES } from '@/features/shop/product'
import { getStorefrontDesigns } from '@/server/shop/products'

/**
 * The crawlable shop surface, in both locales.
 *
 * The bag, wishlist, thank-you and admin pages are deliberately absent: they
 * are private or transient and already carry `noindex`. Each entry lists both
 * language versions as alternates, which is the same pairing the pages declare
 * in their own metadata.
 *
 * Scope decision: this covers the shop and the two home pages only. The
 * calculator, articles and services have their own URLs; adding them is a
 * site-wide sitemap decision, not a shop one.
 */
const LOCALES = [
  { path: '', language: 'he' },
  { path: '/en', language: 'en' },
] as const

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin()
  const designs = await getStorefrontDesigns()

  function entries(
    hePath: string,
    changeFrequency: 'daily' | 'weekly' | 'monthly',
    priority: number,
  ): MetadataRoute.Sitemap {
    const enPath = hePath === '/' ? '/en' : `/en${hePath}`
    const languages = { he: `${origin}${hePath}`, en: `${origin}${enPath}` }
    return LOCALES.map(({ path }) => ({
      url: `${origin}${path}${hePath === '/' ? '' : hePath}`,
      changeFrequency,
      priority,
      alternates: { languages },
    }))
  }

  return [
    ...entries('/', 'weekly', 1),
    ...entries('/shop', 'daily', 0.9),
    ...SHOP_THEMES.flatMap((theme) => entries(`/shop/themes/${theme}`, 'weekly', 0.6)),
    ...designs.flatMap((design) =>
      entries(`/shop/products/${design.slug}`, 'weekly', 0.7),
    ),
  ]
}
