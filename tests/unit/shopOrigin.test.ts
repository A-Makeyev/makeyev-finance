import { afterEach, describe, expect, it, vi } from 'vitest'
import { requestOrigin, shopOriginReady } from '@/server/shop/origin'
import { POST } from '@/app/api/shop/orders/route'

function request(headers: Record<string, string> = {}) {
  return new Request('http://internal:3000/api/shop/orders', { headers })
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('shop public origin', () => {
  it('fails closed in production when the variable is missing', () => {
    expect(shopOriginReady({ NODE_ENV: 'production' })).toBe(false)
    expect(shopOriginReady({ NODE_ENV: 'production', SHOP_PUBLIC_ORIGIN: '   ' })).toBe(false)
  })

  it('accepts production once the variable is set', () => {
    expect(
      shopOriginReady({
        NODE_ENV: 'production',
        SHOP_PUBLIC_ORIGIN: 'https://shop.example.com/',
      }),
    ).toBe(true)
    expect(requestOrigin(request(), {
      NODE_ENV: 'production',
      SHOP_PUBLIC_ORIGIN: 'https://shop.example.com/',
    })).toBe('https://shop.example.com')
  })

  it('keeps the proxy-header fallback outside production', () => {
    expect(shopOriginReady({ NODE_ENV: 'development' })).toBe(true)
    expect(
      requestOrigin(
        request({
          'x-forwarded-host': 'shop.example.com',
          'x-forwarded-proto': 'https',
        }),
        { NODE_ENV: 'development' },
      ),
    ).toBe('https://shop.example.com')
  })

  it('answers 503 on POST /api/shop/orders in production without an origin', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('SHOP_PUBLIC_ORIGIN', '')

    const response = await POST(
      new Request('http://localhost/api/shop/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: [] }),
      }),
    )

    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({ ok: false, error: 'unavailable' })
  })
})
