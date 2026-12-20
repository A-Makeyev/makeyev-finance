import { describe, expect, it } from 'vitest'
import {
  parseShopOrderRequest,
  shopOrderTotal,
  shopSubtotal,
  soldOutSizes,
  stockBySize,
} from '@/features/shop/order'
import { MAX_CART_LINES } from '@/features/shop/product'
import { formatPayPalAmount, parseShopPricing } from '@/server/shop/config'
import { SHOP_SEED_DESIGNS as SHOP_DESIGNS } from '@/server/shop/seedDesigns'

const knownDesign = (slug: string) => SHOP_DESIGNS.some((design) => design.slug === slug)
const parseOrder = (body: unknown) => parseShopOrderRequest(body, knownDesign)

describe('parseShopOrderRequest', () => {
  const line = { productId: 'stonks-only-go-up', size: 'M', quantity: 2 }
  const valid = { items: [line], locale: 'he' }

  it('accepts a valid cart and falls back to the Hebrew return page', () => {
    expect(parseOrder(valid)).toEqual({ ...valid, discountCode: null })
    expect(parseOrder({ ...valid, locale: 'fr' })).toEqual({
      ...valid,
      locale: 'he',
      discountCode: null,
    })
  })

  it('accepts several lines, including the same design in different sizes', () => {
    const items = [
      line,
      { productId: 'bought-the-dip', size: 'L', quantity: 1 },
      { productId: 'stonks-only-go-up', size: 'XL', quantity: 1 },
    ]
    expect(parseOrder({ items, locale: 'en' })).toEqual({
      items,
      locale: 'en',
      discountCode: null,
    })
  })

  it('normalizes a discount code and refuses an impossible one', () => {
    expect(parseOrder({ ...valid, discountCode: ' stonks-10 ' })?.discountCode).toBe(
      'STONKS-10',
    )
    for (const discountCode of ['A', 'NOT VALID', 'STONKS_10', 10, {}]) {
      expect(parseOrder({ ...valid, discountCode }), String(discountCode)).toBeNull()
    }
  })

  it('refuses unknown designs and sizes instead of guessing', () => {
    expect(
      parseOrder({ ...valid, items: [{ ...line, productId: 'other-shirt' }] }),
    ).toBeNull()
    expect(parseOrder({ ...valid, items: [{ ...line, size: 'XXXL' }] })).toBeNull()
    expect(parseOrder({ ...valid, items: [{ ...line, size: '' }] })).toBeNull()
  })

  it('refuses non-positive, fractional, non-number and unsafe quantities', () => {
    for (const quantity of [0, -1, 1.5, Number.NaN, '2', Number.MAX_SAFE_INTEGER + 1]) {
      expect(
        parseOrder({ ...valid, items: [{ ...line, quantity }] }),
        String(quantity),
      ).toBeNull()
    }
    expect(
      parseOrder({ ...valid, items: [{ ...line, quantity: 250 }] })?.items[0]
        .quantity,
    ).toBe(250)
  })

  it('accepts large total units per order and still refuses too many cart lines', () => {
    const items = Array.from({ length: MAX_CART_LINES }, (_, index) => ({
      productId: SHOP_DESIGNS[index].slug,
      size: 'M' as const,
      quantity: 250,
    }))
    expect(parseOrder({ items, locale: 'he' })?.items).toHaveLength(MAX_CART_LINES)
    expect(
      parseOrder({
        items: [
          ...items,
          { productId: SHOP_DESIGNS[MAX_CART_LINES].slug, size: 'L' as const, quantity: 1 },
        ],
        locale: 'he',
      }),
    ).toBeNull()
  })

  it('refuses duplicate design/size lines and empty or oversized carts', () => {
    expect(parseOrder({ ...valid, items: [line, line] })).toBeNull()
    expect(parseOrder({ items: [], locale: 'he' })).toBeNull()
    expect(
      parseOrder({
        items: SHOP_DESIGNS.slice(0, MAX_CART_LINES + 1).map((design) => ({
          productId: design.slug,
          size: 'M' as const,
          quantity: 1,
        })),
      }),
    ).toBeNull()
  })

  it('refuses non-object bodies', () => {
    for (const body of [null, undefined, 'order', 42, []]) {
      expect(parseOrder(body)).toBeNull()
    }
  })
})

describe('shopOrderTotal', () => {
  const line = (quantity: number, unitPrice = 89) => ({ quantity, unitPrice })

  it('charges each line its own price plus shipping once', () => {
    expect(shopOrderTotal([line(1)], 15)).toBe(104)
    expect(shopOrderTotal([line(1), line(2)], 15)).toBe(282)
  })

  it('mixes sale and full-price lines without averaging them', () => {
    expect(
      shopOrderTotal([line(1, 99), line(2, 129), line(1, 59.5)], 19),
    ).toBe(435.5)
    expect(shopSubtotal([line(1, 99), line(2, 129), line(1, 59.5)])).toBe(416.5)
  })

  it('rounds agora once and handles free shipping', () => {
    expect(shopOrderTotal([line(2, 89.99)], 0)).toBe(179.98)
    expect(shopOrderTotal([line(1, 0.1)], 0.2)).toBe(0.3)
    expect(shopSubtotal([line(3, 33.33)])).toBe(99.99)
  })

  it('returns zero for a cart that should never have been accepted', () => {
    expect(shopOrderTotal([], 15)).toBe(0)
    expect(shopOrderTotal([line(0)], 15)).toBe(0)
    expect(shopOrderTotal([line(1.5)], 15)).toBe(0)
    expect(shopOrderTotal([line(1, -1)], 15)).toBe(0)
    expect(shopOrderTotal([line(1)], -1)).toBe(0)
  })
})

describe('stockBySize', () => {
  it('adds the quantities of every design in the same size', () => {
    expect(
      stockBySize([
        { size: 'M', quantity: 2 },
        { size: 'S', quantity: 1 },
        { size: 'M', quantity: 1 },
      ]),
    ).toEqual({ S: 1, M: 3, L: 0, XL: 0, XXL: 0 })
  })
})

describe('soldOutSizes', () => {
  it('names every size whose demand is above what is left, in size order', () => {
    expect(
      soldOutSizes(
        { S: 1, M: 2, L: 0, XL: 3, XXL: 0 },
        { S: 1, M: 1, L: 5, XL: 0, XXL: 0 },
      ),
    ).toEqual(['M', 'XL'])
  })

  it('treats an exact match as available and a zero cart line as fine', () => {
    expect(
      soldOutSizes({ S: 2, M: 0, L: 0, XL: 0, XXL: 0 }, { S: 2, M: 0, L: 0, XL: 0, XXL: 0 }),
    ).toEqual([])
  })

  it('treats a size with no stock record as sold out rather than available', () => {
    const stock = { S: 3, M: 3, L: 3, XL: 3 } as Record<'S' | 'M' | 'L' | 'XL' | 'XXL', number>
    expect(soldOutSizes({ S: 1, M: 0, L: 0, XL: 0, XXL: 1 }, stock)).toEqual(['XXL'])
  })
})

describe('parseShopPricing', () => {
  it('requires an explicit price and shipping value', () => {
    expect(parseShopPricing({})).toBeNull()
    expect(parseShopPricing({ SHOP_PRODUCT_PRICE_ILS: '89' })).toBeNull()
    expect(parseShopPricing({ SHOP_SHIPPING_ILS: '0' })).toBeNull()
  })

  it('accepts free shipping and trims agora precision', () => {
    expect(
      parseShopPricing({ SHOP_PRODUCT_PRICE_ILS: '89', SHOP_SHIPPING_ILS: '0' }),
    ).toEqual({ unitPrice: 89, shipping: 0 })
    expect(
      parseShopPricing({ SHOP_PRODUCT_PRICE_ILS: '89.999', SHOP_SHIPPING_ILS: '15' }),
    ).toEqual({ unitPrice: 90, shipping: 15 })
  })

  it('refuses negative, zero-price, text and oversized values', () => {
    const cases = [
      { SHOP_PRODUCT_PRICE_ILS: '0', SHOP_SHIPPING_ILS: '0' },
      { SHOP_PRODUCT_PRICE_ILS: '-1', SHOP_SHIPPING_ILS: '0' },
      { SHOP_PRODUCT_PRICE_ILS: '89', SHOP_SHIPPING_ILS: '-1' },
      { SHOP_PRODUCT_PRICE_ILS: 'abc', SHOP_SHIPPING_ILS: '0' },
      { SHOP_PRODUCT_PRICE_ILS: '1000001', SHOP_SHIPPING_ILS: '0' },
    ]
    for (const env of cases) {
      expect(parseShopPricing(env), JSON.stringify(env)).toBeNull()
    }
  })

  it('formats every PayPal amount with two decimal places', () => {
    expect(formatPayPalAmount(89)).toBe('89.00')
    expect(formatPayPalAmount(179.9)).toBe('179.90')
  })
})
