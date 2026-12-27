import { describe, expect, it, vi } from 'vitest'
import {
  PayPalError,
  capturePayPalOrder,
  createPayPalOrder,
  refundPayPalCapture,
  verifyPayPalWebhook,
} from '@/server/shop/paypal'
import type { PayPalConfig } from '@/server/shop/config'

const config: PayPalConfig = {
  clientId: 'client-id',
  clientSecret: 'client-secret',
  baseUrl: 'https://api-m.sandbox.paypal.com',
  webhookId: 'WH-TEST',
}

const shipping = {
  fullName: 'Dana Levi',
  street: 'Herzl 1',
  apartment: 'Apt 2',
  city: 'Tel Aviv',
  postalCode: '6100000',
  countryCode: 'IL',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function tokenThen(result: () => Response) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.endsWith('/v1/oauth2/token')) {
      return jsonResponse({ access_token: 'token-1', expires_in: 3600 })
    }
    return result()
  })
}

const capturedOrder = {
  id: 'ORDER-1',
  status: 'COMPLETED',
  purchase_units: [
    {
      shipping: {
        name: { full_name: 'Dana Levi' },
        address: {
          address_line_1: 'Herzl 1',
          address_line_2: 'Apt 2',
          admin_area_2: 'Tel Aviv',
          postal_code: '6100000',
          country_code: 'IL',
        },
      },
      payments: {
        captures: [
          {
            id: 'CAPTURE-1',
            status: 'COMPLETED',
            amount: { currency_code: 'ILS', value: '104.00' },
          },
        ],
      },
    },
  ],
  payer: { email_address: 'buyer@example.com' },
}

describe('createPayPalOrder', () => {
  it('creates a CAPTURE order for the server amount and returns the approval link', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init })
      if (String(input).endsWith('/v1/oauth2/token')) {
        return jsonResponse({ access_token: 'token-1', expires_in: 3600 })
      }
      return jsonResponse({
        id: 'ORDER-1',
        status: 'CREATED',
        links: [{ rel: 'payer-action', href: 'https://paypal.example/approve' }],
      })
    })

    // A distinct client id keeps this test off any cached token from another.
    const result = await createPayPalOrder({
      config: { ...config, clientId: 'create-order-client' },
      referenceId: 'ref-1',
      amount: 104,
      description: 'Stonks Only Go Up T-shirt',
      shipping,
      returnUrl: 'https://shop.example/api/shop/paypal/return?locale=he',
      cancelUrl: 'https://shop.example/shop/products/stonks-only-go-up?canceled=1',
      fetchImpl,
    })

    expect(result).toEqual({ id: 'ORDER-1', approvalUrl: 'https://paypal.example/approve' })

    const tokenCall = calls[0]
    expect(tokenCall.url).toBe('https://api-m.sandbox.paypal.com/v1/oauth2/token')
    expect(tokenCall.init?.body).toBe('grant_type=client_credentials')
    expect(String((tokenCall.init?.headers as Record<string, string>).Authorization)).toMatch(
      /^Basic /,
    )

    const orderCall = calls[1]
    expect(orderCall.url).toBe('https://api-m.sandbox.paypal.com/v2/checkout/orders')
    const body = JSON.parse(String(orderCall.init?.body))
    expect(body.intent).toBe('CAPTURE')
    expect(body.purchase_units[0]).toMatchObject({
      reference_id: 'ref-1',
      description: 'Stonks Only Go Up T-shirt',
      shipping: {
        name: { full_name: 'Dana Levi' },
        address: {
          address_line_1: 'Herzl 1',
          address_line_2: 'Apt 2',
          admin_area_2: 'Tel Aviv',
          postal_code: '6100000',
          country_code: 'IL',
        },
      },
      amount: { currency_code: 'ILS', value: '104.00' },
    })
    expect(body.payment_source.paypal.experience_context).toMatchObject({
      return_url: 'https://shop.example/api/shop/paypal/return?locale=he',
      cancel_url: 'https://shop.example/shop/products/stonks-only-go-up?canceled=1',
      user_action: 'PAY_NOW',
      shipping_preference: 'SET_PROVIDED_ADDRESS',
    })
  })

  it('sends a breakdown whose parts add up to the charged amount', async () => {
    const calls: Array<{ init?: RequestInit }> = []
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/v1/oauth2/token')) {
        return jsonResponse({ access_token: 'token-1', expires_in: 3600 })
      }
      calls.push({ init })
      return jsonResponse({
        id: 'ORDER-BREAKDOWN',
        links: [{ rel: 'approve', href: 'https://paypal.example/approve' }],
      })
    })

    await createPayPalOrder({
      config: { ...config, clientId: 'breakdown-client' },
      referenceId: 'ref-breakdown',
      amount: 134.65,
      description: 'Two shirts',
      shipping,
      returnUrl: 'https://shop.example/return',
      cancelUrl: 'https://shop.example/cancel',
      breakdown: { itemTotal: 129, shipping: 25, discount: 19.35 },
      fetchImpl,
    })

    const amount = JSON.parse(String(calls[0].init?.body)).purchase_units[0].amount
    expect(amount.value).toBe('134.65')
    expect(amount.breakdown).toEqual({
      item_total: { currency_code: 'ILS', value: '129.00' },
      shipping: { currency_code: 'ILS', value: '25.00' },
      discount: { currency_code: 'ILS', value: '19.35' },
    })
  })

  it('accepts the classic approve link and refuses a response without one', async () => {
    const approve = tokenThen(() =>
      jsonResponse({
        id: 'ORDER-2',
        links: [{ rel: 'approve', href: 'https://paypal.example/classic' }],
      }),
    )
    expect(
      (
        await createPayPalOrder({
          config: { ...config, clientId: 'classic-client' },
          referenceId: 'ref-2',
          amount: 10,
          description: 'Shirt',
          shipping,
          returnUrl: 'https://shop.example/return',
          cancelUrl: 'https://shop.example/cancel',
          fetchImpl: approve,
        })
      ).approvalUrl,
    ).toBe('https://paypal.example/classic')

    const noLink = tokenThen(() => jsonResponse({ id: 'ORDER-3', links: [] }))
    await expect(
      createPayPalOrder({
        config: { ...config, clientId: 'no-link-client' },
        referenceId: 'ref-3',
        amount: 10,
        description: 'Shirt',
        shipping,
        returnUrl: 'https://shop.example/return',
        cancelUrl: 'https://shop.example/cancel',
        fetchImpl: noLink,
      }),
    ).rejects.toBeInstanceOf(PayPalError)
  })
})

describe('capturePayPalOrder', () => {
  it('returns the capture id, amount, buyer email and shipping address', async () => {
    const fetchImpl = tokenThen(() => jsonResponse(capturedOrder))
    const result = await capturePayPalOrder({
      config: { ...config, clientId: 'capture-client' },
      orderId: 'ORDER-1',
      fetchImpl,
    })

    expect(result).toMatchObject({
      orderId: 'ORDER-1',
      status: 'COMPLETED',
      captureId: 'CAPTURE-1',
      amount: 104,
      currency: 'ILS',
      payerEmail: 'buyer@example.com',
      shippingAddress: {
        name: 'Dana Levi',
        line1: 'Herzl 1',
        line2: 'Apt 2',
        city: 'Tel Aviv',
        postalCode: '6100000',
        countryCode: 'IL',
      },
    })
  })

  it('reconciles an already-captured order instead of failing the retry', async () => {
    const paths: string[] = []
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      paths.push(url)
      if (url.endsWith('/v1/oauth2/token')) {
        return jsonResponse({ access_token: 'token', expires_in: 3600 })
      }
      if (url.endsWith('/capture')) {
        return jsonResponse({ name: 'ORDER_ALREADY_CAPTURED' }, 422)
      }
      return jsonResponse(capturedOrder)
    })

    const result = await capturePayPalOrder({
      config: { ...config, clientId: 'retry-client' },
      orderId: 'ORDER-1',
      fetchImpl,
    })

    expect(result.status).toBe('COMPLETED')
    expect(paths.some((path) => path.endsWith('/v2/checkout/orders/ORDER-1'))).toBe(true)
  })
})

describe('refundPayPalCapture', () => {
  it('refunds an explicit amount with the supplied idempotency key', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/v1/oauth2/token')) {
        return jsonResponse({ access_token: 'token', expires_in: 3600 })
      }
      calls.push({ url: String(input), init })
      return jsonResponse({
        id: 'REFUND-1',
        status: 'COMPLETED',
        amount: { currency_code: 'ILS', value: '50.50' },
      })
    })

    const result = await refundPayPalCapture({
      config: { ...config, clientId: 'refund-client' },
      captureId: 'CAPTURE-1',
      amount: 50.5,
      requestId: 'refund-CAPTURE-1-attempt-12345678',
      fetchImpl,
    })
    const refundCall = calls[0]

    expect(result).toEqual({
      id: 'REFUND-1',
      status: 'COMPLETED',
      amount: 50.5,
      currency: 'ILS',
    })
    expect(refundCall?.url).toBe(
      'https://api-m.sandbox.paypal.com/v2/payments/captures/CAPTURE-1/refund',
    )
    expect(JSON.parse(String(refundCall?.init?.body))).toEqual({
      amount: { value: '50.50', currency_code: 'ILS' },
    })
    expect(
      (refundCall?.init?.headers as Record<string, string>)['PayPal-Request-Id'],
    ).toBe('refund-CAPTURE-1-attempt-12345678')
  })

  it('refuses an invalid amount or missing idempotency key before calling PayPal', async () => {
    const fetchImpl = vi.fn()
    for (const invalid of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      await expect(
        refundPayPalCapture({
          config,
          captureId: 'CAPTURE-1',
          amount: invalid,
          requestId: 'refund-CAPTURE-1-attempt-12345678',
          fetchImpl,
        }),
      ).rejects.toThrow('invalid_paypal_refund_amount')
    }
    await expect(
      refundPayPalCapture({
        config,
        captureId: 'CAPTURE-1',
        amount: 1,
        requestId: '',
        fetchImpl,
      }),
    ).rejects.toThrow('missing_paypal_refund_request_id')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('throws a PayPalError when PayPal refuses the refund', async () => {
    const fetchImpl = tokenThen(() => jsonResponse({ name: 'CAPTURE_FULLY_REFUNDED' }, 422))
    await expect(
      refundPayPalCapture({
        config: { ...config, clientId: 'refund-refused-client' },
        captureId: 'CAPTURE-2',
        amount: 10,
        requestId: 'refund-CAPTURE-2-attempt-12345678',
        fetchImpl,
      }),
    ).rejects.toBeInstanceOf(PayPalError)
  })
})

describe('verifyPayPalWebhook', () => {
  it('posts the transmission headers and accepts only SUCCESS', async () => {
    let sent: Record<string, unknown> | null = null
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/v1/oauth2/token')) {
        return jsonResponse({ access_token: 'token', expires_in: 3600 })
      }
      sent = JSON.parse(String(init?.body))
      return jsonResponse({ verification_status: 'SUCCESS' })
    })
    const headers = new Headers({
      'paypal-transmission-id': 'tid',
      'paypal-transmission-time': '2026-11-28T10:00:00Z',
      'paypal-cert-url': 'https://paypal.example/cert',
      'paypal-auth-algo': 'SHA256withRSA',
      'paypal-transmission-sig': 'sig',
    })

    await expect(
      verifyPayPalWebhook({
        config: { ...config, clientId: 'webhook-client' },
        headers,
        event: { id: 'WH-EVENT' },
        fetchImpl,
      }),
    ).resolves.toBe(true)
    expect(sent).toMatchObject({
      transmission_id: 'tid',
      webhook_id: 'WH-TEST',
      webhook_event: { id: 'WH-EVENT' },
    })
  })

  it('refuses to verify without a webhook id or a required header', async () => {
    const fetchImpl = vi.fn()
    await expect(
      verifyPayPalWebhook({
        config: { ...config, webhookId: null },
        headers: new Headers(),
        event: {},
        fetchImpl,
      }),
    ).resolves.toBe(false)
    await expect(
      verifyPayPalWebhook({
        config,
        headers: new Headers(),
        event: {},
        fetchImpl,
      }),
    ).resolves.toBe(false)
  })
})
