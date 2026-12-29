'use server'

import { revalidatePath } from 'next/cache'
import { checkText } from '@/lib/moderation'
import {
  isShopFulfillmentStatus,
  parseShopTracking,
} from '@/features/shop/fulfillment'
import { MAX_RESTOCK_QUANTITY, isShopSize } from '@/features/shop/product'
import {
  EMPTY_FULFILLMENT_ACTION_STATE,
  type FulfillmentActionState,
} from '@/features/shop/fulfillmentForm'
import {
  EMPTY_MODERATION_ACTION_STATE,
  type ModerationActionState,
} from '@/features/shop/moderationForm'
import {
  EMPTY_RECEIPT_ACTION_STATE,
  type ReceiptActionState,
} from '@/features/shop/receiptForm'
import {
  EMPTY_REFUND_ACTION_STATE,
  type RefundActionState,
} from '@/features/shop/refundForm'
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

function reviewIdFrom(formData: FormData): string | null {
  const id = formData.get('id')
  return typeof id === 'string' && id.length > 0 ? id : null
}

function questionIdFrom(formData: FormData): string | null {
  const id = formData.get('id')
  return typeof id === 'string' && id.length > 0 ? id : null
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
 *
 * Returns a short message key instead of throwing: invalid input, a missing
 * order or a non-admin caller are expected cases, and an unhandled throw would
 * replace the whole admin page with a generic error screen.
 */
export async function updateFulfillmentStatus(
  _previous: FulfillmentActionState,
  formData: FormData,
): Promise<FulfillmentActionState> {
  const access = await requireAdminSession()
  if (!access.ok) {
    return { ...EMPTY_FULFILLMENT_ACTION_STATE, message: 'forbidden' }
  }

  const referenceId = formData.get('referenceId')
  const status = formData.get('status')
  if (typeof referenceId !== 'string' || referenceId.length === 0) {
    return { ...EMPTY_FULFILLMENT_ACTION_STATE, message: 'invalid' }
  }
  if (!isShopFulfillmentStatus(status)) {
    return { ...EMPTY_FULFILLMENT_ACTION_STATE, message: 'invalid' }
  }

  const tracking = parseShopTracking(formData.get('carrier'), formData.get('trackingNumber'))
  if (!tracking) {
    return { ...EMPTY_FULFILLMENT_ACTION_STATE, message: 'invalid' }
  }

  const updated = await setShopOrderFulfillment(referenceId, {
    status,
    carrier: tracking.carrier,
    trackingNumber: tracking.trackingNumber,
    byEmail: access.session.user.email ?? null,
  })
  if (!updated) {
    return { ...EMPTY_FULFILLMENT_ACTION_STATE, message: 'not_found' }
  }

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

  return { ...EMPTY_FULFILLMENT_ACTION_STATE, ok: true }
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
 *
 * Returns a short message key instead of throwing: a PayPal or validation
 * failure is an expected case, and an unhandled throw would replace the whole
 * admin page with a generic error screen. The order is unchanged on failure
 * (unless PayPal accepted a refund and the store write failed, which is
 * reported as failed so the admin retries with the same idempotency key).
 */
export async function refundShopOrder(
  _previous: RefundActionState,
  formData: FormData,
): Promise<RefundActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return { ...EMPTY_REFUND_ACTION_STATE, message: 'forbidden' }

  const referenceId = formData.get('referenceId')
  if (typeof referenceId !== 'string' || referenceId.length === 0) {
    return { ...EMPTY_REFUND_ACTION_STATE, message: 'invalid' }
  }
  if (formData.get('confirm') !== 'yes') {
    return { ...EMPTY_REFUND_ACTION_STATE, message: 'invalid' }
  }
  const attemptId = formData.get('attemptId')
  if (!isRefundAttemptId(attemptId)) {
    return { ...EMPTY_REFUND_ACTION_STATE, message: 'invalid' }
  }
  const amount = parseRefundAmount(formData.get('amount'))
  if (amount === null) {
    return { ...EMPTY_REFUND_ACTION_STATE, message: 'invalid' }
  }

  const order = await findShopOrderByReference(referenceId)
  if (!order || order.status !== 'paid') {
    return { ...EMPTY_REFUND_ACTION_STATE, message: 'not_found' }
  }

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
    return { ...EMPTY_REFUND_ACTION_STATE, ok: true }
  }
  if (requestId && refunds.some((refund) => refund.requestId === requestId)) {
    revalidateAdminViews()
    return { ...EMPTY_REFUND_ACTION_STATE, ok: true }
  }
  if (!order.paypalCaptureId || !requestId) {
    return { ...EMPTY_REFUND_ACTION_STATE, message: 'no_capture' }
  }
  if (amount > progress.remaining) {
    return { ...EMPTY_REFUND_ACTION_STATE, message: 'exceeds_remaining' }
  }

  const config = getPayPalConfig()
  if (!config) {
    return { ...EMPTY_REFUND_ACTION_STATE, message: 'not_configured' }
  }

  let refund: Awaited<ReturnType<typeof refundPayPalCapture>>
  try {
    refund = await refundPayPalCapture({
      config,
      captureId: order.paypalCaptureId,
      amount,
      requestId,
    })
  } catch (error) {
    console.error(
      `[shop] refund request failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return { ...EMPTY_REFUND_ACTION_STATE, message: 'failed' }
  }
  const recorded = await recordShopOrderRefund(referenceId, {
    refundId: refund.id,
    status: refund.status,
    amount: refund.amount !== null && refund.amount > 0 ? refund.amount : amount,
    currency: refund.currency ?? order.currency,
    requestId,
    byEmail: access.session.user.email ?? null,
  })
  if (!recorded.ok) {
    return { ...EMPTY_REFUND_ACTION_STATE, message: 'failed' }
  }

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
  return { ...EMPTY_REFUND_ACTION_STATE, ok: true }
}

/**
 * Hides a published review from the storefront. Admin-only. Returns a short
 * message key instead of throwing on expected failures, so an admin never
 * gets the generic error page for a stale or invalid request.
 */
export async function hideShopReviewAction(
  _previous: ModerationActionState,
  formData: FormData,
): Promise<ModerationActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'forbidden' }

  const id = reviewIdFrom(formData)
  if (!id) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'invalid' }
  const rawReason = formData.get('reason')
  const reason = typeof rawReason === 'string' ? rawReason.trim().slice(0, 200) : ''
  const hidden = await hideShopReview(id, access.session.user.email ?? null, reason)
  if (!hidden) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'not_found' }
  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.review.hide',
    targetType: 'shop_review',
    targetId: id,
    metadata: { flagged: reason.length > 0 },
  })
  revalidateAdminReviewViews()
  return { ...EMPTY_MODERATION_ACTION_STATE, ok: true }
}

/** Restores a hidden review to the storefront. Admin-only. */
export async function unhideShopReviewAction(
  _previous: ModerationActionState,
  formData: FormData,
): Promise<ModerationActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'forbidden' }

  const id = reviewIdFrom(formData)
  if (!id) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'invalid' }
  const restored = await unhideShopReview(id)
  if (!restored) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'not_found' }
  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.review.unhide',
    targetType: 'shop_review',
    targetId: id,
  })
  revalidateAdminReviewViews()
  return { ...EMPTY_MODERATION_ACTION_STATE, ok: true }
}

/** Soft-deletes a review, clearing its public text. Admin-only. */
export async function deleteShopReviewAction(
  _previous: ModerationActionState,
  formData: FormData,
): Promise<ModerationActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'forbidden' }

  const id = reviewIdFrom(formData)
  if (!id) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'invalid' }
  const deleted = await softDeleteShopReview(id, access.session.user.email ?? null)
  if (!deleted) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'not_found' }
  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.review.delete',
    targetType: 'shop_review',
    targetId: id,
  })
  revalidateAdminReviewViews()
  return { ...EMPTY_MODERATION_ACTION_STATE, ok: true }
}

/**
 * Stores or replaces the store's reply to a product question. Admin-only.
 * The reply passes the same text filter as other public text, and the audit
 * record carries only the question id and whether the reply was edited.
 * Invalid or moderated text returns an inline message instead of a crash.
 */
export async function answerShopQuestionAction(
  _previous: ModerationActionState,
  formData: FormData,
): Promise<ModerationActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'forbidden' }

  const id = questionIdFrom(formData)
  if (!id) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'invalid' }
  const parsed = shopQuestionAnswerSchema.safeParse({ body: formData.get('body') })
  if (!parsed.success) {
    return { ...EMPTY_MODERATION_ACTION_STATE, message: 'invalid' }
  }

  const verdict = checkText(parsed.data.body)
  if (!verdict.ok) {
    return { ...EMPTY_MODERATION_ACTION_STATE, message: 'blocked' }
  }

  const result = await answerShopQuestion(
    id,
    access.session.user.email ?? null,
    parsed.data.body,
  )
  if (result === 'not_found') {
    return { ...EMPTY_MODERATION_ACTION_STATE, message: 'not_found' }
  }

  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.question.answer',
    targetType: 'shop_question',
    targetId: id,
    metadata: { edited: result === 'edited' },
  })
  revalidateAdminQuestionViews()
  return { ...EMPTY_MODERATION_ACTION_STATE, ok: true }
}

/** Hides a published question from the storefront. Admin-only. */
export async function hideShopQuestionAction(
  _previous: ModerationActionState,
  formData: FormData,
): Promise<ModerationActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'forbidden' }

  const id = questionIdFrom(formData)
  if (!id) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'invalid' }
  const rawReason = formData.get('reason')
  const reason = typeof rawReason === 'string' ? rawReason.trim().slice(0, 200) : ''
  const hidden = await hideShopQuestion(id, access.session.user.email ?? null, reason)
  if (!hidden) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'not_found' }
  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.question.hide',
    targetType: 'shop_question',
    targetId: id,
    metadata: { flagged: reason.length > 0 },
  })
  revalidateAdminQuestionViews()
  return { ...EMPTY_MODERATION_ACTION_STATE, ok: true }
}

/** Restores a hidden question to the storefront. Admin-only. */
export async function unhideShopQuestionAction(
  _previous: ModerationActionState,
  formData: FormData,
): Promise<ModerationActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'forbidden' }

  const id = questionIdFrom(formData)
  if (!id) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'invalid' }
  const restored = await unhideShopQuestion(id)
  if (!restored) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'not_found' }
  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.question.unhide',
    targetType: 'shop_question',
    targetId: id,
  })
  revalidateAdminQuestionViews()
  return { ...EMPTY_MODERATION_ACTION_STATE, ok: true }
}

/** Soft-deletes a question, clearing its public text and answer. Admin-only. */
export async function deleteShopQuestionAction(
  _previous: ModerationActionState,
  formData: FormData,
): Promise<ModerationActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'forbidden' }

  const id = questionIdFrom(formData)
  if (!id) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'invalid' }
  const deleted = await softDeleteShopQuestion(id)
  if (!deleted) return { ...EMPTY_MODERATION_ACTION_STATE, message: 'not_found' }
  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.question.delete',
    targetType: 'shop_question',
    targetId: id,
  })
  revalidateAdminQuestionViews()
  return { ...EMPTY_MODERATION_ACTION_STATE, ok: true }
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
