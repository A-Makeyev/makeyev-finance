import { beforeEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const ratelimit = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const products = vi.hoisted(() => ({ getStorefrontDesigns: vi.fn() }))
const shipping = vi.hoisted(() => ({ resolveShopDestinationShipping: vi.fn() }))
const discounts = vi.hoisted(() => ({
  getShopDiscount: vi.fn(),
  evaluateShopDiscount: vi.fn(),
}))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/ratelimit', () => ratelimit)
vi.mock('@/server/shop/products', () => products)
vi.mock('@/server/shop/shipping', () => shipping)
vi.mock('@/server/shop/discounts', () => discounts)

import { POST } from '@/app/api/shop/discount/preview/route'

function request(body: unknown) {
  return new Request('http://localhost/api/shop/discount/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.1' },
    body: JSON.stringify(body),
  })
}

const validBody = {
  discountCode: 'STONKS10',
  countryCode: 'US',
  items: [{ productId: 'bought-the-dip', size: 'M', quantity: 1 }],
}

const discountDoc = {
  code: 'STONKS10',
  kind: 'percent',
  value: 10,
  minSubtotalAgorot: 0,
  active: true,
  startsAt: null,
  endsAt: null,
}

beforeEach(() => {
  session.getServerSession.mockReset()
  session.getServerSession.mockResolvedValue(null)
  ratelimit.consumeRateLimit.mockReset()
  ratelimit.consumeRateLimit.mockResolvedValue(true)
  products.getStorefrontDesigns.mockReset()
  products.getStorefrontDesigns.mockResolvedValue([
    { slug: 'bought-the-dip', name: 'Bought the Dip', unitPrice: 129 },
  ])
  shipping.resolveShopDestinationShipping.mockReset()
  shipping.resolveShopDestinationShipping.mockResolvedValue(25)
  discounts.getShopDiscount.mockReset()
  discounts.getShopDiscount.mockResolvedValue(discountDoc)
  discounts.evaluateShopDiscount.mockReset()
  discounts.evaluateShopDiscount.mockReturnValue({
    ok: true,
    rule: { kind: 'percent', value: 10, minSubtotalAgorot: 0 },
  })
})

describe('POST /api/shop/discount/preview destination shipping', () => {
  it('requires a valid explicit country code before resolving anything', async () => {
    for (const countryCode of [undefined, '', 'us', 'ZZ', 42]) {
      const response = await POST(request({ ...validBody, countryCode }))
      expect(response.status, String(countryCode)).toBe(400)
      expect(await response.json()).toEqual({ ok: false, error: 'invalid' })
    }
    expect(shipping.resolveShopDestinationShipping).not.toHaveBeenCalled()
    expect(discounts.getShopDiscount).not.toHaveBeenCalled()
  })

  it('refuses a destination with no active shipping rate', async () => {
    shipping.resolveShopDestinationShipping.mockResolvedValue(null)

    const response = await POST(request(validBody))

    expect(response.status).toBe(422)
    expect(await response.json()).toEqual({ ok: false, error: 'shipping_unavailable' })
    expect(shipping.resolveShopDestinationShipping).toHaveBeenCalledWith('US')
    expect(discounts.getShopDiscount).not.toHaveBeenCalled()
  })

  it('returns 503 when the shipping lookup fails', async () => {
    shipping.resolveShopDestinationShipping.mockRejectedValue(new Error('mongo down'))

    const response = await POST(request(validBody))

    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ ok: false, error: 'unavailable' })
    expect(discounts.getShopDiscount).not.toHaveBeenCalled()
  })

  it('applies the discount against the resolved destination shipping', async () => {
    shipping.resolveShopDestinationShipping.mockResolvedValue(12.5)

    const response = await POST(request(validBody))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      ok: true,
      code: 'STONKS10',
      kind: 'percent',
      subtotal: 129,
      discount: 12.9,
      shipping: 12.5,
      total: 128.6,
    })
    expect(shipping.resolveShopDestinationShipping).toHaveBeenCalledWith('US')
    expect(discounts.getShopDiscount).toHaveBeenCalledWith('STONKS10')
  })

  it('lets a free shipping code waive the resolved destination rate', async () => {
    shipping.resolveShopDestinationShipping.mockResolvedValue(39.9)
    discounts.getShopDiscount.mockResolvedValue({
      ...discountDoc,
      code: 'FREESHIP',
      kind: 'free_shipping',
      value: 0,
    })
    discounts.evaluateShopDiscount.mockReturnValue({
      ok: true,
      rule: { kind: 'free_shipping', value: 0, minSubtotalAgorot: 0 },
    })

    const response = await POST(
      request({ ...validBody, discountCode: 'FREESHIP', countryCode: 'CA' }),
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      ok: true,
      code: 'FREESHIP',
      kind: 'free_shipping',
      subtotal: 129,
      discount: 0,
      shipping: 0,
      total: 129,
    })
    expect(shipping.resolveShopDestinationShipping).toHaveBeenCalledWith('CA')
  })

  it('keeps the discount failure reasons after shipping resolves', async () => {
    discounts.getShopDiscount.mockResolvedValue(null)

    const response = await POST(request(validBody))

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({
      ok: false,
      error: 'invalid_discount',
      reason: 'not_found',
    })
    expect(shipping.resolveShopDestinationShipping).toHaveBeenCalledWith('US')
  })
})
