import { describe, expect, it } from 'vitest'
import {
  agorotFromIls,
  ilsFromAgorot,
  parseMoneyInput,
  parseSaleEndInput,
  resolveShopPrice,
  saleEndInputValue,
} from '@/features/shop/pricing'

const NOW = new Date('2026-12-05T12:00:00.000Z')

describe('resolveShopPrice', () => {
  it('uses the env fallback when the product has no price of its own', () => {
    expect(resolveShopPrice(129, {}, NOW)).toEqual({
      unitPrice: 129,
      compareAtPrice: null,
      percentOff: null,
    })
    expect(resolveShopPrice(null, {}, NOW)).toBeNull()
  })

  it('lets a per-product price override the fallback', () => {
    expect(resolveShopPrice(129, { priceAgorot: 9900 }, NOW)).toEqual({
      unitPrice: 99,
      compareAtPrice: null,
      percentOff: null,
    })
  })

  it('applies an active sale and reports the struck price and whole percent off', () => {
    expect(
      resolveShopPrice(129, { salePriceAgorot: 9900, saleEndsAt: '2026-12-31' }, NOW),
    ).toEqual({
      unitPrice: 99,
      compareAtPrice: 129,
      percentOff: 23,
    })
  })

  it('keeps the base price once the sale end has passed', () => {
    expect(
      resolveShopPrice(129, { salePriceAgorot: 9900, saleEndsAt: '2026-12-04' }, NOW),
    ).toEqual({ unitPrice: 129, compareAtPrice: null, percentOff: null })
  })

  it('ignores a sale that is not below the base price', () => {
    expect(resolveShopPrice(129, { salePriceAgorot: 12900 }, NOW)).toEqual({
      unitPrice: 129,
      compareAtPrice: null,
      percentOff: null,
    })
    expect(resolveShopPrice(129, { salePriceAgorot: 15000 }, NOW)).toEqual({
      unitPrice: 129,
      compareAtPrice: null,
      percentOff: null,
    })
  })

  it('compares a sale against a per-product base, not the env price', () => {
    expect(
      resolveShopPrice(129, { priceAgorot: 8000, salePriceAgorot: 6000 }, NOW),
    ).toEqual({ unitPrice: 60, compareAtPrice: 80, percentOff: 25 })
  })

  it('rejects invalid stored values instead of showing them', () => {
    for (const fields of [
      { priceAgorot: 0 },
      { priceAgorot: -100 },
      { priceAgorot: 99.5 },
      { salePriceAgorot: 0 },
      { salePriceAgorot: Number.NaN },
    ]) {
      expect(resolveShopPrice(129, fields, NOW)).toEqual({
        unitPrice: 129,
        compareAtPrice: null,
        percentOff: null,
      })
    }
  })
})

describe('money conversion', () => {
  it('rounds to whole agorot', () => {
    expect(agorotFromIls(129)).toBe(12900)
    expect(agorotFromIls(89.99)).toBe(8999)
    expect(agorotFromIls(0.1 + 0.2)).toBe(30)
    expect(ilsFromAgorot(8999)).toBe(89.99)
  })
})

describe('parseMoneyInput', () => {
  it('accepts empty, whole and two-decimal amounts', () => {
    expect(parseMoneyInput('')).toEqual({ ok: true, agorot: null })
    expect(parseMoneyInput('129')).toEqual({ ok: true, agorot: 12900 })
    expect(parseMoneyInput('89.9')).toEqual({ ok: true, agorot: 8990 })
    expect(parseMoneyInput('89.99')).toEqual({ ok: true, agorot: 8999 })
  })

  it('refuses zero, negatives, three decimals, text and the cap', () => {
    for (const raw of ['0', '-5', '10.999', 'abc', '1,000', '1000000.01']) {
      expect(parseMoneyInput(raw), raw).toEqual({ ok: false })
    }
  })
})

describe('parseSaleEndInput', () => {
  it('stores a picked day as the end of that UTC day', () => {
    const parsed = parseSaleEndInput('2026-12-31')
    expect(parsed.ok).toBe(true)
    if (parsed.ok) {
      expect(parsed.date?.toISOString()).toBe('2026-12-31T23:59:59.999Z')
      expect(saleEndInputValue(parsed.date)).toBe('2026-12-31')
    }
  })

  it('treats empty as no end date and refuses malformed or rolled-over dates', () => {
    expect(parseSaleEndInput('')).toEqual({ ok: true, date: null })
    for (const raw of ['31/12/2026', '2026-02-31', '2026-13-01', 'soon']) {
      expect(parseSaleEndInput(raw), raw).toEqual({ ok: false })
    }
  })
})
