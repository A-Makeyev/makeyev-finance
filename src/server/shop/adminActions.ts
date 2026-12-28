'use server'

import { revalidatePath } from 'next/cache'
import { checkText } from '@/lib/moderation'
import {
  isShopFulfillmentStatus,
  parseShopTracking,
} from '@/features/shop/fulfillment'
import { MAX_RESTOCK_QUANTITY, isShopSize } from '@/features/shop/product'
import {
  EMPTY_RECEIPT_ACTION_STATE,
  type ReceiptActionState,
} from '@/features/shop/receiptForm'
import {
  isRefundAttemptId,
  parseRefundAmount,
  refundProgress,
  refundRequestId,
} from '@/features/shop/refund'
import { requireAdminSession } from '../auth/admin'
import { auditActor, recordAuditEvent } from '../audit/log'
import { getPayPalConfig } from './config'
import { notifyPaidOrder, notifyShippedOrder } from './notify'
import { refundPayPalCapture } from './paypal'
import {
  findShopOrderByReference,
  recordShopOrderRefund,
  setShopOrderFulfillment,
} from './repo'
import { addStock, getStockSnapshot, removeStock } from './stock'
import { notifyStockWatchers } from './stockNotify'
import { notifyStockReturnWatchers } from './priceNotify'
import {
  hideShopReview,
  hideShopReviewsForOrder,
  softDeleteShopReview,
  unhideShopReview,
} from './reviews'
import {
  answerShopQuestion,
  hideShopQuestion,
  softDeleteShopQuestion,
  unhideShopQuestion,
} from './questions'
import { shopQuestionAnswerSchema } from './questionSchema'

/** Both locales read the same documents, so both pages are refreshed. */
function revalidateAdminViews(): void {
  revalidatePath('/admin/orders')
  revalidatePath('/en/admin/orders')
}

function revalidateAdminReviewViews(): void {
  revalidatePath('/admin/reviews')
  revalidatePath('/en/admin/reviews')
}

function revalidateAdminQuestionViews(): void {
  revalidatePath('/admin/questions')
  revalidatePath('/en/admin/questions')
  revalidatePath('/admin/inbox')
  revalidatePath('/en/admin/inbox')
}

function reviewIdFrom(formData: FormData): string {
  const id = formData.get('id')
  if (typeof id !== 'string' || id.length === 0) {
    throw new Error('[shop] missing review id')
  }
  return id
}

function questionIdFrom(formData: FormData): string {
  const id = formData.get('id')
  if (typeof id !== 'string' || id.length === 0) {
    throw new Error('[shop] missing question id')
  }
  return id
}

/**
 * Changes the fulfilment status of a paid order.
 *
 * This is a POST endpoint reachable by anyone on the internet, not only by the
 * page that renders the form, so it authorizes the session itself and
 * validates every field. Only paid orders can be touched; the store query also
 * enforces that, so a forged reference cannot mark a failed attempt shipped.
 * Marking an order shipped emails the buyer once, through the existing mailer.
 * Nothing about the buyer is logged.
 */
export async function updateFulfillmentStatus(formData: FormData): Promise<void> {
  const access = await requireAdminSession()
  if (!access.ok) throw new Error('[shop] admin access required')

  const referenceId = formData.get('referenceId')
  const status = formData.get('status')
  if (typeof referenceId !== 'string' || referenceId.length === 0) {
    throw new Error('[shop] missing order reference')
  }
  if (!isShopFulfillmentStatus(status)) {
    throw new Error('[shop] invalid fulfilment status')
  }

  const tracking = parseShopTracking(formData.get('carrier'), formData.get('trackingNumber'))
  if (!tracking) throw new Error('[shop] invalid tracking details')

  const updated = await setShopOrderFulfillment(referenceId, {
    status,
    carrier: tracking.carrier,
    trackingNumber: tracking.trackingNumber,
    byEmail: access.session.user.email ?? null,
  })
  if (!updated) throw new Error('[shop] paid order not found')

  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.order.fulfillment',
    targetType: 'shop_order',
    targetId: referenceId,
    metadata: { status },
  })

  revalidateAdminViews()

  if (status === 'shipped') {
    try {
      await notifyShippedOrder(referenceId)
    } catch (error) {
      // The status change already happened and is visible; a mail or store
      // failure here must not turn a successful update into an error page.
      console.error(
        `[shop] shipping notification failed: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      )
    }
  }
}

/**
 * Sends the buyer receipt from the admin order card, once.
 *
 * Used when the automatic receipt failed or was never sent. The order must be
 * paid and still unmarked; once the mailer accepted a receipt the action is a
 * no-op, so a double click cannot email the buyer twice. The explicit
 * confirmation field and the session check are re-validated here because the
 * form is not the gate. Only the order reference is audited.
 *
 * Returns a short message key instead of throwing: a mail provider failure is
 * an expected case, and an unhandled throw would replace the whole admin page
 * with a generic error screen. The order is unchanged on any failure.
 */
export async function resendOrderReceipt(
  _previous: ReceiptActionState,
  formData: FormData,
): Promise<ReceiptActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return { ...EMPTY_RECEIPT_ACTION_STATE, message: 'forbidden' }

  const referenceId = formData.get('referenceId')
  if (typeof referenceId !== 'string' || referenceId.length === 0) {
    return { ...EMPTY_RECEIPT_ACTION_STATE, message: 'invalid' }
  }
  if (formData.get('confirm') !== 'yes') {
    return { ...EMPTY_RECEIPT_ACTION_STATE, message: 'invalid' }
  }

  const order = await findShopOrderByReference(referenceId)
  if (!order || order.status !== 'paid') {
    return { ...EMPTY_RECEIPT_ACTION_STATE, message: 'not_found' }
  }
  if (order.receiptNotifiedAt) return { ...EMPTY_RECEIPT_ACTION_STATE, ok: true }

  const result = await notifyPaidOrder(referenceId)
  if (result === 'not_found') {
    return { ...EMPTY_RECEIPT_ACTION_STATE, message: 'not_found' }
  }
  if (result !== 'sent') {
    return { ...EMPTY_RECEIPT_ACTION_STATE, message: 'failed' }
  }

  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.order.receipt',
    targetType: 'shop_order',
    targetId: referenceId,
    metadata: { source: 'admin' },
  })

  revalidateAdminViews()
  return { ...EMPTY_RECEIPT_ACTION_STATE, ok: true }
}

/**
 * Refunds part or all of the captured amount through PayPal.
 *
 * The admin enters an ILS amount up to the remaining unrefunded total. The
 * action authorizes the session itself, requires an explicit confirmation
 * field and a per-attempt request id from the rendered form, and only touches
 * a paid order with a stored capture id. The hidden attempt id makes a double
 * click or a retry of the same form send PayPal the same idempotency key; an
 * already-recorded attempt is a no-op. Once the cumulative refunds reach the
 * order total the order becomes fully refunded and is treated like the old
 * full-refund flow (the legacy full-refund fields are set and reviews are
 * hidden). Partial refunds leave reviews and stock unchanged.
 */
export async function refundShopOrder(formData: FormData): Promise<void> {
  const access = await requireAdminSession()
  if (!access.ok) throw new Error('[shop] admin access required')

  const referenceId = formData.get('referenceId')
  if (typeof referenceId !== 'string' || referenceId.length === 0) {
    throw new Error('[shop] missing order reference')
  }
  if (formData.get('confirm') !== 'yes') {
    throw new Error('[shop] refund confirmation required')
  }
  const attemptId = formData.get('attemptId')
  if (!isRefundAttemptId(attemptId)) throw new Error('[shop] invalid refund request id')
  const amount = parseRefundAmount(formData.get('amount'))
  if (amount === null) throw new Error('[shop] invalid refund amount')

  const order = await findShopOrderByReference(referenceId)
  if (!order || order.status !== 'paid') throw new Error('[shop] paid order not found')

  const refunds = order.refunds ?? []
  const progress = refundProgress(order.total, refunds)
  const requestId = order.paypalCaptureId
    ? refundRequestId(order.paypalCaptureId, attemptId)
    : null

  if (order.refundId || progress.fullyRefunded) {
    // Already fully refunded: a repeated submission is not an error, but it
    // still reconciles any review a failed earlier cleanup left published.
    await hideShopReviewsForOrder(referenceId).catch(() => undefined)
    revalidateAdminViews()
    return
  }
  if (requestId && refunds.some((refund) => refund.requestId === requestId)) {
    revalidateAdminViews()
    return
  }
  if (!order.paypalCaptureId || !requestId) throw new Error('[shop] order has no capture to refund')
  if (amount > progress.remaining) throw new Error('[shop] refund amount exceeds remaining')

  const config = getPayPalConfig()
  if (!config) throw new Error('[shop] PayPal is not configured')

  const refund = await refundPayPalCapture({
    config,
    captureId: order.paypalCaptureId,
    amount,
    requestId,
  })
  const recorded = await recordShopOrderRefund(referenceId, {
    refundId: refund.id,
    status: refund.status,
    amount: refund.amount !== null && refund.amount > 0 ? refund.amount : amount,
    currency: refund.currency ?? order.currency,
    requestId,
    byEmail: access.session.user.email ?? null,
  })
  if (!recorded.ok) throw new Error('[shop] order could not be marked refunded')

  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.order.refund',
    targetType: 'shop_order',
    targetId: referenceId,
    metadata: {
      refundStatus: refund.status,
      fullyRefunded: recorded.fullyRefunded,
    },
  })

  // The refund is already recorded. A review-store failure must not make the
  // admin think the money was not returned, so it is logged and reconciled by
  // a repeat of this action.
  if (recorded.fullyRefunded) {
    await hideShopReviewsForOrder(referenceId).catch((error: unknown) => {
      console.error(
        `[shop] refunded-order review hide failed: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      )
    })
  }

  revalidateAdminViews()
}

/** Hides a published review from the storefront. Admin-only. */
export async function hideShopReviewAction(formData: FormData): Promise<void> {
  const access = await requireAdminSession()
  if (!access.ok) throw new Error('[shop] admin access required')

  const id = reviewIdFrom(formData)
  const rawReason = formData.get('reason')
  const reason = typeof rawReason === 'string' ? rawReason.trim().slice(0, 200) : ''
  const hidden = await hideShopReview(id, access.session.user.email ?? null, reason)
  if (!hidden) throw new Error('[shop] published review not found')
  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.review.hide',
    targetType: 'shop_review',
    targetId: id,
    metadata: { flagged: reason.length > 0 },
  })
  revalidateAdminReviewViews()
}

/** Restores a hidden review to the storefront. Admin-only. */
export async function unhideShopReviewAction(formData: FormData): Promise<void> {
  const access = await requireAdminSession()
  if (!access.ok) throw new Error('[shop] admin access required')

  const id = reviewIdFrom(formData)
  const restored = await unhideShopReview(id)
  if (!restored) throw new Error('[shop] hidden review not found')
  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.review.unhide',
    targetType: 'shop_review',
    targetId: id,
  })
  revalidateAdminReviewViews()
}

/** Soft-deletes a review, clearing its public text. Admin-only. */
export async function deleteShopReviewAction(formData: FormData): Promise<void> {
  const access = await requireAdminSession()
  if (!access.ok) throw new Error('[shop] admin access required')

  const id = reviewIdFrom(formData)
  const deleted = await softDeleteShopReview(id, access.session.user.email ?? null)
  if (!deleted) throw new Error('[shop] review not found')
  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.review.delete',
    targetType: 'shop_review',
    targetId: id,
  })
  revalidateAdminReviewViews()
}

/**
 * Stores or replaces the store's reply to a product question. Admin-only.
 * The reply passes the same text filter as other public text, and the audit
 * record carries only the question id and whether the reply was edited.
 */
export async function answerShopQuestionAction(formData: FormData): Promise<void> {
  const access = await requireAdminSession()
  if (!access.ok) throw new Error('[shop] admin access required')

  const id = questionIdFrom(formData)
  const parsed = shopQuestionAnswerSchema.safeParse({ body: formData.get('body') })
  if (!parsed.success) throw new Error('[shop] invalid answer')

  const verdict = checkText(parsed.data.body)
  if (!verdict.ok) throw new Error('[shop] answer blocked by moderation')

  const result = await answerShopQuestion(
    id,
    access.session.user.email ?? null,
    parsed.data.body,
  )
  if (result === 'not_found') throw new Error('[shop] question not found')

  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.question.answer',
    targetType: 'shop_question',
    targetId: id,
    metadata: { edited: result === 'edited' },
  })
  revalidateAdminQuestionViews()
}

/** Hides a published question from the storefront. Admin-only. */
export async function hideShopQuestionAction(formData: FormData): Promise<void> {
  const access = await requireAdminSession()
  if (!access.ok) throw new Error('[shop] admin access required')

  const id = questionIdFrom(formData)
  const rawReason = formData.get('reason')
  const reason = typeof rawReason === 'string' ? rawReason.trim().slice(0, 200) : ''
  const hidden = await hideShopQuestion(id, access.session.user.email ?? null, reason)
  if (!hidden) throw new Error('[shop] published question not found')
  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.question.hide',
    targetType: 'shop_question',
    targetId: id,
    metadata: { flagged: reason.length > 0 },
  })
  revalidateAdminQuestionViews()
}

/** Restores a hidden question to the storefront. Admin-only. */
export async function unhideShopQuestionAction(formData: FormData): Promise<void> {
  const access = await requireAdminSession()
  if (!access.ok) throw new Error('[shop] admin access required')

  const id = questionIdFrom(formData)
  const restored = await unhideShopQuestion(id)
  if (!restored) throw new Error('[shop] hidden question not found')
  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.question.unhide',
    targetType: 'shop_question',
    targetId: id,
  })
  revalidateAdminQuestionViews()
}

/** Soft-deletes a question, clearing its public text and answer. Admin-only. */
export async function deleteShopQuestionAction(formData: FormData): Promise<void> {
  const access = await requireAdminSession()
  if (!access.ok) throw new Error('[shop] admin access required')

  const id = questionIdFrom(formData)
  const deleted = await softDeleteShopQuestion(id)
  if (!deleted) throw new Error('[shop] question not found')
  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.question.delete',
    targetType: 'shop_question',
    targetId: id,
  })
  revalidateAdminQuestionViews()
}

/**
 * Adds units to one size's stock. Admin-only and validated like every other
 * action: the form is not the gate. The store refuses a quantity outside the
 * cap and an inventory that has not been configured yet.
 */
export async function restockSize(formData: FormData): Promise<void> {
  const access = await requireAdminSession()
  if (!access.ok) throw new Error('[shop] admin access required')

  const size = formData.get('size')
  if (!isShopSize(size)) throw new Error('[shop] invalid size')

  const rawQuantity = formData.get('quantity')
  const quantity = typeof rawQuantity === 'string' ? Number(rawQuantity) : NaN
  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > MAX_RESTOCK_QUANTITY
  ) {
    throw new Error('[shop] invalid restock quantity')
  }

  const before = await getStockSnapshot().catch(() => null)
  const previous = before?.[size] ?? 0
  const available = await addStock(size, quantity)
  if (available === null) throw new Error('[shop] inventory not configured')

  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.stock.add',
    targetType: 'shop_inventory',
    targetId: size,
    metadata: { size, quantity, available },
  })

  // The restock is already saved. A mail or database failure here must not
  // make the admin think the units were lost, so it is logged and swallowed.
  await notifyStockWatchers(size).catch(() => {
    console.error('[shop] stock notification run failed')
  })

  // A size that was sold out and is now available again also reaches the
  // shop-wide price and stock alert subscribers.
  if (previous <= 0 && available > 0) {
    await notifyStockReturnWatchers(size).catch(() => {
      console.error('[shop] stock-return alert run failed')
    })
  }

  revalidateAdminViews()
}

/**
 * Removes units from a size's stock (one by default). Admin-only and validated
 * like every other action; stock can never go below zero.
 */
export async function removeStockUnit(formData: FormData): Promise<void> {
  const access = await requireAdminSession()
  if (!access.ok) throw new Error('[shop] admin access required')

  const size = formData.get('size')
  if (!isShopSize(size)) throw new Error('[shop] invalid size')

  const rawQuantity = formData.get('quantity')
  const quantity = rawQuantity === null ? 1 : Number(rawQuantity)
  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > MAX_RESTOCK_QUANTITY
  ) {
    throw new Error('[shop] invalid restock quantity')
  }

  const available = await removeStock(size, quantity)
  if (available === null) throw new Error('[shop] insufficient stock')

  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.stock.remove',
    targetType: 'shop_inventory',
    targetId: size,
    metadata: { size, quantity, available },
  })

  revalidateAdminViews()
}
