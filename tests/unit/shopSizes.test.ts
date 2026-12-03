import { describe, expect, it } from 'vitest'
import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import {
  SHOP_SIZES,
  SHOP_SIZE_MEASUREMENTS,
  SHOP_SIZE_TOLERANCE_CM,
} from '@/features/shop/product'

describe('size guide', () => {
  it('has exactly one measurement row for every size the checkout accepts', () => {
    expect(Object.keys(SHOP_SIZE_MEASUREMENTS)).toEqual([...SHOP_SIZES])
  })

  it('gives every size a positive whole chest and length that grows with the size', () => {
    let previous: { chest: number; length: number } | null = null
    for (const size of SHOP_SIZES) {
      const row = SHOP_SIZE_MEASUREMENTS[size]
      expect(Number.isInteger(row.chest), size).toBe(true)
      expect(Number.isInteger(row.length), size).toBe(true)
      expect(row.chest, size).toBeGreaterThan(0)
      expect(row.length, size).toBeGreaterThan(0)
      if (previous) {
        expect(row.chest, size).toBeGreaterThan(previous.chest)
        expect(row.length, size).toBeGreaterThanOrEqual(previous.length)
      }
      previous = row
    }
  })

  it('states a positive whole tolerance', () => {
    expect(Number.isInteger(SHOP_SIZE_TOLERANCE_CM)).toBe(true)
    expect(SHOP_SIZE_TOLERANCE_CM).toBeGreaterThan(0)
  })

  it('has the guide and policy copy in both languages', () => {
    for (const locale of [en, he]) {
      const shop = locale.translation.shop
      for (const key of [
        'title',
        'caption',
        'intro',
        'size',
        'chest',
        'length',
        'unit',
        'fit',
        'tolerance',
      ] as const) {
        expect(shop.sizeGuide[key].trim(), key).not.toBe('')
      }
      expect(shop.details.shipping.title.trim()).not.toBe('')
      expect(shop.details.shipping.body).toContain('3-7')
      expect(shop.returns.title.trim()).not.toBe('')
      expect(shop.returns.body).toContain('14')
    }
  })
})
