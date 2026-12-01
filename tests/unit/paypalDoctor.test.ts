import { describe, expect, it } from 'vitest'
import {
  LIVE_BASE_URL,
  SANDBOX_BASE_URL,
  paypalBaseUrl,
  paypalCredentials,
  webhookVerdict,
} from '../../scripts/paypal-doctor.mjs'

describe('paypal doctor', () => {
  it('stays on sandbox unless the mode is exactly live', () => {
    expect(paypalBaseUrl('live')).toBe(LIVE_BASE_URL)
    expect(paypalBaseUrl(' LIVE ')).toBe(LIVE_BASE_URL)
    expect(paypalBaseUrl('sandbox')).toBe(SANDBOX_BASE_URL)
    expect(paypalBaseUrl('production')).toBe(SANDBOX_BASE_URL)
    expect(paypalBaseUrl(undefined)).toBe(SANDBOX_BASE_URL)
  })

  it('reads the canonical credential names first and accepts the demo aliases', () => {
    expect(
      paypalCredentials({
        PAYPAL_CLIENT_ID: 'id',
        PAYPAL_CLIENT_SECRET: 'canonical',
        PAYPAL_SECRET_KEY: 'demo',
        PAYPAL_ENV: 'sandbox',
        PAYPAL_MODE: 'live',
        PAYPAL_WEBHOOK_ID: ' WH-1 ',
      }),
    ).toEqual({
      clientId: 'id',
      clientSecret: 'canonical',
      mode: 'sandbox',
      webhookId: 'WH-1',
    })

    expect(
      paypalCredentials({
        PAYPAL_CLIENT_ID: 'id',
        PAYPAL_SECRET_KEY: 'demo',
        PAYPAL_MODE: 'live',
      }),
    ).toMatchObject({ clientSecret: 'demo', mode: 'live' })
  })

  it('reports a missing, stale or healthy webhook id', () => {
    expect(
      webhookVerdict({ configuredId: '', registeredIds: null, origin: 'https://shop.example' }),
    ).toMatchObject({ level: 'warn' })
    expect(
      webhookVerdict({ configuredId: '', registeredIds: null, origin: 'https://shop.example' })
        .text,
    ).toContain('https://shop.example/api/shop/paypal/webhook')

    expect(
      webhookVerdict({ configuredId: 'WH-1', registeredIds: null, origin: null }),
    ).toMatchObject({ level: 'warn' })
    expect(
      webhookVerdict({ configuredId: 'WH-1', registeredIds: ['WH-2'], origin: null }),
    ).toMatchObject({ level: 'error' })
    expect(
      webhookVerdict({ configuredId: 'WH-1', registeredIds: ['WH-1'], origin: null }),
    ).toMatchObject({ level: 'ok' })
  })
})
