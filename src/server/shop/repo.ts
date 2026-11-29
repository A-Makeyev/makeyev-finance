import type { WithId } from 'mongodb'
import type { ShopFulfillmentStatus } from '@/features/shop/fulfillment'
import { getDb } from '../auth/mongo'
import type { ShopOrderDoc, ShopOrderPaidDetails } from './types'

/**
 * Mongo access for shop orders.
 *
 * Guest checkout is allowed, so there is no owner scope here: orders are read
 * only by their unguessable reference / PayPal id and are never listed through
 * a public route. If a signed-in buyer places the order, `userId` records it
 * for reconciliation, but no route exposes one buyer's order to another.
 */

const COLLECTION = 'shop_orders'

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        const collection = db.collection<ShopOrderDoc>(COLLECTION)
        await collection.createIndex({ referenceId: 1 }, { unique: true })
        await collection.createIndex({ paypalOrderId: 1 }, { unique: true })
        await collection.createIndex({ createdAt: -1 })
        // The admin fulfilment list reads paid orders newest-first.
        await collection.createIndex({ status: 1, paidAt: -1 })
      })
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

export async function insertShopOrder(order: ShopOrderDoc): Promise<void> {
  await ensureIndexes()
  const db = await getDb()
  await db.collection<ShopOrderDoc>(COLLECTION).insertOne(order)
}

export async function findShopOrderByPaypalId(
  paypalOrderId: string,
): Promise<WithId<ShopOrderDoc> | null> {
  await ensureIndexes()
  const db = await getDb()
  return db.collection<ShopOrderDoc>(COLLECTION).findOne({ paypalOrderId })
}

export async function findShopOrderByReference(
  referenceId: string,
): Promise<WithId<ShopOrderDoc> | null> {
  await ensureIndexes()
  const db = await getDb()
  return db.collection<ShopOrderDoc>(COLLECTION).findOne({ referenceId })
}

/**
 * Paid orders for the admin fulfilment view, newest payment first. Bounded so
 * a route cannot accidentally load the whole order history; the cap is far
 * above a small shop's weekly volume and is stated on the page.
 */
export async function listPaidShopOrders(limit = 100): Promise<WithId<ShopOrderDoc>[]> {
  await ensureIndexes()
  const db = await getDb()
  return db
    .collection<ShopOrderDoc>(COLLECTION)
    .find({ status: 'paid' })
    .sort({ paidAt: -1, createdAt: -1 })
    .limit(limit)
    .toArray()
}

export interface ShopFulfillmentUpdate {
  status: ShopFulfillmentStatus
  carrier: string | null
  trackingNumber: string | null
  /** The admin who saved the change; stored with the history entry. */
  byEmail: string | null
}

/**
 * Sets the physical fulfilment status of a PAID order only, and appends the
 * change to the order's trail. Returns false for a missing or unpaid order, so
 * an action can never mark a failed attempt or an in-flight capture as shipped.
 */
export async function setShopOrderFulfillment(
  referenceId: string,
  update: ShopFulfillmentUpdate,
): Promise<boolean> {
  await ensureIndexes()
  const db = await getDb()
  const at = new Date()
  const result = await db.collection<ShopOrderDoc>(COLLECTION).updateOne(
    { referenceId, status: 'paid' },
    {
      $set: {
        fulfillmentStatus: update.status,
        fulfillmentUpdatedAt: at,
        carrier: update.carrier,
        trackingNumber: update.trackingNumber,
      },
      $push: {
        fulfillmentHistory: { status: update.status, at, byEmail: update.byEmail },
      },
    },
  )
  return result.matchedCount > 0
}

/**
 * Records that the shipping notification was accepted for this order. Only a
 * paid order can be marked, and the timestamp is what makes a resend or a
 * repeated save idempotent.
 */
export async function markShopOrderShippedNotified(referenceId: string): Promise<boolean> {
  await ensureIndexes()
  const db = await getDb()
  const result = await db.collection<ShopOrderDoc>(COLLECTION).updateOne(
    { referenceId, status: 'paid' },
    { $set: { shippedNotifiedAt: new Date() } },
  )
  return result.matchedCount > 0
}

/**
 * Marks a created order paid. Repeating the call is safe: once paid, the stored
 * capture details are kept and the existing document is returned. A stale or
 * mismatched amount is refused by the caller before this point.
 */
export async function markShopOrderPaid(
  referenceId: string,
  details: ShopOrderPaidDetails,
): Promise<WithId<ShopOrderDoc> | null> {
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<ShopOrderDoc>(COLLECTION)

  await collection.updateOne(
    { referenceId, status: { $ne: 'paid' } },
    {
      $set: {
        status: 'paid',
        paypalCaptureId: details.captureId,
        buyerEmail: details.buyerEmail,
        shippingAddress: details.shippingAddress,
        paidAt: new Date(),
        holdExpiresAt: null,
      },
    },
  )
  return collection.findOne({ referenceId })
}
