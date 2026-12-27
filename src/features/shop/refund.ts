import type { ShopOrderRefund } from '@/server/shop/types'

/**
 * Pure partial-refund validation and progress helpers.
 *
 * Amounts are entered in ILS with at most two decimal places and compared in
 * integer agorot so floating-point subtraction never drifts (for example
 * 0.1 + 0.2). A refund can never exceed the order total or the remaining
 * unrefunded amount, and it must be positive.
 */

export const MAX_REFUND_AMOUNT_ILS = 1_000_000
export const MAX_REFUND_AMOUNT_AGOROT = MAX_REFUND_AMOUNT_ILS * 100

/** The hidden form value that makes one refund attempt idempotent. */
export function isRefundAttemptId(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(raw)
}

/** PayPal's idempotency key for one refund attempt on one capture. */
export function refundRequestId(captureId: string, attemptId: string): string {
  return `refund-${captureId}-${attemptId}`
}

/**
 * Parses a positive ILS amount with at most two decimal places. Returns null
 * for blanks, negative or zero values, exponents, commas, three decimals or
 * values above the server's money cap.
 */
export function parseRefundAmount(raw: unknown): number | null {
  if (typeof raw !== 'string') return null
  const text = raw.trim()
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(text)) return null
  const [whole, fraction = ''] = text.split('.')
  const agorot = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  if (!Number.isSafeInteger(agorot) || agorot <= 0) return null
  if (agorot > MAX_REFUND_AMOUNT_AGOROT) return null
  return agorot / 100
}

export interface RefundProgress {
  /** Total of all recorded refund amounts, in ILS. */
  refunded: number
  /** What can still be refunded without exceeding the order total, in ILS. */
  remaining: number
  fullyRefunded: boolean
}

function positiveAgorot(value: number | null | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0
  return Math.round(value * 100)
}

/** Sums recorded refunds in agorot and reports what remains refundable. */
export function refundProgress(
  total: number,
  refunds: readonly Pick<ShopOrderRefund, 'amount'>[],
): RefundProgress {
  const totalAgorot = positiveAgorot(total)
  let refundedAgorot = 0
  for (const refund of refunds) refundedAgorot += positiveAgorot(refund.amount)
  const remainingAgorot = Math.max(0, totalAgorot - refundedAgorot)
  return {
    refunded: refundedAgorot / 100,
    remaining: remainingAgorot / 100,
    fullyRefunded: totalAgorot > 0 && remainingAgorot === 0,
  }
}
