/**
 * Where a paid order is in the physical fulfilment process.
 *
 * Kept deliberately small: stock is taken at checkout and payment settles the
 * sale, so these three are the states the shop actually acts on. A refund or
 * carrier-tracking integration would add its own concept rather than stretch
 * this list.
 */
export const SHOP_FULFILLMENT_STATUSES = ['unfulfilled', 'packed', 'shipped'] as const

export type ShopFulfillmentStatus = (typeof SHOP_FULFILLMENT_STATUSES)[number]

export const DEFAULT_FULFILLMENT_STATUS: ShopFulfillmentStatus = 'unfulfilled'

export function isShopFulfillmentStatus(value: unknown): value is ShopFulfillmentStatus {
  return (
    typeof value === 'string' &&
    (SHOP_FULFILLMENT_STATUSES as readonly string[]).includes(value)
  )
}

/**
 * How long a paid order may wait unfulfilled before the admin list marks it.
 * One day is urgent, two days is late. Both are display-only: nothing is
 * changed or emailed because of them.
 */
export const ORDER_URGENT_AFTER_MS = 24 * 60 * 60 * 1000
export const ORDER_LATE_AFTER_MS = 48 * 60 * 60 * 1000

export type OrderUrgency = 'normal' | 'urgent' | 'late'

/**
 * The urgency of one order, from its status and how long ago it was paid.
 * Only unfulfilled orders get a level: a packed or shipped order is moving.
 */
export function orderUrgency(
  status: ShopFulfillmentStatus | null | undefined,
  paidAt: string | Date,
  now: number = Date.now(),
): OrderUrgency {
  if ((status ?? DEFAULT_FULFILLMENT_STATUS) !== 'unfulfilled') return 'normal'
  const paid = paidAt instanceof Date ? paidAt.getTime() : Date.parse(paidAt)
  if (!Number.isFinite(paid)) return 'normal'
  const waited = now - paid
  if (waited >= ORDER_LATE_AFTER_MS) return 'late'
  if (waited >= ORDER_URGENT_AFTER_MS) return 'urgent'
  return 'normal'
}

export const MAX_CARRIER_LENGTH = 40
export const MAX_TRACKING_NUMBER_LENGTH = 64

/** The optional shipping fields an admin can save with a status. */
export interface ShopTracking {
  carrier: string | null
  trackingNumber: string | null
}

/**
 * Parses the two optional tracking fields from a form.
 *
 * Empty means "not provided" and becomes null. Anything that is not a short
 * printable string is refused rather than trimmed into something surprising,
 * and keeping control characters and angle brackets out also keeps them out
 * of the shipping email.
 */
export function parseShopTracking(
  carrier: unknown,
  trackingNumber: unknown,
): ShopTracking | null {
  const parse = (value: unknown, maxLength: number): string | null | undefined => {
    if (value === null || value === undefined) return null
    if (typeof value !== 'string') return undefined
    const trimmed = value.trim()
    if (trimmed === '') return null
    if (trimmed.length > maxLength) return undefined
    for (const character of trimmed) {
      const code = character.charCodeAt(0)
      if (code < 0x20 || code === 0x7f || character === '<' || character === '>') {
        return undefined
      }
    }
    return trimmed
  }

  const parsedCarrier = parse(carrier, MAX_CARRIER_LENGTH)
  const parsedTracking = parse(trackingNumber, MAX_TRACKING_NUMBER_LENGTH)
  if (parsedCarrier === undefined || parsedTracking === undefined) return null
  return { carrier: parsedCarrier, trackingNumber: parsedTracking }
}
