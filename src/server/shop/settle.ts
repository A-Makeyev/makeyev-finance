import { capturePayPalOrder, type CapturePayPalOrderInput, type PayPalCaptureResult } from './paypal'
import { markShopOrderPaid } from './repo'
import { abandonCapture, beginCapture } from './stock'
import type { ShopOrderDoc } from './types'

/**
 * Turns a PayPal capture into a paid order, once.
 *
 * Both the browser return and the webhook go through here. The stored order is
 * the authority on price: the captured amount and currency must match what the
 * server charged when it created the order, or the order is left unpaid so a
 * mismatch is investigated instead of silently accepted.
 */

export type SettleFailure =
  | 'not_found'
  | 'sold_out'
  | 'not_completed'
  | 'missing_capture'
  | 'amount_mismatch'
  | 'currency_mismatch'

export type SettleResult =
  | { ok: true; order: ShopOrderDoc }
  | { ok: false; reason: SettleFailure }

const MONEY_EPSILON = 0.005

export function checkCapturedOrder(
  order: ShopOrderDoc,
  capture: PayPalCaptureResult,
): SettleFailure | null {
  if (capture.orderId !== order.paypalOrderId) return 'not_found'
  if (capture.status !== 'COMPLETED') return 'not_completed'
  if (!capture.captureId) return 'missing_capture'
  if (capture.currency !== order.currency) return 'currency_mismatch'
  if (capture.amount === null || Math.abs(capture.amount - order.total) > MONEY_EPSILON) {
    return 'amount_mismatch'
  }
  return null
}

export async function settleOrderCapture(
  input: CapturePayPalOrderInput,
): Promise<SettleResult> {
  // Take (or re-take) the stock before charging. If the hold expired and the
  // size is gone, capture never runs, so a sold-out size cannot be paid for.
  const begun = await beginCapture(input.orderId)
  if (!begun.ok) return { ok: false, reason: begun.reason }
  if (begun.alreadyPaid) return { ok: true, order: begun.order }
  const order = begun.order

  let capture: PayPalCaptureResult
  try {
    capture = await capturePayPalOrder(input)
  } catch (error) {
    // No confirmed capture: return the order to `created` so its hold can be
    // retried by a webhook or released by the expiry sweep.
    await abandonCapture(order.referenceId).catch(() => undefined)
    throw error
  }
  const failure = checkCapturedOrder(order, capture)
  if (failure) {
    // No money moved for these two states, so the hold returns to `created`
    // and can expire normally. A completed-but-mismatched capture keeps its
    // `capturing` state for review instead of quietly releasing stock.
    if (failure === 'not_completed' || failure === 'missing_capture') {
      await abandonCapture(order.referenceId).catch(() => undefined)
    }
    return { ok: false, reason: failure }
  }

  const paid = await markShopOrderPaid(order.referenceId, {
    captureId: capture.captureId as string,
    buyerEmail: capture.payerEmail,
    shippingAddress: capture.shippingAddress,
    total: capture.amount as number,
    currency: capture.currency as string,
  })
  if (!paid) return { ok: false, reason: 'not_found' }
  return { ok: true, order: paid }
}
