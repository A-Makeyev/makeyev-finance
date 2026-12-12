import { describe, expect, it } from 'vitest'
import {
  applyShopDiscount,
  normalizeShopDiscountCode,
  parseDiscountDateInput,
  parseDiscountLimitInput,
  parseDiscountPercentInput,
  shopDiscountCoversProduct,
  shopDiscountEligibleSubtotal,
  shopDiscountFailure,
  type ShopDiscountRule,
} from '@/features/shop/discount'

const percent = (value: number, minSubtotalAgorot = 0): ShopDiscountRule => ({
  kind: 'percent',
  value,
  minSubtotalAgorot,
})

describe('normalizeShopDiscountCode', () => {
  it('trims, uppercases and accepts letters, digits and hyphens', () => {
    expect(normalizeShopDiscountCode('  stonks-10 ')).toBe('STONKS-10')
    expect(normalizeShopDiscountCode('AB')).toBe('AB')
  })

  it('rejects an empty, too short, too long or symbolic code', () => {
    expect(normalizeShopDiscountCode('A')).toBeNull()
    expect(normalizeShopDiscountCode('A'.repeat(33))).toBeNull()
    expect(normalizeShopDiscountCode('HELLO WORLD')).toBeNull()
    expect(normalizeShopDiscountCode('HELLO_10')).toBeNull()
    expect(normalizeShopDiscountCode(10)).toBeNull()
  })
})

describe('applyShopDiscount', () => {
  it('takes a percent off the subtotal only, not shipping', () => {
    expect(applyShopDiscount(129, 25, percent(15))).toEqual({
      subtotal: 129,
      discount: 19.35,
      shipping: 25,
      total: 134.65,
    })
  })

  it('rounds a percent once, in agorot', () => {
    // 9999 agorot * 33% = 3299.67, rounded to 3300 agorot.
    expect(applyShopDiscount(99.99, 0, percent(33))).toEqual({
      subtotal: 99.99,
      discount: 33,
      shipping: 0,
      total: 66.99,
    })
  })

  it('caps a fixed discount at the subtotal and keeps shipping', () => {
    expect(applyShopDiscount(50, 25, { kind: 'fixed', value: 8000, minSubtotalAgorot: 0 })).toEqual({
      subtotal: 50,
      discount: 50,
      shipping: 25,
      total: 25,
    })
  })

  it('waives shipping and nothing else for a free-shipping code', () => {
    expect(
      applyShopDiscount(129, 25, { kind: 'free_shipping', value: 0, minSubtotalAgorot: 0 }),
    ).toEqual({ subtotal: 129, discount: 0, shipping: 0, total: 129 })
  })

  it('leaves the shipping charge when the subtotal is empty', () => {
    expect(applyShopDiscount(0, 25, percent(10))).toEqual({
      subtotal: 0,
      discount: 0,
      shipping: 25,
      total: 25,
    })
  })

  it('never produces a negative total', () => {
    const result = applyShopDiscount(10, 0, { kind: 'fixed', value: 100000, minSubtotalAgorot: 0 })
    expect(result).toEqual({ subtotal: 10, discount: 10, shipping: 0, total: 0 })
  })

  it('refuses an invalid rule or amount', () => {
    expect(applyShopDiscount(129, 25, percent(0))).toBeNull()
    expect(applyShopDiscount(129, 25, percent(101))).toBeNull()
    expect(applyShopDiscount(129, 25, percent(12.5))).toBeNull()
    expect(applyShopDiscount(129, 25, { kind: 'fixed', value: 0, minSubtotalAgorot: 0 })).toBeNull()
    expect(
      applyShopDiscount(129, 25, { kind: 'free_shipping', value: 1, minSubtotalAgorot: 0 }),
    ).toBeNull()
    expect(applyShopDiscount(-1, 25, percent(10))).toBeNull()
    expect(applyShopDiscount(129, Number.NaN, percent(10))).toBeNull()
  })
})

const now = new Date('2026-12-05T12:00:00.000Z')

type TestRule = ShopDiscountRule & {
  active: boolean
  startsAt: Date | null
  endsAt: Date | null
}

function rule(overrides: Partial<TestRule> = {}): TestRule {
  return {
    kind: 'percent',
    value: 10,
    minSubtotalAgorot: 0,
    active: true,
    startsAt: null,
    endsAt: null,
    ...overrides,
  }
}

describe('shopDiscountFailure', () => {
  it('accepts an active code inside its dates', () => {
    expect(shopDiscountFailure(rule(), 129, now)).toBeNull()
  })

  it('refuses an inactive, future or expired code', () => {
    expect(shopDiscountFailure(rule({ active: false }), 129, now)).toBe('inactive')
    expect(
      shopDiscountFailure(rule({ startsAt: new Date('2026-12-06T00:00:00.000Z') }), 129, now),
    ).toBe('not_started')
    expect(
      shopDiscountFailure(rule({ endsAt: new Date('2026-12-05T12:00:00.000Z') }), 129, now),
    ).toBe('expired')
  })

  it('enforces the minimum subtotal exactly at the boundary', () => {
    expect(shopDiscountFailure(rule({ minSubtotalAgorot: 12900 }), 129, now)).toBeNull()
    expect(shopDiscountFailure(rule({ minSubtotalAgorot: 12901 }), 129, now)).toBe('min_subtotal')
  })

  it('rejects a malformed stored rule', () => {
    expect(shopDiscountFailure(rule({ value: 0 }), 129, now)).toBe('invalid')
    expect(shopDiscountFailure(rule({ kind: 'fixed', value: 0 }), 129, now)).toBe('invalid')
    expect(shopDiscountFailure(rule({ minSubtotalAgorot: -1 }), 129, now)).toBe('invalid')
  })
})

describe('scoped codes', () => {
  const lines = [
    { productId: 'bull-run-shirt', unitPrice: 129, quantity: 2 },
    { productId: 'bear-market-shirt', unitPrice: 99, quantity: 1 },
  ]

  it('treats an absent list as every product and an empty list as none', () => {
    expect(shopDiscountCoversProduct({}, 'bull-run-shirt')).toBe(true)
    expect(shopDiscountCoversProduct({ productIds: [] }, 'bull-run-shirt')).toBe(false)
    expect(
      shopDiscountCoversProduct({ productIds: ['bull-run-shirt'] }, 'bull-run-shirt'),
    ).toBe(true)
    expect(
      shopDiscountCoversProduct({ productIds: ['bull-run-shirt'] }, 'bear-market-shirt'),
    ).toBe(false)
  })

  it('sums only assigned lines', () => {
    expect(
      shopDiscountEligibleSubtotal({ productIds: ['bull-run-shirt'] }, lines),
    ).toBe(258)
    expect(shopDiscountEligibleSubtotal({}, lines)).toBe(357)
    expect(shopDiscountEligibleSubtotal({ productIds: [] }, lines)).toBe(0)
  })

  it('discounts only the eligible part of the cart', () => {
    // 10% of 258, not of the 357 subtotal.
    expect(applyShopDiscount(357, 25, percent(10), 258)).toEqual({
      subtotal: 357,
      discount: 25.8,
      shipping: 25,
      total: 356.2,
    })
    // A fixed code is capped at the eligible amount, not the whole cart.
    expect(
      applyShopDiscount(357, 0, { kind: 'fixed', value: 30000, minSubtotalAgorot: 0 }, 258),
    ).toEqual({ subtotal: 357, discount: 258, shipping: 0, total: 99 })
  })

  it('refuses a scoped code that matches nothing in the cart', () => {
    expect(
      shopDiscountFailure(
        rule({ productIds: ['another-design'] }),
        357,
        now,
        shopDiscountEligibleSubtotal({ productIds: ['another-design'] }, lines),
      ),
    ).toBe('not_applicable')
    expect(shopDiscountFailure(rule({ productIds: [] }), 357, now, 0)).toBe('not_applicable')
  })

  it('checks the minimum against eligible lines for a scoped code', () => {
    expect(
      shopDiscountFailure(rule({ productIds: ['bull-run-shirt'], minSubtotalAgorot: 25800 }), 357, now, 258),
    ).toBeNull()
    expect(
      shopDiscountFailure(rule({ productIds: ['bull-run-shirt'], minSubtotalAgorot: 30000 }), 357, now, 258),
    ).toBe('min_subtotal')
  })
})

describe('admin discount inputs', () => {
  it('parses a whole percent between 1 and 100', () => {
    expect(parseDiscountPercentInput('15')).toBe(15)
    expect(parseDiscountPercentInput('100')).toBe(100)
    expect(parseDiscountPercentInput('0')).toBeNull()
    expect(parseDiscountPercentInput('101')).toBeNull()
    expect(parseDiscountPercentInput('12.5')).toBeNull()
    expect(parseDiscountPercentInput('')).toBeNull()
  })

  it('parses an optional positive limit', () => {
    expect(parseDiscountLimitInput('')).toEqual({ ok: true, value: null })
    expect(parseDiscountLimitInput(' 25 ')).toEqual({ ok: true, value: 25 })
    expect(parseDiscountLimitInput('0')).toEqual({ ok: false })
    expect(parseDiscountLimitInput('-2')).toEqual({ ok: false })
    expect(parseDiscountLimitInput('1.5')).toEqual({ ok: false })
  })

  it('parses a date field at the start or end of the day and rejects rollover', () => {
    const start = parseDiscountDateInput('2026-12-05', 'start')
    expect(start.ok && start.date?.toISOString()).toBe('2026-12-05T00:00:00.000Z')
    const end = parseDiscountDateInput('2026-12-05', 'end')
    expect(end.ok && end.date?.toISOString()).toBe('2026-12-05T23:59:59.999Z')
    expect(parseDiscountDateInput('2026-02-31', 'start')).toEqual({ ok: false })
    expect(parseDiscountDateInput('', 'start')).toEqual({ ok: true, date: null })
  })
})
