import { describe, expect, it } from 'vitest'
import {
  activeShippingRates,
  parseShippingRateInput,
  resolveShopShippingRate,
  SHOP_DOMESTIC_COUNTRY,
  type ShopShippingRate,
  type ShippingRateFields,
} from '@/features/shop/shipping'
import { SHOP_POSTAL_MAX_LENGTH } from '@/features/shop/address'
import { ilsFromAgorot } from '@/features/shop/pricing'

describe('resolveShopShippingRate', () => {
  const rates: ShopShippingRate[] = [
    { countryCode: 'US', rate: 39.9 },
    { countryCode: 'GB', rate: 0 },
  ]

  it('uses the domestic rate for Israel and ignores international rows', () => {
    expect(SHOP_DOMESTIC_COUNTRY).toBe('IL')
    expect(
      resolveShopShippingRate('IL', 25, [{ countryCode: 'IL', rate: 5 }]),
    ).toBe(25)
    expect(resolveShopShippingRate('IL', 0, [])).toBe(0)
    expect(resolveShopShippingRate('IL', null, [])).toBeNull()
    expect(resolveShopShippingRate('IL', Number.NaN, [])).toBeNull()
    expect(resolveShopShippingRate('IL', Number.POSITIVE_INFINITY, [])).toBeNull()
    expect(resolveShopShippingRate('IL', -1, [])).toBeNull()
  })

  it('returns a configured international rate including free shipping', () => {
    expect(resolveShopShippingRate('US', 25, rates)).toBe(39.9)
    expect(resolveShopShippingRate('GB', 25, rates)).toBe(0)
  })

  it('refuses missing, malformed or unknown destinations', () => {
    expect(resolveShopShippingRate('CA', 25, rates)).toBeNull()
    expect(resolveShopShippingRate('us', 25, rates)).toBeNull()
    expect(resolveShopShippingRate('ZZ', 25, rates)).toBeNull()
    expect(resolveShopShippingRate('', 25, rates)).toBeNull()
    expect(
      resolveShopShippingRate('FR', 25, [{ countryCode: 'FR', rate: Number.NaN }]),
    ).toBeNull()
    expect(
      resolveShopShippingRate('FR', 25, [{ countryCode: 'FR', rate: -2 }]),
    ).toBeNull()
  })
})

describe('parseShippingRateInput', () => {
  it('accepts zero and two decimal places', () => {
    expect(parseShippingRateInput('0')).toEqual({ ok: true, agorot: 0 })
    expect(parseShippingRateInput('0.00')).toEqual({ ok: true, agorot: 0 })
    expect(parseShippingRateInput('25')).toEqual({ ok: true, agorot: 2500 })
    expect(parseShippingRateInput(' 25.5 ')).toEqual({ ok: true, agorot: 2550 })
    expect(parseShippingRateInput('25.55')).toEqual({ ok: true, agorot: 2555 })
    expect(parseShippingRateInput('1000000')).toEqual({ ok: true, agorot: 100_000_000 })
  })

  it('rejects empty, negative, malformed or oversized input', () => {
    for (const raw of [
      '',
      '   ',
      '-1',
      '-0.01',
      '1.234',
      '.5',
      '1,5',
      '1e3',
      'abc',
      '1000000.01',
      'NaN',
    ]) {
      expect(parseShippingRateInput(raw), raw).toEqual({ ok: false })
    }
  })
})

describe('activeShippingRates', () => {
  const docs: ShippingRateFields[] = [
    { countryCode: 'US', rateAgorot: 3990, active: true },
    { countryCode: 'GB', rateAgorot: 0, active: true },
    { countryCode: 'CA', rateAgorot: 1200, active: false },
    { countryCode: 'IL', rateAgorot: 900, active: true },
    { countryCode: 'us', rateAgorot: 1000, active: true },
    { countryCode: 'ZZ', rateAgorot: 1000, active: true },
    { countryCode: 'FR', rateAgorot: -1, active: true },
    { countryCode: 'DE', rateAgorot: 12.5, active: true },
    { countryCode: 'IT', rateAgorot: 100_000_001, active: true },
    { countryCode: 'AU', rateAgorot: 5000, active: true },
    { countryCode: 'AU', rateAgorot: 6000, active: true },
  ]

  it('filters inactive, domestic, malformed and duplicate rows then sorts', () => {
    expect(activeShippingRates(docs, ilsFromAgorot)).toEqual([
      { countryCode: 'AU', rate: 50 },
      { countryCode: 'GB', rate: 0 },
      { countryCode: 'US', rate: 39.9 },
    ])
  })

  it('keeps the first of duplicate country rows', () => {
    expect(
      activeShippingRates(
        [
          { countryCode: 'US', rateAgorot: 500, active: true },
          { countryCode: 'US', rateAgorot: 700, active: true },
        ],
        ilsFromAgorot,
      ),
    ).toEqual([{ countryCode: 'US', rate: 5 }])
  })

  it('returns an empty list for no usable input', () => {
    expect(activeShippingRates([], ilsFromAgorot)).toEqual([])
    expect(
      activeShippingRates(
        [{ countryCode: 'US', rateAgorot: 3990, active: false }],
        ilsFromAgorot,
      ),
    ).toEqual([])
  })

  it('exposes the shared postal max length', () => {
    expect(SHOP_POSTAL_MAX_LENGTH).toBe(12)
  })
})
