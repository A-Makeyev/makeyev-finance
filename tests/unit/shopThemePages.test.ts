import { describe, expect, it } from 'vitest'
import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import {
  MAX_SHOP_THEME_LENGTH,
  SHOP_THEMES,
  filterShopDesigns,
  isBuiltInShopTheme,
  isShopTheme,
  shopThemeName,
  shopThemeOptions,
} from '@/features/shop/product'
import { SHOP_SEED_DESIGNS as SHOP_DESIGNS } from '@/server/shop/seedDesigns'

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
    for (const theme of SHOP_THEMES) expect(isBuiltInShopTheme(theme)).toBe(true)
    for (const value of ['', 'stocks', 'bulls bears', 'קריפטו', null, 3, undefined]) {
      expect(isBuiltInShopTheme(value)).toBe(false)
    }
  })
})

describe('print series labels', () => {
  it('accepts a custom series an admin typed, including non-Latin names', () => {
    for (const value of ['stocks', 'DeFi Memes', 'קריפטו', 'a1']) {
      expect(isShopTheme(value), value).toBe(true)
    }
  })

  it('rejects labels that are empty, too long or would break a URL', () => {
    for (const value of [
      '',
      'a',
      ' padded',
      'padded ',
      'a'.repeat(MAX_SHOP_THEME_LENGTH + 1),
      '<script>',
      'a&b',
      'a/b',
      'a#b',
      'a?b',
      'a%b',
      'a\\b',
      null,
      3,
      undefined,
    ]) {
      expect(isShopTheme(value), String(value)).toBe(false)
    }
  })

  it('lists the built-in series first, then any custom series once, in catalogue order', () => {
    const options = shopThemeOptions([
      { theme: 'zeta' },
      { theme: 'slogans' },
      { theme: 'alpha' },
      { theme: 'zeta' },
    ])
    expect(options.slice(0, SHOP_THEMES.length)).toEqual([...SHOP_THEMES])
    expect(options.slice(SHOP_THEMES.length)).toEqual(['zeta', 'alpha'])
  })

  it('humanizes an id-style label but leaves a typed name as typed', () => {
    expect(shopThemeName('my-series')).toBe('My Series')
    expect(shopThemeName('קריפטו')).toBe('קריפטו')
  })
})
