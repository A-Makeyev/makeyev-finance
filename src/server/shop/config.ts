/**
 * Server-only shop configuration.
 *
 * Both halves are optional by design: with no PayPal credentials or no product
 * price the shop still renders, but checkout stays disabled and no order can
 * be created. Nothing here has a financial default: a missing price is never
 * replaced with a guess, and shipping must be set explicitly (0 = free).
 */

export interface ShopPricing {
  /** One shirt, in ILS. */
  unitPrice: number
  /** Flat shipping per order, in ILS. 0 means free shipping. */
  shipping: number
}

export interface PayPalConfig {
  clientId: string
  clientSecret: string
  /** PayPal REST base URL for this environment. */
  baseUrl: string
  /** Required only for webhook verification. */
  webhookId: string | null
}

const SANDBOX_BASE_URL = 'https://api-m.sandbox.paypal.com'
const LIVE_BASE_URL = 'https://api-m.paypal.com'

/** Money is accepted at agora precision and capped at a sane catalogue value. */
function parseMoney(raw: string | undefined, allowZero: boolean): number | null {
  if (raw === undefined || raw.trim() === '') return null
  const value = Number(raw)
  if (!Number.isFinite(value)) return null
  if (allowZero ? value < 0 : value <= 0) return null
  if (value > 1_000_000) return null
  return Math.round(value * 100) / 100
}

/** Pure so tests can supply their own environment object. */
export function parseShopPricing(env: Record<string, string | undefined>): ShopPricing | null {
  const unitPrice = parseMoney(env.SHOP_PRODUCT_PRICE_ILS, false)
  const shipping = parseMoney(env.SHOP_SHIPPING_ILS, true)
  if (unitPrice === null || shipping === null) return null
  return { unitPrice, shipping }
}

export function getShopPricing(
  env: Record<string, string | undefined> = process.env,
): ShopPricing | null {
  return parseShopPricing(env)
}

/**
 * PayPal credentials. `PAYPAL_ENV` defaults to sandbox so a half-configured
 * deployment can never take live money by accident; switching to live is an
 * explicit value.
 */
export function getPayPalConfig(
  env: Record<string, string | undefined> = process.env,
): PayPalConfig | null {
  const clientId = env.PAYPAL_CLIENT_ID?.trim()
  const clientSecret = env.PAYPAL_CLIENT_SECRET?.trim()
  if (!clientId || !clientSecret) return null
  const mode = env.PAYPAL_ENV?.trim().toLowerCase()
  const baseUrl = mode === 'live' ? LIVE_BASE_URL : SANDBOX_BASE_URL
  return {
    clientId,
    clientSecret,
    baseUrl,
    webhookId: env.PAYPAL_WEBHOOK_ID?.trim() || null,
  }
}

/** PayPal expects a decimal string with exactly two places for ILS. */
export function formatPayPalAmount(value: number): string {
  return value.toFixed(2)
}
