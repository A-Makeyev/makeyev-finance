import { afterEach, describe, expect, it, vi } from 'vitest'
import { requestShopCheckout } from '@/features/shop/checkout'

const items = [{ productId: 'stonks-only-go-up', size: 'M' as const, quantity: 1 }]

const checkout = {
  email: 'buyer@example.com',
  address: {
    fullName: 'Dana Levi',
    phone: '050-123-4567',
    street: 'Herzl 1',
    apartment: '',
    city: 'Tel Aviv',
    postalCode: '6100000',
    countryCode: 'IL' as const,
  },
}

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
    expect(await requestShopCheckout(items, 'he', checkout)).toEqual({
      ok: true,
      approvalUrl: 'https://paypal.example/approve',
    })
  })

  it('keeps only real sizes from a sold-out response', async () => {
    respond(409, { ok: false, error: 'sold_out', sizes: ['M', 'XXXL', 'XL'] })
    expect(await requestShopCheckout(items, 'he', checkout)).toEqual({
      ok: false,
      error: 'sold_out',
      sizes: ['M', 'XL'],
    })
  })

  it('falls back to a plain sold-out message when no size is named', async () => {
    respond(409, { ok: false, error: 'sold_out' })
    expect(await requestShopCheckout(items, 'he', checkout)).toEqual({
      ok: false,
      error: 'sold_out',
      sizes: [],
    })
    respond(409, 'not json')
    expect(await requestShopCheckout(items, 'he', checkout)).toEqual({
      ok: false,
      error: 'sold_out',
      sizes: [],
    })
  })

  it('maps the other statuses and a network failure', async () => {
    respond(429, {})
    expect(await requestShopCheckout(items, 'he', checkout)).toEqual({ ok: false, error: 'rate_limited' })
    respond(503, {})
    expect(await requestShopCheckout(items, 'he', checkout)).toEqual({ ok: false, error: 'unavailable' })
    respond(400, {})
    expect(await requestShopCheckout(items, 'he', checkout)).toEqual({ ok: false, error: 'invalid' })
    respond(422, {})
    expect(await requestShopCheckout(items, 'he', checkout)).toEqual({
      ok: false,
      error: 'invalid_address',
    })
    respond(422, { ok: false, error: 'shipping_unavailable' })
    expect(await requestShopCheckout(items, 'he', checkout)).toEqual({
      ok: false,
      error: 'shipping_unavailable',
    })
    respond(200, { ok: true })
    expect(await requestShopCheckout(items, 'he', checkout)).toEqual({ ok: false, error: 'failed' })

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline')
      }),
    )
    expect(await requestShopCheckout(items, 'he', checkout)).toEqual({ ok: false, error: 'failed' })
  })
})
