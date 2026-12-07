import { beforeEach, describe, expect, it, vi } from 'vitest'

const analytics = vi.hoisted(() => ({
  recordShopAnalyticsEvent: vi.fn(),
  isShopAnalyticsEvent: (value: unknown) =>
    value === 'product_view' || value === 'add_to_bag' || value === 'checkout_start',
}))
const ratelimit = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const products = vi.hoisted(() => ({
  getStorefrontDesign: vi.fn<(slug: string) => Promise<{ slug: string } | null>>(),
}))

vi.mock('@/server/shop/analytics', () => analytics)
vi.mock('@/server/ratelimit', () => ratelimit)
vi.mock('@/server/shop/products', () => products)

import { POST } from '@/app/api/shop/analytics/route'

function request(body: unknown, ip = '203.0.113.1') {
  return new Request('http://localhost/api/shop/analytics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

beforeEach(() => {
  analytics.recordShopAnalyticsEvent.mockReset()
  analytics.recordShopAnalyticsEvent.mockResolvedValue(undefined)
  ratelimit.consumeRateLimit.mockReset()
  ratelimit.consumeRateLimit.mockResolvedValue(true)
  products.getStorefrontDesign.mockReset()
  products.getStorefrontDesign.mockImplementation(async (slug) =>
    slug === 'not-a-design' ? null : { slug },
  )
})

describe('shop analytics route', () => {
  it('records an allowlisted event for a real design', async () => {
    const response = await POST(request({ event: 'product_view', productId: 'stonks-only-go-up' }))
    expect(response.status).toBe(204)
    expect(analytics.recordShopAnalyticsEvent).toHaveBeenCalledWith(
      'product_view',
      'stonks-only-go-up',
    )
  })

  it('records checkout_start without a design', async () => {
    const response = await POST(request({ event: 'checkout_start', productId: 'anything' }))
    expect(response.status).toBe(204)
    expect(analytics.recordShopAnalyticsEvent).toHaveBeenCalledWith('checkout_start', null)
  })

  it('rejects malformed bodies, unknown events and unknown designs', async () => {
    expect((await POST(request('{'))).status).toBe(400)
    expect((await POST(request({ event: 'purchase' }))).status).toBe(400)
    expect((await POST(request({ event: 'product_view' }))).status).toBe(400)
    expect(
      (await POST(request({ event: 'add_to_bag', productId: 'not-a-design' }))).status,
    ).toBe(400)
    expect(analytics.recordShopAnalyticsEvent).not.toHaveBeenCalled()
  })

  it('returns 429 without recording when the per-IP limit is reached', async () => {
    ratelimit.consumeRateLimit.mockResolvedValue(false)
    const response = await POST(request({ event: 'checkout_start' }))
    expect(response.status).toBe(429)
    expect(analytics.recordShopAnalyticsEvent).not.toHaveBeenCalled()
  })

  it('checks the rate limit before the catalogue lookup', async () => {
    ratelimit.consumeRateLimit.mockResolvedValue(false)
    const response = await POST(
      request({ event: 'product_view', productId: 'stonks-only-go-up' }),
    )
    expect(response.status).toBe(429)
    expect(products.getStorefrontDesign).not.toHaveBeenCalled()
  })

  it('still returns 204 when the counter write fails', async () => {
    analytics.recordShopAnalyticsEvent.mockRejectedValue(new Error('mongo down'))
    const response = await POST(request({ event: 'checkout_start' }))
    expect(response.status).toBe(204)
  })
})
