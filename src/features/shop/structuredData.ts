import { SITE } from '@/config/siteConfig'
import type { ShopDesign, ShopTheme } from './product'

/**
 * Schema.org data for the shop.
 *
 * Pure functions that take their copy and URLs as arguments, so the product
 * pages can build the data on the server and a unit test can check the shape
 * without a browser. Prices come from the server configuration and availability
 * from the live stock snapshot; nothing here reads the request.
 */

export type ShopStructuredLocale = 'he' | 'en'

export interface ShopStructuredOffer {
  price: number
  currency: 'ILS'
  inStock: boolean
}

function localePrefix(locale: ShopStructuredLocale): string {
  return locale === 'en' ? '/en' : ''
}

export function shopProductUrl(
  design: ShopDesign,
  locale: ShopStructuredLocale,
  origin: string,
): string {
  return `${origin}${localePrefix(locale)}/shop/products/${design.slug}`
}

export function shopThemeUrl(
  theme: ShopTheme,
  locale: ShopStructuredLocale,
  origin: string,
): string {
  return `${origin}${localePrefix(locale)}/shop/themes/${theme}`
}

/**
 * Product rich-result data. `offer` is omitted when the price or the stock is
 * unknown, rather than claiming a price or availability the page cannot back.
 */
export function shopProductJsonLd({
  design,
  description,
  origin,
  locale,
  offer,
}: {
  design: ShopDesign
  description: string
  origin: string
  locale: ShopStructuredLocale
  offer: ShopStructuredOffer | null
}): Record<string, unknown> {
  const url = shopProductUrl(design, locale, origin)
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: design.name,
    description,
    image: design.gallery.map((src) => `${origin}${src}`),
    brand: { '@type': 'Brand', name: SITE.name },
    url,
    ...(offer
      ? {
          offers: {
            '@type': 'Offer',
            url,
            price: offer.price,
            priceCurrency: offer.currency,
            availability: offer.inStock
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
          },
        }
      : {}),
  }
}

/** Shop index then design, matching the breadcrumb the page actually shows. */
export function shopBreadcrumbJsonLd({
  design,
  shopName,
  origin,
  locale,
}: {
  design: ShopDesign
  shopName: string
  origin: string
  locale: ShopStructuredLocale
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: shopName,
        item: `${origin}${localePrefix(locale)}/shop`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: design.name,
        item: shopProductUrl(design, locale, origin),
      },
    ],
  }
}
