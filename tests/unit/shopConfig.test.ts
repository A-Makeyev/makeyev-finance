import { describe, expect, it } from 'vitest'
import { getPayPalConfig } from '@/server/shop/config'

const SANDBOX = 'https://api-m.sandbox.paypal.com'
const LIVE = 'https://api-m.paypal.com'

describe('getPayPalConfig', () => {
  it('requires both halves of the credential pair', () => {
    expect(getPayPalConfig({})).toBeNull()
    expect(getPayPalConfig({ PAYPAL_CLIENT_ID: 'id' })).toBeNull()
    expect(getPayPalConfig({ PAYPAL_CLIENT_SECRET: 'secret' })).toBeNull()
  })

  it('defaults to sandbox when no mode is set', () => {
    const config = getPayPalConfig({
      PAYPAL_CLIENT_ID: 'id',
      PAYPAL_CLIENT_SECRET: 'secret',
    })
    expect(config?.baseUrl).toBe(SANDBOX)
    expect(config?.webhookId).toBeNull()
  })

  it('accepts the paypal demo names', () => {
    const config = getPayPalConfig({
      PAYPAL_CLIENT_ID: 'id',
      PAYPAL_SECRET_KEY: 'demo-secret',
      PAYPAL_MODE: 'live',
      PAYPAL_WEBHOOK_ID: ' wh_123 ',
    })
    expect(config).toEqual({
      clientId: 'id',
      clientSecret: 'demo-secret',
      baseUrl: LIVE,
      webhookId: 'wh_123',
    })
  })

  it('prefers the canonical names when both spellings exist', () => {
    const config = getPayPalConfig({
      PAYPAL_CLIENT_ID: 'id',
      PAYPAL_CLIENT_SECRET: 'canonical-secret',
      PAYPAL_SECRET_KEY: 'demo-secret',
      PAYPAL_ENV: 'sandbox',
      PAYPAL_MODE: 'live',
    })
    expect(config?.clientSecret).toBe('canonical-secret')
    expect(config?.baseUrl).toBe(SANDBOX)
  })

  it('treats an unknown mode as sandbox rather than live', () => {
    const config = getPayPalConfig({
      PAYPAL_CLIENT_ID: 'id',
      PAYPAL_CLIENT_SECRET: 'secret',
      PAYPAL_ENV: 'production-ish',
    })
    expect(config?.baseUrl).toBe(SANDBOX)
  })
})
