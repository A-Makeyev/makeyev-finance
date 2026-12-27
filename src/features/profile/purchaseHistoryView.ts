import type { WithId } from 'mongodb'
import type { ShopOrderDoc, ShopOrderRefund } from '@/server/shop/types'
import { refundProgress } from '@/features/shop/refund'
import {
  DEFAULT_FULFILLMENT_STATUS,
  type ShopFulfillmentStatus,
} from '@/features/shop/fulfillment'

/** One purchased line, already flattened for the profile's order cards. */
export interface PurchaseHistoryLineView {
  productId: string
  name: string
  /** First photo from the live catalogue, or null when it is unavailable. */
  image: string | null
  size: string
  quantity: number
  unitPrice: number
  /** The struck-through base price when the line was bought on sale. */
  compareAtPrice: number | null
  lineTotal: number
}

/** One status transition in the order's fulfilment trail (no admin identity). */
export interface PurchaseHistoryStatusEventView {
  status: ShopFulfillmentStatus
  at: string
}

/** One accepted refund, with the admin email stripped. */
export interface PurchaseHistoryRefundView {
  amount: number
  currency: string
  refundedAt: string | null
}

/** One paid order with its lines, money, fulfilment, refunds and notices. */
export interface PurchaseHistoryOrderView {
  referenceId: string
  paidAt: string
  fulfillmentStatus: ShopFulfillmentStatus
  lines: PurchaseHistoryLineView[]
  /** Stored subtotal, or the sum of stored line prices on legacy orders. */
  subtotal: number
  discount: { code: string; amount: number } | null
  shipping: number
  total: number
  statusHistory: PurchaseHistoryStatusEventView[]
  carrier: string | null
  trackingNumber: string | null
  refunds: PurchaseHistoryRefundView[]
  refundedTotal: number
  remainingRefundable: number
  fullyRefunded: boolean
  cancellationNoticeCount: number
  latestCancellationNoticeAt: string | null
}

/**
 * The buyer-facing trail for display. The admin email is never copied: the
 * buyer sees when the status changed, not who changed it. Orders stored before
 * the trail existed keep their last status and date.
 */
function statusHistoryOf(order: ShopOrderDoc): PurchaseHistoryStatusEventView[] {
  const stored = order.fulfillmentHistory
  if (stored && stored.length > 0) {
    return stored.map((event) => ({
      status: event.status,
      at: event.at.toISOString(),
    }))
  }
  if (order.fulfillmentStatus && order.fulfillmentUpdatedAt) {
    return [
      {
        status: order.fulfillmentStatus,
        at: order.fulfillmentUpdatedAt.toISOString(),
      },
    ]
  }
  return []
}

/**
 * Normalizes stored partial refunds and older whole-order full refunds into
 * one display list without the admin email. A legacy order can carry only the
 * order-level refund fields, so one synthetic entry is shown for it.
 */
function refundsOf(order: ShopOrderDoc): PurchaseHistoryRefundView[] {
  const stored = order.refunds ?? []
  if (stored.length > 0) {
    return stored.map((refund: ShopOrderRefund) => ({
      amount: refund.amount,
      currency: refund.currency,
      refundedAt: refund.refundedAt?.toISOString() ?? null,
    }))
  }
  if (!order.refundId) return []
  return [
    {
      amount: order.refundAmount ?? order.total,
      currency: order.refundCurrency ?? order.currency,
      refundedAt: order.refundedAt?.toISOString() ?? null,
    },
  ]
}

/**
 * Buyer-facing orders. Only fields the buyer already owns are copied, admin
 * identities and cancellation notice details (name, ID number) are stripped,
 * and the function is called on the server with that buyer's own order list.
 */
export function toPurchaseHistoryOrders(
  orders: readonly WithId<ShopOrderDoc>[],
  productImages: Readonly<Record<string, string>> = {},
): PurchaseHistoryOrderView[] {
  return orders.map((order) => {
    const lines: PurchaseHistoryLineView[] = order.items.map((item) => ({
      productId: item.productId,
      name: item.name ?? item.productId,
      image: productImages[item.productId] ?? null,
      size: item.size,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      compareAtPrice:
        typeof item.compareAtPrice === 'number' && item.compareAtPrice > item.unitPrice
          ? item.compareAtPrice
          : null,
      lineTotal: item.unitPrice * item.quantity,
    }))
    const storedSubtotal = order.subtotal
    const subtotal =
      typeof storedSubtotal === 'number' && Number.isFinite(storedSubtotal)
        ? storedSubtotal
        : lines.reduce((sum, line) => sum + line.lineTotal, 0)
    const refunds = refundsOf(order)
    const progress = refundProgress(order.total, refunds)
    const fullyRefunded = Boolean(order.refundId) || progress.fullyRefunded
    const notices = order.cancellationRequests ?? []
    const latestNotice = notices.reduce<Date | null>((latest, notice) => {
      if (!latest || notice.receivedAt.getTime() > latest.getTime()) return notice.receivedAt
      return latest
    }, null)
    return {
      referenceId: order.referenceId,
      paidAt: (order.paidAt ?? order.createdAt).toISOString(),
      // Orders stored before fulfilment existed read as unfulfilled.
      fulfillmentStatus: order.fulfillmentStatus ?? DEFAULT_FULFILLMENT_STATUS,
      lines,
      subtotal,
      discount: order.discount
        ? { code: order.discount.code, amount: order.discount.amount }
        : null,
      shipping: order.shipping,
      total: order.total,
      statusHistory: statusHistoryOf(order),
      carrier: order.carrier?.trim() || null,
      trackingNumber: order.trackingNumber?.trim() || null,
      refunds,
      refundedTotal: progress.refunded,
      remainingRefundable: fullyRefunded ? 0 : progress.remaining,
      fullyRefunded,
      cancellationNoticeCount: notices.length,
      latestCancellationNoticeAt: latestNotice ? latestNotice.toISOString() : null,
    }
  })
}
