import { afterEach, describe, expect, it, vi } from 'vitest'
import { requestShopCheckout } from '@/features/shop/checkout'

const items = [{ productId: 'stonks-only-go-up', size: 'M' as const, quantity: 1 }]

function respond(status: number, body: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      status,
      ok: status >= 200 && status < 300,
      json: async () => body,
    })),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('requestShopCheckout', () => {
  it('returns the approval URL on success', async () => {
    respond(201, { ok: true, approvalUrl: 'https://paypal.example/approve' })
    expect(await requestShopCheckout(items, 'he')).toEqual({
      ok: true,
      approvalUrl: 'https://paypal.example/approve',
    })
  })

  it('keeps only real sizes from a sold-out response', async () => {
    respond(409, { ok: false, error: 'sold_out', sizes: ['M', 'XXXL', 'XL'] })
    expect(await requestShopCheckout(items, 'he')).toEqual({
      ok: false,
      error: 'sold_out',
      sizes: ['M', 'XL'],
    })
  })

  it('falls back to a plain sold-out message when no size is named', async () => {
    respond(409, { ok: false, error: 'sold_out' })
    expect(await requestShopCheckout(items, 'he')).toEqual({
      ok: false,
      error: 'sold_out',
      sizes: [],
    })
    respond(409, 'not json')
    expect(await requestShopCheckout(items, 'he')).toEqual({
      ok: false,
      error: 'sold_out',
      sizes: [],
    })
  })

  it('maps the other statuses and a network failure', async () => {
    respond(429, {})
    expect(await requestShopCheckout(items, 'he')).toEqual({ ok: false, error: 'rate_limited' })
    respond(503, {})
    expect(await requestShopCheckout(items, 'he')).toEqual({ ok: false, error: 'unavailable' })
    respond(400, {})
    expect(await requestShopCheckout(items, 'he')).toEqual({ ok: false, error: 'invalid' })
    respond(200, { ok: true })
    expect(await requestShopCheckout(items, 'he')).toEqual({ ok: false, error: 'failed' })

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline')
      }),
    )
    expect(await requestShopCheckout(items, 'he')).toEqual({ ok: false, error: 'failed' })
  })
})
