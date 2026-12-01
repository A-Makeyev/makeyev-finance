import { describe, expect, it } from 'vitest'
import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import {
  SHOP_DESIGNS,
  SHOP_THEMES,
  filterShopDesigns,
  isShopTheme,
} from '@/features/shop/product'

describe('theme landing pages', () => {
  it('gives every theme real copy in both languages', () => {
    for (const locale of [en, he]) {
      for (const theme of SHOP_THEMES) {
        const copy = locale.translation.shop.themePages[theme]
        expect(copy.title.trim(), theme).not.toBe('')
        expect(copy.intro.trim(), theme).not.toBe('')
        expect(copy.metaTitle.trim(), theme).not.toBe('')
        expect(copy.metaDescription.trim(), theme).not.toBe('')
        expect(copy.metaTitle.length, theme).toBeGreaterThan(copy.title.length)
      }
    }
  })

  it('has at least one design behind every theme page', () => {
    for (const theme of SHOP_THEMES) {
      const designs = filterShopDesigns(SHOP_DESIGNS, null, theme)
      expect(designs.length, theme).toBeGreaterThan(0)
      expect(designs.every((design) => design.theme === theme), theme).toBe(true)
    }
  })

  it('validates the route parameter instead of trusting it', () => {
    for (const theme of SHOP_THEMES) expect(isShopTheme(theme)).toBe(true)
    for (const value of ['', 'stocks', 'bulls bears', null, 3, undefined]) {
      expect(isShopTheme(value)).toBe(false)
    }
  })
})
