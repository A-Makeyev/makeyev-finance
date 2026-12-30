import { isShopSize, type ShopSize } from './product'
import type { ShopCheckoutDetails } from './address'
import type { ShopOrderLine } from './order'

/**
 * Starts a PayPal checkout for a validated cart.
 *
 * The response is only ever an error code or the approval link. The browser
 * never sends a price; the server computes it from its own configuration.
 * A sold-out cart carries the affected sizes when the server named them, so
 * the bag can ask for a specific fix instead of a generic retry.
 */
export type CheckoutDiscountReason =
  | 'not_found'
  | 'inactive'
  | 'not_started'
  | 'expired'
  | 'min_subtotal'
  | 'not_applicable'
  | 'exhausted'
  | 'per_user_limit'
  | 'invalid'

export type CheckoutResult =
  | { ok: true; approvalUrl: string }
  | {
      ok: false
      error:
        | 'invalid'
        | 'invalid_address'
        | 'shipping_unavailable'
        | 'rate_limited'
        | 'unavailable'
        | 'failed'
    }
  | { ok: false; error: 'sold_out'; sizes: ShopSize[] }
  | { ok: false; error: 'invalid_discount'; reason: CheckoutDiscountReason }

const DISCOUNT_REASONS: readonly CheckoutDiscountReason[] = [
  'not_found',
  'inactive',
  'not_started',
  'expired',
  'min_subtotal',
  'not_applicable',
  'exhausted',
  'per_user_limit',
  'invalid',
]

function isCheckoutDiscountReason(value: unknown): value is CheckoutDiscountReason {
  return typeof value === 'string' && (DISCOUNT_REASONS as readonly string[]).includes(value)
}

export async function requestShopCheckout(
  items: readonly ShopOrderLine[],
  locale: 'he' | 'en',
  checkout: ShopCheckoutDetails,
  discountCode?: string,
): Promise<CheckoutResult> {
  try {
    const response = await fetch('/api/shop/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: items.map((item) => ({
          productId: item.productId,
          size: item.size,
          quantity: item.quantity,
        })),
        ...(discountCode ? { discountCode } : {}),
        checkout,
        locale,
      }),
    })

    const payload = (await response.json().catch(() => null)) as
      | { approvalUrl?: unknown; sizes?: unknown; error?: unknown; reason?: unknown }
      | null

    if (response.status === 409 && payload?.error === 'invalid_discount') {
      return {
        ok: false,
        error: 'invalid_discount',
        reason: isCheckoutDiscountReason(payload.reason) ? payload.reason : 'invalid',
      }
    }
    if (response.status === 409) {
      const sizes = Array.isArray(payload?.sizes)
        ? payload.sizes.filter(isShopSize)
        : []
      return { ok: false, error: 'sold_out', sizes }
    }
    if (response.status === 422) {
      return {
        ok: false,
        error: payload?.error === 'shipping_unavailable' ? 'shipping_unavailable' : 'invalid_address',
      }
    }
    if (response.status === 429) return { ok: false, error: 'rate_limited' }
    if (response.status === 503) return { ok: false, error: 'unavailable' }
    if (response.status === 400) return { ok: false, error: 'invalid' }

    if (!response.ok || typeof payload?.approvalUrl !== 'string') {
      return { ok: false, error: 'failed' }
    }
    return { ok: true, approvalUrl: payload.approvalUrl }
  } catch {
    return { ok: false, error: 'failed' }
  }
}
