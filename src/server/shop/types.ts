import type { ShopFulfillmentStatus } from '@/features/shop/fulfillment'
import type { ShopSize } from '@/features/shop/product'

/** One purchased design in one size, at the price stored with the order. */
export interface ShopOrderItem {
  productId: string
  size: ShopSize
  quantity: number
  unitPrice: number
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
