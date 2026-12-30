import type { ShopDiscountKind } from '@/features/shop/discount'
import type { ShopFulfillmentStatus } from '@/features/shop/fulfillment'
import type { ShopSize } from '@/features/shop/product'

/** One purchased design in one size, at the price stored with the order. */
export interface ShopOrderItem {
  productId: string
  size: ShopSize
  quantity: number
  /** The charged price for this line, in ILS. */
  unitPrice: number
  /** The struck-through base price when the line was bought on sale. */
  compareAtPrice?: number | null
  /**
   * The design name at purchase time. Older orders lack it and fall back to the
   * live catalogue; new orders keep the name even if the product is renamed or
   * archived later.
   */
  name?: string
}

/**
 * One entry in the fulfilment trail. Written when an admin saves a status, so
 * the order keeps the whole sequence rather than only the latest value.
 */
export interface ShopFulfillmentEvent {
  status: ShopFulfillmentStatus
  at: Date
  /** The admin account that saved the change; null when it cannot be known. */
  byEmail: string | null
}

/** The shipping address PayPal returns for a physical order. */
export interface ShopShippingAddress {
  name: string | null
  line1: string | null
  line2: string | null
  city: string | null
  postalCode: string | null
  countryCode: string | null
  /** Entered at checkout; PayPal does not return it, so it is kept here. */
  phone?: string | null
}

/** The code and the amount it took off, frozen with the order. */
export interface ShopOrderDiscount {
  /** The code as the buyer typed it, normalized to uppercase. */
  code: string
  kind: ShopDiscountKind
  /** The amount taken off the subtotal, in ILS. */
  amount: number
  /** The discount document's id, for usage reporting. */
  codeId: string
}

/** One admin-configured international flat shipping rate. Israel is env-only. */
export interface ShopShippingRateDoc {
  countryCode: string
  /** Flat shipping for one order in this country, in agorot. 0 means free. */
  rateAgorot: number
  active: boolean
  createdAt: Date
  updatedAt: Date
  updatedBy: string | null
}

/** One reusable code. Counters live here; redemptions are separate rows. */
export interface ShopDiscountDoc {
  code: string
  kind: ShopDiscountKind
  /** Percent points or an amount in agorot; 0 for free shipping. */
  value: number
  /** Minimum subtotal in agorot; 0 means none. */
  minSubtotalAgorot: number
  /**
   * Product slugs the code applies to. Absent means every product; an empty
   * list means no product (a code with nothing assigned).
   */
  productIds?: string[] | null
  startsAt: Date | null
  endsAt: Date | null
  /** Total reservations allowed; null means no limit. */
  maxRedemptions: number | null
  /** Reservations per signed-in user; null means no limit. */
  perUserLimit: number | null
  active: boolean
  /** Reservations currently held or used, kept by atomic increments. */
  redeemedCount: number
  createdAt: Date
  createdBy: string | null
}

/**
 * One cancellation notice sent through the online cancellation page.
 *
 * Section 14I(c) of the Consumer Protection Law requires the notice to state
 * the buyer's name and ID number, so both are kept with the notice. They are
 * shown only to admins, tied to the order and never written to the audit log.
 */
export interface ShopCancellationRequest {
  receivedAt: Date
  name: string
  idNumber: string
  reason: string | null
  locale: 'he' | 'en'
}

/** One accepted PayPal refund on an order, partial or full. */
export interface ShopOrderRefund {
  /** PayPal's refund id. */
  refundId: string
  status: string
  /** Amount in ILS returned by PayPal, or the requested amount if omitted. */
  amount: number
  currency: string
  /** The PayPal-Request-Id sent for this attempt. */
  requestId: string
  refundedAt: Date
  byEmail: string | null
}

export type ShopOrderStatus = 'created' | 'capturing' | 'paid' | 'failed'

/**
 * One order document.
 *
 * `referenceId` is ours and unguessable; `paypalOrderId` is PayPal's. Both are
 * unique. Guest checkout is allowed, so `userId` is null unless a signed-in
 * buyer made the purchase. No payment-card data is ever stored.
 */
export interface ShopOrderDoc {
  referenceId: string
  paypalOrderId: string
  paypalCaptureId: string | null
  userId: string | null
  items: ShopOrderItem[]
  /** Sum of the item lines before shipping; absent on older orders. */
  subtotal?: number
  /** The code applied at checkout; absent when no code was used. */
  discount?: ShopOrderDiscount | null
  shipping: number
  total: number
  currency: 'ILS'
  status: ShopOrderStatus
  /** Shirts taken out of stock for this order, released if it expires. */
  stockReserved: number
  /** When the unpaid hold returns to stock; null once paid or released. */
  holdExpiresAt: Date | null
  /** Physical fulfilment after payment; absent on orders stored before it existed. */
  fulfillmentStatus?: ShopFulfillmentStatus
  fulfillmentUpdatedAt?: Date | null
  /** Append-only trail of fulfilment changes; absent on orders stored before it existed. */
  fulfillmentHistory?: ShopFulfillmentEvent[]
  /** Optional carrier and tracking number entered by an admin when shipping. */
  carrier?: string | null
  trackingNumber?: string | null
  /**
   * Set only after the mailer accepted the shipping notification, so a retried
   * save or a page refresh cannot email the buyer twice.
   */
  shippedNotifiedAt?: Date | null
  /**
   * Set only after the mailer accepted the payment receipt, so the browser
   * return and the webhook settling the same order cannot both email it.
   */
  receiptNotifiedAt?: Date | null
  /** The language the buyer checked out in, for the shipping notification. */
  locale?: 'he' | 'en'
  /** PayPal's refund id; set once a full refund is accepted. */
  refundId?: string | null
  /** PayPal's refund state at the time it was accepted, e.g. COMPLETED. */
  refundStatus?: string | null
  /** The refunded amount and currency, copied from PayPal's response. */
  refundAmount?: number | null
  refundCurrency?: string | null
  refundedAt?: Date | null
  /** The admin account that issued the refund. */
  refundedBy?: string | null
  /**
   * Individual accepted refunds, oldest first. Older orders have one full
   * refund recorded only in the fields above; partial orders leave the
   * order-level full-refund fields unset until the cumulative total is reached.
   */
  refunds?: ShopOrderRefund[]
  /** Online cancellation notices for this order, oldest first. */
  cancellationRequests?: ShopCancellationRequest[]
  buyerEmail: string | null
  shippingAddress: ShopShippingAddress | null
  createdAt: Date
  paidAt: Date | null
}

export interface ShopOrderPaidDetails {
  captureId: string
  buyerEmail: string | null
  shippingAddress: ShopShippingAddress | null
  total: number
  currency: string
}
