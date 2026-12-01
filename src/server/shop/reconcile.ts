import { getPayPalConfig, type PayPalConfig } from './config'
import {
  getPayPalOrder,
  PayPalError,
  type CapturePayPalOrderInput,
  type PayPalCaptureResult,
} from './paypal'
import { listStaleUnpaidOrders } from './repo'
import { settleOrderCapture, type SettleResult } from './settle'
import { releaseExpiredHolds, releaseOrderHold } from './stock'
import type { ShopOrderDoc } from './types'

/**
 * Reconciles orders whose browser return and webhook were both lost.
 *
 * This is the safety net behind capture and the webhook: it asks PayPal whether
 * an old unpaid order actually has money against it. A completed payment is
 * settled through the same `settleOrderCapture` path as every other payment, so
 * the amount, currency and stock checks are not duplicated here. An order PayPal
 * says is not completed has its expired hold released instead of sitting
 * reserved forever.
 *
 * The payment calls are injected so the decision table can be unit-tested
 * without PayPal or Mongo.
 */

export type ReconcileOutcome = 'settled' | 'released' | 'skipped' | 'failed'

export interface ReconcileDeps {
  config: PayPalConfig | null
  now: number
  getOrder: (input: CapturePayPalOrderInput) => Promise<PayPalCaptureResult>
  settle: (input: CapturePayPalOrderInput) => Promise<SettleResult>
  release: (referenceId: string) => Promise<boolean>
}

function holdExpired(order: ShopOrderDoc, now: number): boolean {
  return order.holdExpiresAt === null || order.holdExpiresAt.getTime() <= now
}

export async function reconcileStaleOrder(
  order: ShopOrderDoc,
  deps: ReconcileDeps,
): Promise<ReconcileOutcome> {
  if (order.status === 'paid') return 'skipped'
  if (!deps.config) return 'skipped'

  let remote: PayPalCaptureResult
  try {
    remote = await deps.getOrder({ config: deps.config, orderId: order.paypalOrderId })
  } catch (error) {
    // PayPal no longer knows this order (or refuses it): with an expired hold,
    // release the stock. Any other failure is retried on the next run.
    if (error instanceof PayPalError && (error.status === 404 || error.status === 422)) {
      if (order.status === 'created' && holdExpired(order, deps.now)) {
        return (await deps.release(order.referenceId)) ? 'released' : 'skipped'
      }
      return 'skipped'
    }
    return 'failed'
  }

  if (remote.status === 'COMPLETED') {
    const settled = await deps.settle({
      config: deps.config,
      orderId: order.paypalOrderId,
    })
    return settled.ok ? 'settled' : 'failed'
  }

  // The buyer has not completed payment. Return an expired hold to stock; an
  // active hold stays reserved for the buyer a little longer.
  if (order.status === 'created' && holdExpired(order, deps.now)) {
    return (await deps.release(order.referenceId)) ? 'released' : 'skipped'
  }
  return 'skipped'
}

export interface ReconcileSummary {
  checked: number
  settled: number
  released: number
  skipped: number
  failed: number
}

/** One reconciliation sweep. Safe to run often: every step is idempotent. */
export async function reconcileShopOrders(
  options: {
    now?: number
    limit?: number
    env?: Record<string, string | undefined>
  } = {},
): Promise<ReconcileSummary> {
  const now = options.now ?? Date.now()
  const env = options.env ?? process.env
  const orders = await listStaleUnpaidOrders(now, options.limit ?? 50)
  const deps: ReconcileDeps = {
    config: getPayPalConfig(env),
    now,
    getOrder: getPayPalOrder,
    settle: settleOrderCapture,
    release: releaseOrderHold,
  }

  const summary: ReconcileSummary = {
    checked: orders.length,
    settled: 0,
    released: 0,
    skipped: 0,
    failed: 0,
  }

  for (const order of orders) {
    const outcome = await reconcileStaleOrder(order, deps)
    summary[outcome] += 1
    if (outcome === 'failed') {
      console.error(`[shop] reconcile failed for order ${order.referenceId}`)
    }
  }

  // Catch holds that were outside this batch or belong to an order PayPal
  // already reported as incomplete.
  summary.released += await releaseExpiredHolds(now)
  return summary
}
