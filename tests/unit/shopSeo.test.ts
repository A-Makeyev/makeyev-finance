import { afterEach, describe, expect, it, vi } from 'vitest'
import { siteOrigin } from '@/config/siteUrl'
import {
  SHOP_THEMES,
} from '@/features/shop/product'
import {
  shopBreadcrumbJsonLd,
  shopProductJsonLd,
  shopProductUrl,
  shopThemeUrl,
} from '@/features/shop/structuredData'
import sitemap from '@/app/sitemap'
import robots from '@/app/robots'
import { SHOP_SEED_DESIGNS as SHOP_DESIGNS } from '@/server/shop/seedDesigns'

// The sitemap reads the live catalogue; this suite tests its static shape, so
// it should not wait on a database connection.
vi.mock('@/server/shop/products', async () => {
  const { SHOP_SEED_DESIGNS: designs } = await import('@/server/shop/seedDesigns')
  return { getStorefrontDesigns: async () => designs }
})

const origin = 'https://shop.example'
const design = SHOP_DESIGNS.find((item) => item.slug === 'stonks-only-go-up')!
const offer = { price: 129, currency: 'ILS' as const, inStock: true }

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('site origin', () => {
  it('uses SITE_URL first and strips a trailing slash', () => {
    expect(siteOrigin({ SITE_URL: 'https://shop.example/' })).toBe(origin)
  })

  it('falls back to the Render external URL, then localhost', () => {
    expect(siteOrigin({ RENDER_EXTERNAL_URL: 'https://render.example/' })).toBe(
      'https://render.example',
    )
    expect(siteOrigin({})).toBe('http://localhost:3000')
    expect(siteOrigin({ SITE_URL: '  ' })).toBe('http://localhost:3000')
  })
})

describe('product structured data', () => {
  it('builds Product data with absolute images and the live offer', () => {
    const data = shopProductJsonLd({
      design,
      description: 'A cotton T-shirt.',
      origin,
      locale: 'he',
      offer,
    })

    expect(data).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: design.name,
      description: 'A cotton T-shirt.',
      url: `${origin}/shop/products/${design.slug}`,
      brand: { '@type': 'Brand', name: 'Makeyev Finance' },
    })
    expect(data.image).toEqual(design.gallery.map((src) => `${origin}${src}`))
    expect(data.offers).toMatchObject({
      '@type': 'Offer',
      price: 129,
      priceCurrency: 'ILS',
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
    })
  })

  it('marks a sold-out design OutOfStock and keeps the English URL', () => {
    const data = shopProductJsonLd({
      design,
      description: 'A cotton T-shirt.',
      origin,
      locale: 'en',
      offer: { ...offer, inStock: false },
    })
    expect(data.url).toBe(`${origin}/en/shop/products/${design.slug}`)
    expect((data.offers as Record<string, unknown>).availability).toBe(
      'https://schema.org/OutOfStock',
    )
  })

  it('omits the offer when price or stock is unknown rather than guessing', () => {
    const data = shopProductJsonLd({
      design,
      description: 'A cotton T-shirt.',
      origin,
      locale: 'he',
      offer: null,
    })
    expect(data).not.toHaveProperty('offers')
    expect(data).toHaveProperty('name', design.name)
  })

  it('builds the same breadcrumb the page shows', () => {
    const heData = shopBreadcrumbJsonLd({
      design,
      shopName: 'כל העיצובים',
      origin,
      locale: 'he',
    })
    const items = heData.itemListElement as Record<string, unknown>[]
    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({
      position: 1,
      name: 'כל העיצובים',
      item: `${origin}/shop`,
    })
    expect(items[1]).toMatchObject({
      position: 2,
      name: design.name,
      item: `${origin}/shop/products/${design.slug}`,
    })

    const enData = shopBreadcrumbJsonLd({
      design,
      shopName: 'All designs',
      origin,
      locale: 'en',
    })
    const enItems = enData.itemListElement as Record<string, unknown>[]
    expect(enItems[0].item).toBe(`${origin}/en/shop`)
  })

  it('builds product and theme URLs for both locales', () => {
    expect(shopProductUrl(design, 'he', origin)).toBe(
      `${origin}/shop/products/${design.slug}`,
    )
    expect(shopProductUrl(design, 'en', origin)).toBe(
      `${origin}/en/shop/products/${design.slug}`,
    )
    expect(shopThemeUrl(SHOP_THEMES[0], 'he', origin)).toBe(
      `${origin}/shop/themes/${SHOP_THEMES[0]}`,
    )
    expect(shopThemeUrl(SHOP_THEMES[0], 'en', origin)).toBe(
      `${origin}/en/shop/themes/${SHOP_THEMES[0]}`,
    )
  })
})

describe('sitemap and robots', () => {
  it('lists every design and theme in both languages, paired as alternates', async () => {
    vi.stubEnv('SITE_URL', origin)
    const entries = await sitemap()
    const urls = entries.map((entry) => entry.url)

    expect(new Set(urls).size).toBe(urls.length)
    expect(urls).toHaveLength(2 + 2 + SHOP_THEMES.length * 2 + SHOP_DESIGNS.length * 2)
    for (const item of SHOP_DESIGNS) {
      expect(urls).toContain(`${origin}/shop/products/${item.slug}`)
      expect(urls).toContain(`${origin}/en/shop/products/${item.slug}`)
    }
    for (const theme of SHOP_THEMES) {
      expect(urls).toContain(`${origin}/shop/themes/${theme}`)
      expect(urls).toContain(`${origin}/en/shop/themes/${theme}`)
    }
    expect(urls).not.toContain(`${origin}/shop/bag`)

    const productEntry = entries.find((entry) => entry.url.endsWith('/shop/products/' + design.slug))
    expect(productEntry?.alternates?.languages).toEqual({
      he: `${origin}/shop/products/${design.slug}`,
      en: `${origin}/en/shop/products/${design.slug}`,
    })
  })

  it('points robots.txt at the sitemap and blocks private routes in both locales', () => {
    vi.stubEnv('SITE_URL', origin)
    const file = robots()
    expect(file.sitemap).toBe(`${origin}/sitemap.xml`)
    const rules = Array.isArray(file.rules) ? file.rules : [file.rules]
    const disallow = rules[0].disallow
    const paths = Array.isArray(disallow) ? disallow : [disallow]
    for (const path of ['/admin', '/en/admin', '/api', '/en/api', '/profile', '/en/profile']) {
      expect(paths).toContain(path)
    }
    expect(paths).not.toContain('/shop')
  })
})
