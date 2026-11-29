import type { ShopOrderLine } from './order'

/**
 * Starts a PayPal checkout for a validated cart.
 *
 * The response is only ever an error code or the approval link. The browser
 * never sends a price; the server computes it from its own configuration.
 */
export type CheckoutResult =
  | { ok: true; approvalUrl: string }
  | { ok: false; error: 'invalid' | 'sold_out' | 'rate_limited' | 'unavailable' | 'failed' }

export async function requestShopCheckout(
  items: readonly ShopOrderLine[],
  locale: 'he' | 'en',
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
        locale,
      }),
    })

    if (response.status === 429) return { ok: false, error: 'rate_limited' }
    if (response.status === 409) return { ok: false, error: 'sold_out' }
    if (response.status === 503) return { ok: false, error: 'unavailable' }
    if (response.status === 400) return { ok: false, error: 'invalid' }

    const payload = (await response.json().catch(() => null)) as
      | { approvalUrl?: unknown }
      | null
    if (!response.ok || typeof payload?.approvalUrl !== 'string') {
      return { ok: false, error: 'failed' }
    }
    return { ok: true, approvalUrl: payload.approvalUrl }
  } catch {
    return { ok: false, error: 'failed' }
  }
}
