import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ObjectId } from 'mongodb'

const origin = vi.hoisted(() => ({
  shopOriginReady: vi.fn(),
  requestOrigin: vi.fn(),
}))
const ratelimit = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const products = vi.hoisted(() => ({ getStorefrontDesigns: vi.fn() }))
const config = vi.hoisted(() => ({
  getShopPricing: vi.fn(),
  getPayPalConfig: vi.fn(),
}))
const shipping = vi.hoisted(() => ({ resolveShopDestinationShipping: vi.fn() }))
const paypal = vi.hoisted(() => ({ createPayPalOrder: vi.fn() }))
const stock = vi.hoisted(() => ({
  STOCK_HOLD_MS: 60 * 60 * 1000,
  getStockSnapshot: vi.fn(),
  reserveQuantities: vi.fn(),
  releaseQuantities: vi.fn(),
}))
const repo = vi.hoisted(() => ({ insertShopOrder: vi.fn() }))
const discounts = vi.hoisted(() => ({
  getShopDiscount: vi.fn(),
  evaluateShopDiscount: vi.fn(),
  reserveShopDiscount: vi.fn(),
  releaseShopDiscount: vi.fn(),
}))

vi.mock('@/server/shop/origin', () => origin)
vi.mock('@/server/ratelimit', () => ratelimit)
vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/shop/products', () => products)
vi.mock('@/server/shop/config', () => config)
vi.mock('@/server/shop/shipping', () => shipping)
vi.mock('@/server/shop/paypal', () => paypal)
vi.mock('@/server/shop/stock', () => stock)
vi.mock('@/server/shop/repo', () => repo)
vi.mock('@/server/shop/discounts', () => discounts)

import { POST } from '@/app/api/shop/orders/route'

function request(body: unknown) {
  return new Request('http://localhost/api/shop/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.1' },
    body: JSON.stringify(body),
  })
}

const validBody = {
  items: [{ productId: 'bought-the-dip', size: 'M', quantity: 1 }],
  checkout: {
    email: 'buyer@example.com',
    address: {
      fullName: 'Dana Levi',
      phone: '050-123-4567',
      street: 'Herzl 1',
      apartment: '',
      city: 'Tel Aviv',
      postalCode: '10001',
      countryCode: 'US',
    },
  },
  locale: 'en',
}

const discountId = new ObjectId('507f1f77bcf86cd799439011')
const freeShippingDoc = {
  _id: discountId,
  code: 'FREESHIP',
  kind: 'free_shipping',
  value: 0,
  minSubtotalAgorot: 0,
  active: true,
  startsAt: null,
  endsAt: null,
  maxRedemptions: null,
  perUserLimit: null,
  redeemedCount: 0,
  createdAt: new Date(),
  createdBy: null,
}

beforeEach(() => {
  origin.shopOriginReady.mockReset()
  origin.shopOriginReady.mockReturnValue(true)
  origin.requestOrigin.mockReset()
  origin.requestOrigin.mockReturnValue('http://localhost:3000')
  ratelimit.consumeRateLimit.mockReset()
  ratelimit.consumeRateLimit.mockResolvedValue(true)
  session.getServerSession.mockReset()
  session.getServerSession.mockResolvedValue(null)
  products.getStorefrontDesigns.mockReset()
  products.getStorefrontDesigns.mockResolvedValue([
    { slug: 'bought-the-dip', name: 'Bought the Dip', unitPrice: 129, compareAtPrice: null },
  ])
  config.getShopPricing.mockReset()
  config.getShopPricing.mockReturnValue({ unitPrice: 129, shipping: 19 })
  config.getPayPalConfig.mockReset()
  config.getPayPalConfig.mockReturnValue({
    clientId: 'client-id',
    clientSecret: 'client-secret',
    baseUrl: 'https://api-m.sandbox.paypal.com',
    webhookId: null,
  })
  shipping.resolveShopDestinationShipping.mockReset()
  shipping.resolveShopDestinationShipping.mockResolvedValue(12.5)
  paypal.createPayPalOrder.mockReset()
  paypal.createPayPalOrder.mockResolvedValue({
    id: 'PAYPAL-ORDER-1',
    approvalUrl: 'https://paypal.test/approve/PAYPAL-ORDER-1',
  })
  stock.getStockSnapshot.mockReset()
  stock.getStockSnapshot.mockResolvedValue({ S: 10, M: 10, L: 10, XL: 10, XXL: 10 })
  stock.reserveQuantities.mockReset()
  stock.reserveQuantities.mockResolvedValue(true)
  stock.releaseQuantities.mockReset()
  stock.releaseQuantities.mockResolvedValue(undefined)
  repo.insertShopOrder.mockReset()
  repo.insertShopOrder.mockResolvedValue(undefined)
  discounts.getShopDiscount.mockReset()
  discounts.getShopDiscount.mockResolvedValue(null)
  discounts.evaluateShopDiscount.mockReset()
  discounts.reserveShopDiscount.mockReset()
  discounts.reserveShopDiscount.mockResolvedValue('reserved')
  discounts.releaseShopDiscount.mockReset()
  discounts.releaseShopDiscount.mockResolvedValue(true)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('POST /api/shop/orders destination shipping', () => {
  it('refuses an address with an invalid country before resolving shipping', async () => {
    const body = {
      ...validBody,
      checkout: {
        ...validBody.checkout,
        address: { ...validBody.checkout.address, countryCode: 'ZZ' },
      },
    }

    const response = await POST(request(body))

    expect(response.status).toBe(422)
    expect(await response.json()).toEqual({ ok: false, error: 'invalid_address' })
    expect(shipping.resolveShopDestinationShipping).not.toHaveBeenCalled()
    expect(products.getStorefrontDesigns).not.toHaveBeenCalled()
  })

  it('refuses checkout when the destination has no active shipping rate', async () => {
    shipping.resolveShopDestinationShipping.mockResolvedValue(null)

    const response = await POST(request(validBody))

    expect(response.status).toBe(422)
    expect(await response.json()).toEqual({ ok: false, error: 'shipping_unavailable' })
    expect(shipping.resolveShopDestinationShipping).toHaveBeenCalledWith('US')
    expect(paypal.createPayPalOrder).not.toHaveBeenCalled()
    expect(stock.reserveQuantities).not.toHaveBeenCalled()
    expect(repo.insertShopOrder).not.toHaveBeenCalled()
  })

  it('returns 503 when the destination shipping lookup fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    shipping.resolveShopDestinationShipping.mockRejectedValue(new Error('mongo down'))

    const response = await POST(request(validBody))

    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ ok: false, error: 'unavailable' })
    expect(paypal.createPayPalOrder).not.toHaveBeenCalled()
    expect(stock.reserveQuantities).not.toHaveBeenCalled()
    expect(repo.insertShopOrder).not.toHaveBeenCalled()
  })

  it('uses the resolved destination rate for totals, PayPal and the stored order', async () => {
    const response = await POST(request(validBody))

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({
      ok: true,
      approvalUrl: 'https://paypal.test/approve/PAYPAL-ORDER-1',
    })
    expect(shipping.resolveShopDestinationShipping).toHaveBeenCalledWith('US')
    expect(stock.reserveQuantities).toHaveBeenCalledWith({
      S: 0,
      M: 1,
      L: 0,
      XL: 0,
      XXL: 0,
    })
    expect(paypal.createPayPalOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 141.5,
        shipping: expect.objectContaining({
          countryCode: 'US',
          fullName: 'Dana Levi',
          street: 'Herzl 1',
          city: 'Tel Aviv',
          postalCode: '10001',
        }),
        breakdown: { itemTotal: 129, shipping: 12.5, discount: 0 },
      }),
    )
    expect(repo.insertShopOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        shipping: 12.5,
        total: 141.5,
        subtotal: 129,
        currency: 'ILS',
        status: 'created',
        buyerEmail: 'buyer@example.com',
        shippingAddress: expect.objectContaining({
          countryCode: 'US',
          postalCode: '10001',
          phone: '050-123-4567',
        }),
      }),
    )
  })

  it('applies a free shipping discount to the resolved destination rate', async () => {
    discounts.getShopDiscount.mockResolvedValue(freeShippingDoc)
    discounts.evaluateShopDiscount.mockReturnValue({
      ok: true,
      rule: { kind: 'free_shipping', value: 0, minSubtotalAgorot: 0 },
    })
    shipping.resolveShopDestinationShipping.mockResolvedValue(25)

    const response = await POST(
      request({ ...validBody, discountCode: 'FREESHIP' }),
    )

    expect(response.status).toBe(201)
    expect(discounts.getShopDiscount).toHaveBeenCalledWith('FREESHIP')
    expect(shipping.resolveShopDestinationShipping).toHaveBeenCalledWith('US')
    expect(discounts.evaluateShopDiscount).toHaveBeenCalledWith(
      freeShippingDoc,
      129,
      expect.any(Date),
      129,
    )
    expect(paypal.createPayPalOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 129,
        breakdown: { itemTotal: 129, shipping: 0, discount: 0 },
      }),
    )

    const stored = repo.insertShopOrder.mock.calls[0][0] as {
      referenceId: string
      shipping: number
      total: number
      discount: {
        code: string
        kind: string
        amount: number
        codeId: string
      }
    }
    expect(stored).toMatchObject({
      shipping: 0,
      total: 129,
      discount: {
        code: 'FREESHIP',
        kind: 'free_shipping',
        amount: 0,
        codeId: discountId.toHexString(),
      },
    })
    expect(discounts.reserveShopDiscount).toHaveBeenCalledWith(
      expect.objectContaining({
        doc: freeShippingDoc,
        orderId: stored.referenceId,
        userId: null,
        subtotal: 129,
        eligibleSubtotal: 129,
      }),
    )
  })
})
