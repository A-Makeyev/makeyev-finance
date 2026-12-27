import type { ShopFulfillmentEvent, ShopOrderDoc, ShopShippingAddress } from '@/server/shop/types'
import { refundProgress } from './refund'
import {
  DEFAULT_FULFILLMENT_STATUS,
  type ShopFulfillmentStatus,
} from './fulfillment'

/** One history row, with its date as an ISO string for the client boundary. */
export interface AdminFulfillmentEventView {
  status: ShopFulfillmentStatus
  at: string
  byEmail: string | null
}

/** One online cancellation notice, with its date as an ISO string. */
export interface AdminCancellationRequestView {
  receivedAt: string
  name: string
  idNumber: string
  reason: string | null
}

/**
 * The plain shape the admin table renders.
 *
 * Dates travel as ISO strings because the component is a client boundary, and
 * only fields an admin needs for packing and shipping are included: no PayPal
 * ids beyond our own reference, no session data.
 */
export interface AdminOrderItemView {
  productId: string
  name: string
  size: string
  quantity: number
  unitPrice: number
}

/** One accepted refund, with its date as an ISO string for the client boundary. */
export interface AdminRefundView {
  refundId: string
  status: string
  amount: number
  currency: string
  refundedAt: string | null
  byEmail: string | null
}

export interface AdminOrderView {
  referenceId: string
  items: AdminOrderItemView[]
  total: number
  buyerEmail: string | null
  shippingAddress: ShopShippingAddress | null
  paidAt: string
  fulfillmentStatus: ShopFulfillmentStatus
  fulfillmentUpdatedAt: string | null
  fulfillmentHistory: AdminFulfillmentEventView[]
  carrier: string | null
  trackingNumber: string | null
  shippedNotifiedAt: string | null
  /** Set after the mailer accepted the buyer receipt; null until then. */
  receiptNotifiedAt: string | null
  /** Set once the order is fully refunded. */
  refundId: string | null
  refundStatus: string | null
  refundAmount: number | null
  refundCurrency: string | null
  refundedAt: string | null
  refundedBy: string | null
  /** Every accepted refund, oldest first; older full refunds are synthesized. */
  refunds: AdminRefundView[]
  refundedTotal: number
  remainingRefundable: number
  fullyRefunded: boolean
  /** Online cancellation notices for this order, oldest first. */
  cancellationRequests: AdminCancellationRequestView[]
}

/**
 * The trail for display. Orders stored before the trail existed keep their
 * last status and date, so the admin sees one historical row rather than
 * losing the only record of an earlier update.
 */
function historyOf(order: ShopOrderDoc): AdminFulfillmentEventView[] {
  const stored = order.fulfillmentHistory
  if (stored && stored.length > 0) {
    return stored.map((event: ShopFulfillmentEvent) => ({
      status: event.status,
      at: event.at.toISOString(),
      byEmail: event.byEmail,
    }))
  }
  if (order.fulfillmentStatus && order.fulfillmentUpdatedAt) {
    return [
      {
        status: order.fulfillmentStatus,
        at: order.fulfillmentUpdatedAt.toISOString(),
        byEmail: null,
      },
    ]
  }
  return []
}

/**
 * Normalizes stored partial refunds and older whole-order full refunds into
 * one display list. A legacy order can carry only the order-level refund
 * fields, so one synthetic entry is shown for it.
 */
function refundsOf(order: ShopOrderDoc): AdminRefundView[] {
  const stored = order.refunds ?? []
  if (stored.length > 0) {
    return stored.map((refund) => ({
      refundId: refund.refundId,
      status: refund.status,
      amount: refund.amount,
      currency: refund.currency,
      refundedAt: refund.refundedAt.toISOString(),
      byEmail: refund.byEmail,
    }))
  }
  if (!order.refundId) return []
  return [
    {
      refundId: order.refundId,
      status: order.refundStatus ?? 'UNKNOWN',
      amount: order.refundAmount ?? order.total,
      currency: order.refundCurrency ?? order.currency,
      refundedAt: order.refundedAt?.toISOString() ?? null,
      byEmail: order.refundedBy ?? null,
    },
  ]
}

export function toAdminOrderView(order: ShopOrderDoc): AdminOrderView {
  const refunds = refundsOf(order)
  const progress = refundProgress(order.total, refunds)
  const fullyRefunded = Boolean(order.refundId) || progress.fullyRefunded
  return {
    referenceId: order.referenceId,
    items: order.items.map((item) => ({
      productId: item.productId,
      name: item.name ?? '',
      size: item.size,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
    total: order.total,
    buyerEmail: order.buyerEmail,
    shippingAddress: order.shippingAddress,
    paidAt: (order.paidAt ?? order.createdAt).toISOString(),
    // Orders stored before fulfilment existed read as unfulfilled.
    fulfillmentStatus: order.fulfillmentStatus ?? DEFAULT_FULFILLMENT_STATUS,
    fulfillmentUpdatedAt: order.fulfillmentUpdatedAt?.toISOString() ?? null,
    fulfillmentHistory: historyOf(order),
    carrier: order.carrier ?? null,
    trackingNumber: order.trackingNumber ?? null,
    shippedNotifiedAt: order.shippedNotifiedAt?.toISOString() ?? null,
    receiptNotifiedAt: order.receiptNotifiedAt?.toISOString() ?? null,
    refundId: order.refundId ?? null,
    refundStatus: order.refundStatus ?? null,
    refundAmount: order.refundAmount ?? null,
    refundCurrency: order.refundCurrency ?? null,
    refundedAt: order.refundedAt?.toISOString() ?? null,
    refundedBy: order.refundedBy ?? null,
    refunds,
    refundedTotal: progress.refunded,
    remainingRefundable: fullyRefunded ? 0 : progress.remaining,
    fullyRefunded,
    cancellationRequests: (order.cancellationRequests ?? []).map((notice) => ({
      receivedAt: notice.receivedAt.toISOString(),
      name: notice.name,
      idNumber: notice.idNumber,
      reason: notice.reason,
    })),
  }
}

export function toAdminOrderViews(orders: readonly ShopOrderDoc[]): AdminOrderView[] {
  return orders.map(toAdminOrderView)
}

/** One display line for the postal address, skipping PayPal's null fields. */
export function formatShippingAddress(address: ShopShippingAddress | null): string {
  if (!address) return ''
  return [
    address.name,
    address.line1,
    address.line2,
    address.city,
    address.postalCode,
    address.countryCode,
  ]
    .filter((part): part is string => Boolean(part?.trim()))
    .join(', ')
}
