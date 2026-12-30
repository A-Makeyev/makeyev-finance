import { describe, expect, it } from 'vitest'
import {
  SHOP_COUNTRY_CODES,
  SHOP_COUNTRY_NAMES,
  SHOP_COUNTRY_ORDER,
  isShopCountryCode,
  shopCountryName,
  shopCountryOptions,
} from '@/features/shop/countries'

describe('shop country codes', () => {
  it('lists every ISO 3166-1 alpha-2 code once in uppercase', () => {
    expect(SHOP_COUNTRY_CODES).toHaveLength(249)
    expect(new Set(SHOP_COUNTRY_CODES).size).toBe(249)
    for (const code of SHOP_COUNTRY_CODES) {
      expect(code).toMatch(/^[A-Z]{2}$/)
    }
    expect(SHOP_COUNTRY_CODES).toContain('IL')
    expect(SHOP_COUNTRY_CODES).toContain('US')
    expect(SHOP_COUNTRY_CODES).toContain('GB')
  })

  it('accepts only exact uppercase codes from the list', () => {
    expect(isShopCountryCode('IL')).toBe(true)
    expect(isShopCountryCode('US')).toBe(true)
    expect(isShopCountryCode('il')).toBe(false)
    expect(isShopCountryCode('ZZ')).toBe(false)
    expect(isShopCountryCode(' USA ')).toBe(false)
    expect(isShopCountryCode('')).toBe(false)
    expect(isShopCountryCode(undefined)).toBe(false)
    expect(isShopCountryCode(42)).toBe(false)
  })
})

describe('shop country names and options', () => {
  it('localizes names and falls back to the code for unknown values', () => {
    expect(shopCountryName('US', 'en')).toBe('United States')
    expect(shopCountryName('US', 'he')).toBe('ארצות הברית')
    expect(shopCountryName('US', 'en-US')).toBe('United States')
    expect(shopCountryName('ZZ', 'en')).toBe('ZZ')
    expect(shopCountryName('US', 'fr')).toBe(shopCountryName('US', 'he'))
  })

  it('keeps every code named in both languages so server and browser agree', () => {
    for (const code of SHOP_COUNTRY_CODES) {
      expect(SHOP_COUNTRY_NAMES[code]?.he).toBeTruthy()
      expect(SHOP_COUNTRY_NAMES[code]?.en).toBeTruthy()
    }
    expect(shopCountryName('FK', 'he')).toBe(SHOP_COUNTRY_NAMES.FK.he)
    expect(shopCountryName('HK', 'he')).toBe(SHOP_COUNTRY_NAMES.HK.he)
    expect(shopCountryName('PS', 'he')).toBe(SHOP_COUNTRY_NAMES.PS.he)
  })

  it('returns localized options in the stored order and supports exclusions', () => {
    for (const language of ['he', 'en'] as const) {
      const all = shopCountryOptions(language)
      expect(all).toHaveLength(249)
      expect(all.map((option) => option.code)).toEqual([...SHOP_COUNTRY_ORDER[language]])
      expect(all.map((option) => option.name)).toEqual(
        SHOP_COUNTRY_ORDER[language].map((code) => SHOP_COUNTRY_NAMES[code][language]),
      )
    }
    const all = shopCountryOptions('en')
    expect(all[0]?.code).toBe('AF')
    expect(all.find((option) => option.code === 'US')?.name).toBe('United States')

    const subset = shopCountryOptions('he', { exclude: ['IL', 'US'] })
    expect(subset).toHaveLength(247)
    expect(subset.some((option) => option.code === 'IL')).toBe(false)
    expect(subset.some((option) => option.code === 'US')).toBe(false)
    expect(subset.some((option) => option.code === 'GB')).toBe(true)
  })
})
