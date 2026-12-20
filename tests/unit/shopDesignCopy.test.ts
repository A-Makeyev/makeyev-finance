import { describe, expect, it } from 'vitest'
import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { shopDesignDescription } from '@/i18n/shopCopy'
import { SHOP_SEED_DESIGNS as SHOP_DESIGNS } from '@/server/shop/seedDesigns'

describe('per-design product copy', () => {
  it('has a non-empty description for every design in both languages', () => {
    for (const locale of [en, he]) {
      const designs = locale.translation.shop.designs as Record<
        string,
        { description: string }
      >
      expect(Object.keys(designs), locale === en ? 'en' : 'he').toHaveLength(
        SHOP_DESIGNS.length,
      )
      for (const design of SHOP_DESIGNS) {
        const description = designs[design.slug]?.description ?? ''
        expect(description.trim(), `${design.slug} in ${locale === en ? 'en' : 'he'}`).not.toBe('')
      }
    }
  })

  it('uses different copy for every design, not one templated sentence', () => {
    for (const locale of [en, he]) {
      const descriptions = SHOP_DESIGNS.map(
        (design) =>
          (
            locale.translation.shop.designs as Record<string, { description: string }>
          )[design.slug].description,
      )
      expect(new Set(descriptions).size, locale === en ? 'en' : 'he').toBe(
        SHOP_DESIGNS.length,
      )
    }
  })

  it('keeps the copy short enough for a product card and metadata', () => {
    for (const locale of [en, he]) {
      for (const design of SHOP_DESIGNS) {
        const description = (
          locale.translation.shop.designs as Record<string, { description: string }>
        )[design.slug].description
        expect(description.length, design.slug).toBeLessThanOrEqual(180)
        expect(description, design.slug).not.toContain('{{')
        expect(description.trim(), design.slug).toBe(description)
      }
    }
  })

  it('looks up the copy for a known slug and returns nothing for an unknown one', () => {
    expect(shopDesignDescription('en', 'stonks-only-go-up')).toContain('chart')
    expect(shopDesignDescription('he', 'stonks-only-go-up')).toContain('גרף')
    expect(shopDesignDescription('en', 'not-a-design')).toBe('')
  })
})
