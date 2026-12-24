'use server'

import { revalidatePath } from 'next/cache'
import {
  isShopFulfillmentStatus,
  parseShopTracking,
} from '@/features/shop/fulfillment'
import { MAX_RESTOCK_QUANTITY, isShopSize } from '@/features/shop/product'
import { requireAdminSession } from '../auth/admin'
import { auditActor, recordAuditEvent } from '../audit/log'
import { getPayPalConfig } from './config'
import { notifyPaidOrder, notifyShippedOrder } from './notify'
import { refundPayPalCapture } from './paypal'
import {
  findShopOrderByReference,
  markShopOrderRefunded,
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

/** Both locales read the same documents, so both pages are refreshed. */
function revalidateAdminViews(): void {
  revalidatePath('/admin/orders')
  revalidatePath('/en/admin/orders')
}

function revalidateAdminReviewViews(): void {
  revalidatePath('/admin/reviews')
  revalidatePath('/en/admin/reviews')
}

function reviewIdFrom(formData: FormData): string {
  const id = formData.get('id')
  if (typeof id !== 'string' || id.length === 0) {
    throw new Error('[shop] missing review id')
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
 */
export async function resendOrderReceipt(formData: FormData): Promise<void> {
  const access = await requireAdminSession()
  if (!access.ok) throw new Error('[shop] admin access required')

  const referenceId = formData.get('referenceId')
  if (typeof referenceId !== 'string' || referenceId.length === 0) {
    throw new Error('[shop] missing order reference')
  }
  if (formData.get('confirm') !== 'yes') {
    throw new Error('[shop] receipt confirmation required')
  }

  const order = await findShopOrderByReference(referenceId)
  if (!order || order.status !== 'paid') throw new Error('[shop] paid order not found')
  if (order.receiptNotifiedAt) return

  const result = await notifyPaidOrder(referenceId)
  if (result === 'not_found') throw new Error('[shop] paid order not found')
  if (result !== 'sent') throw new Error('[shop] receipt could not be sent')

  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.order.receipt',
    targetType: 'shop_order',
    targetId: referenceId,
    metadata: { source: 'admin' },
  })

  revalidateAdminViews()
}

/**
 * Refunds the full captured amount through PayPal, once.
 *
 * Full refunds only, and no automatic restock: money and physical stock are
 * separate decisions, and a returned shirt is added back with the existing
 * stock form when it actually arrives. The action authorizes the session
 * itself, requires an explicit confirmation field, and only touches a paid
 * order with a stored capture id. PayPal's refund request id is derived from
 * the capture id, so a retry cannot refund twice; once the order carries a
 * refund id the action is a no-op.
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

  const order = await findShopOrderByReference(referenceId)
  if (!order || order.status !== 'paid') throw new Error('[shop] paid order not found')
  if (order.refundId) {
    // Already refunded: a repeated submission is not an error, but it still
    // reconciles any review that a failed earlier cleanup left published.
    await hideShopReviewsForOrder(referenceId).catch(() => undefined)
    revalidateAdminViews()
    return
  }
  if (!order.paypalCaptureId) throw new Error('[shop] order has no capture to refund')

  const config = getPayPalConfig()
  if (!config) throw new Error('[shop] PayPal is not configured')

  const refund = await refundPayPalCapture({
    config,
    captureId: order.paypalCaptureId,
  })
  const saved = await markShopOrderRefunded(referenceId, {
    refundId: refund.id,
    status: refund.status,
    amount: refund.amount,
    currency: refund.currency,
    byEmail: access.session.user.email ?? null,
  })
  if (!saved) throw new Error('[shop] order could not be marked refunded')

  await recordAuditEvent({
    ...auditActor(access.session.user),
    action: 'shop.order.refund',
    targetType: 'shop_order',
    targetId: referenceId,
    metadata: { refundStatus: refund.status },
  })

  // The refund is already recorded. A review-store failure must not make the
  // admin think the money was not returned, so it is logged and reconciled by
  // a repeat of this action.
  await hideShopReviewsForOrder(referenceId).catch((error: unknown) => {
    console.error(
      `[shop] refunded-order review hide failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
  })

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
