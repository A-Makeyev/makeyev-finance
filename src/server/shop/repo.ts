import type { Filter, WithId } from 'mongodb'
import {
  ORDER_LATE_AFTER_MS,
  ORDER_URGENT_AFTER_MS,
  type ShopFulfillmentStatus,
} from '@/features/shop/fulfillment'
import { refundProgress } from '@/features/shop/refund'
import { getDb } from '../auth/mongo'
import type {
  ShopCancellationRequest,
  ShopOrderDoc,
  ShopOrderPaidDetails,
  ShopOrderRefund,
} from './types'
import {
  ADMIN_ORDERS_PAGE_SIZE,
  MAX_ADMIN_ORDER_QUERY_LENGTH,
  MAX_ADMIN_ORDERS_PAGE_SIZE,
} from './orderSearch'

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
        // One refund per order; a retried request must not create a second one.
        await collection.createIndex({ refundId: 1 }, { unique: true, sparse: true })
        // Review eligibility looks up a signed-in buyer's paid order for one
        // design; refunded orders are filtered out by the same query.
        await collection.createIndex({ userId: 1, status: 1, 'items.productId': 1 })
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

export async function claimGuestShopOrders(userId: string, email: string): Promise<number> {
  await ensureIndexes()
  const normalized = email.trim().toLowerCase()
  if (!normalized || !userId) return 0
  const collection = (await getDb()).collection<ShopOrderDoc>(COLLECTION)
  const result = await collection.updateMany(
    { userId: null, buyerEmail: { $regex: new RegExp(`^${escapeRegex(normalized)}$`, 'i') } },
    { $set: { userId } },
  )
  return result.modifiedCount
}

/**
 * The paid, unrefunded order that lets `userId` review `productId`.
 * Guest orders become eligible only after `claimGuestShopOrders` attaches them.
 * Returns only the reference, never buyer or address data.
 */
export async function findReviewableShopOrder(
  userId: string,
  productId: string,
): Promise<{ referenceId: string } | null> {
  await ensureIndexes()
  if (!userId || !productId) return null
  return (await getDb()).collection<ShopOrderDoc>(COLLECTION).findOne(
    {
      userId,
      status: 'paid',
      'items.productId': productId,
      $or: [{ refundId: { $exists: false } }, { refundId: null }],
    },
    { projection: { referenceId: 1, _id: 0 }, sort: { paidAt: -1 } },
  )
}

export async function findShopOrderByReference(
  referenceId: string,
): Promise<WithId<ShopOrderDoc> | null> {
  await ensureIndexes()
  const db = await getDb()
  return db.collection<ShopOrderDoc>(COLLECTION).findOne({ referenceId })
}

/**
 * An unpaid order older than this is worth asking PayPal about. A hold lasts an
 * hour, so this catches an order whose return page and webhook were both lost
 * before its stock is released as abandoned.
 */
export const STALE_UNPAID_ORDER_MS = 30 * 60 * 1000

/**
 * Created or capturing orders whose hold expired, or which have been waiting
 * long enough that a missed webhook is more likely than a slow buyer. Paid and
 * failed orders are excluded: only money that PayPal may already have taken
 * needs a second look.
 */
export async function listStaleUnpaidOrders(
  now = Date.now(),
  limit = 50,
): Promise<WithId<ShopOrderDoc>[]> {
  await ensureIndexes()
  const match: Filter<ShopOrderDoc> = {
    status: { $in: ['created', 'capturing'] },
    $or: [
      { holdExpiresAt: { $lte: new Date(now) } },
      { createdAt: { $lte: new Date(now - STALE_UNPAID_ORDER_MS) } },
    ],
  }
  return (await getDb())
    .collection<ShopOrderDoc>(COLLECTION)
    .find(match)
    .sort({ createdAt: 1 })
    .limit(Math.min(200, Math.max(1, limit)))
    .toArray()
}

export interface ShopOrderSearchOptions {
  /** Order reference or buyer email, matched case-insensitively. */
  query?: string
  /** `null` or omitted means every fulfilment status. */
  status?: ShopFulfillmentStatus | null
  page?: number
  pageSize?: number
}

export interface ShopOrderSearchPage {
  orders: WithId<ShopOrderDoc>[]
  total: number
  page: number
  pageSize: number
}

/** Makes a user query a literal substring, never a regular expression. */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Paid orders for the admin fulfilment view, newest payment first, with the
 * search, status filter and pagination the admin page offers.
 *
 * Only paid orders are ever returned. Orders stored before fulfilment existed
 * have no status field and count as unfulfilled, which is how the page has
 * always displayed them. A query is matched as a literal substring against our
 * reference and the buyer's email, so a buyer can never be found by another
 * order's data and a regex character cannot widen the search.
 */
export async function searchPaidShopOrders(
  options: ShopOrderSearchOptions = {},
): Promise<ShopOrderSearchPage> {
  await ensureIndexes()
  const pageSize = Math.min(
    MAX_ADMIN_ORDERS_PAGE_SIZE,
    Math.max(1, Math.trunc(options.pageSize ?? ADMIN_ORDERS_PAGE_SIZE)),
  )
  const page = Math.max(1, Math.trunc(options.page ?? 1))
  const conditions: Filter<ShopOrderDoc>[] = [{ status: 'paid' }]

  const query = (options.query ?? '').trim().slice(0, MAX_ADMIN_ORDER_QUERY_LENGTH)
  if (query !== '') {
    const pattern = new RegExp(escapeRegex(query), 'i')
    conditions.push({ $or: [{ referenceId: pattern }, { buyerEmail: pattern }] })
  }
  if (options.status === 'unfulfilled') {
    conditions.push({
      $or: [{ fulfillmentStatus: 'unfulfilled' }, { fulfillmentStatus: { $exists: false } }],
    })
  } else if (options.status) {
    conditions.push({ fulfillmentStatus: options.status })
  }

  const match: Filter<ShopOrderDoc> = { $and: conditions }
  const collection = (await getDb()).collection<ShopOrderDoc>(COLLECTION)
  const total = await collection.countDocuments(match)
  // Clamp a stale page (a link to page 9 after orders were removed) to the
  // last real page instead of rendering an empty list and a false page number.
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const resolvedPage = Math.min(page, pages)
  // Orders that have waited at least a day unfulfilled come first, then the
  // rest newest first. The sort runs in the database because the list is
  // paged: sorting only the current page would move a card between pages.
  const nowMs = Date.now()
  const urgentSince = new Date(nowMs - ORDER_URGENT_AFTER_MS)
  const lateSince = new Date(nowMs - ORDER_LATE_AFTER_MS)
  const pending = {
    $or: [
      { $eq: ['$fulfillmentStatus', 'unfulfilled'] },
      { $eq: [{ $type: '$fulfillmentStatus' }, 'missing'] },
    ],
  }
  const orders = await collection
    .aggregate<WithId<ShopOrderDoc>>([
      { $match: match },
      {
        $addFields: {
          _urgent: {
            $switch: {
              branches: [
                { case: { $and: [pending, { $lte: ['$paidAt', lateSince] }] }, then: 2 },
                { case: { $and: [pending, { $lte: ['$paidAt', urgentSince] }] }, then: 1 },
              ],
              default: 0,
            },
          },
        },
      },
      { $sort: { _urgent: -1, paidAt: -1, createdAt: -1 } },
      { $skip: (resolvedPage - 1) * pageSize },
      { $limit: pageSize },
      { $project: { _urgent: 0 } },
    ])
    .toArray()
  return { orders, total, page: resolvedPage, pageSize }
}

/**
 * Units sold per design across all paid orders, keyed by product slug. Used to
 * pick the shop hero: the most bought design leads, so the featured slot is a
 * fact about buyers rather than a manual flag. Refunds do not remove a sale
 * from this count; the shirt was still shipped.
 */
export async function getShopSoldUnitsByProduct(since?: Date): Promise<Record<string, number>> {
  await ensureIndexes()
  const match: Record<string, unknown> = { status: 'paid' }
  if (since instanceof Date && Number.isFinite(since.getTime())) {
    match.paidAt = { $gte: since }
  }
  const rows = await (await getDb())
    .collection<ShopOrderDoc>(COLLECTION)
    .aggregate<{ _id: string; units: number }>([
      { $match: match },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.productId',
          units: { $sum: '$items.quantity' },
        },
      },
    ])
    .toArray()
  const sold: Record<string, number> = {}
  for (const row of rows) {
    if (typeof row._id === 'string' && Number.isFinite(row.units)) sold[row._id] = row.units
  }
  return sold
}

export interface ShopOrderStats {
  /** Paid orders in the window, and their gross revenue in ILS. */
  orders: number
  revenue: number
  averageOrderValue: number
  /** Counts by fulfilment status. */
  statusCounts: Record<ShopFulfillmentStatus, number>
  /** Paid orders and revenue per UTC day, oldest first. */
  daily: Array<{ day: string; orders: number; revenue: number }>
}

function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/**
 * The order-side half of the admin dashboard: revenue, order count, average
 * order value, a status split and a per-day series. Only aggregates leave this
 * function; no buyer, address or reference is returned.
 */
export async function getShopOrderStats(
  since: string,
  until: string,
): Promise<ShopOrderStats> {
  await ensureIndexes()
  const start = new Date(`${since}T00:00:00.000Z`)
  const end = new Date(`${until}T23:59:59.999Z`)
  const orders = await (await getDb())
    .collection<ShopOrderDoc>(COLLECTION)
    .find({ status: 'paid', paidAt: { $gte: start, $lte: end } })
    .project<{ total: number; paidAt: Date; fulfillmentStatus?: ShopFulfillmentStatus }>({
      total: 1,
      paidAt: 1,
      fulfillmentStatus: 1,
    })
    .toArray()

  const statusCounts: Record<ShopFulfillmentStatus, number> = {
    unfulfilled: 0,
    packed: 0,
    shipped: 0,
  }
  const byDay = new Map<string, { orders: number; revenue: number }>()
  let revenue = 0
  for (const order of orders) {
    const total = Number.isFinite(order.total) ? order.total : 0
    revenue += total
    const status = order.fulfillmentStatus ?? 'unfulfilled'
    statusCounts[status] += 1
    const day = utcDay(order.paidAt)
    const bucket = byDay.get(day) ?? { orders: 0, revenue: 0 }
    bucket.orders += 1
    bucket.revenue += total
    byDay.set(day, bucket)
  }

  // Emit every day in the window so a chart has an unbroken axis.
  const daily: ShopOrderStats['daily'] = []
  const cursor = new Date(`${since}T00:00:00.000Z`)
  const last = new Date(`${until}T00:00:00.000Z`)
  while (cursor.getTime() <= last.getTime() && daily.length < 400) {
    const day = utcDay(cursor)
    const bucket = byDay.get(day) ?? { orders: 0, revenue: 0 }
    daily.push({ day, ...bucket })
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  return {
    orders: orders.length,
    revenue,
    averageOrderValue: orders.length === 0 ? 0 : revenue / orders.length,
    statusCounts,
    daily,
  }
}

/**
 * A bounded paid-order list, kept for callers that do not need paging. The cap
 * is far above a small shop's weekly volume.
 */
export async function listPaidShopOrders(limit = 100): Promise<WithId<ShopOrderDoc>[]> {
  const { orders } = await searchPaidShopOrders({ pageSize: limit })
  return orders
}

/**
 * The paid orders of one signed-in buyer, newest first. Every caller passes the
 * id from the session, so this never reads another buyer's orders.
 */
export async function listBuyerPaidShopOrders(
  userId: string,
  limit = 200,
): Promise<WithId<ShopOrderDoc>[]> {
  if (!userId) return []
  await ensureIndexes()
  const capped = Math.min(Math.max(1, Math.trunc(limit)), 500)
  return (await getDb())
    .collection<ShopOrderDoc>(COLLECTION)
    .find({ userId, status: 'paid' })
    .sort({ paidAt: -1, createdAt: -1 })
    .limit(capped)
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
 * Appends one online cancellation notice to a PAID order that is not refunded.
 *
 * The notice is stored on the order so it shares the order's admin access and
 * retention. Returns false when no matching order exists, so a forged or stale
 * reference cannot attach a notice.
 */
export async function addShopCancellationRequest(
  referenceId: string,
  notice: ShopCancellationRequest,
): Promise<boolean> {
  await ensureIndexes()
  const result = await (await getDb()).collection<ShopOrderDoc>(COLLECTION).updateOne(
    {
      referenceId,
      status: 'paid',
      $or: [{ refundId: { $exists: false } }, { refundId: null }],
    },
    { $push: { cancellationRequests: notice } },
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
 * Records that the payment receipt was accepted for this order. Only a paid
 * order can be marked, and the timestamp is what makes a repeated settlement
 * or a webhook racing the browser return a no-op.
 */
export async function markShopOrderReceiptNotified(referenceId: string): Promise<boolean> {
  await ensureIndexes()
  const db = await getDb()
  const result = await db.collection<ShopOrderDoc>(COLLECTION).updateOne(
    { referenceId, status: 'paid' },
    { $set: { receiptNotifiedAt: new Date() } },
  )
  return result.matchedCount > 0
}

/**
 * Marks a created order paid. Repeating the call is safe: once paid, the stored
 * capture details are kept and the existing document is returned. A stale or
 * mismatched amount is refused by the caller before this point.
 */
export interface ShopRefundUpdate {
  refundId: string
  status: string
  amount: number
  currency: string
  requestId: string
  /** The admin who issued the refund; stored for the record. */
  byEmail: string | null
}

export interface ShopRefundRecordResult {
  /** False when the order is missing or not paid. */
  ok: boolean
  fullyRefunded: boolean
  /** True when the same attempt or refund id was already recorded. */
  alreadyRecorded: boolean
}

/**
 * Appends an accepted refund to a paid order, once per attempt or refund id.
 *
 * The update is atomic on the order document, so two admins (or a double
 * click with the same request id) cannot record the same refund twice. When
 * the cumulative recorded amount reaches the order total, the legacy
 * order-level refund fields are filled atomically once, which also marks the
 * order fully refunded for review eligibility and cancellation checks.
 */
export async function recordShopOrderRefund(
  referenceId: string,
  refund: ShopRefundUpdate,
): Promise<ShopRefundRecordResult> {
  await ensureIndexes()
  const collection = (await getDb()).collection<ShopOrderDoc>(COLLECTION)
  const at = new Date()
  const record: ShopOrderRefund = {
    refundId: refund.refundId,
    status: refund.status,
    amount: refund.amount,
    currency: refund.currency,
    requestId: refund.requestId,
    refundedAt: at,
    byEmail: refund.byEmail,
  }
  const pushed = await collection.updateOne(
    {
      referenceId,
      status: 'paid',
      $and: [
        { $or: [{ refundId: { $exists: false } }, { refundId: null }] },
        { 'refunds.requestId': { $ne: refund.requestId } },
        { 'refunds.refundId': { $ne: refund.refundId } },
      ],
    },
    { $push: { refunds: record } },
  )
  if (pushed.matchedCount > 0) {
    const updated = await collection.findOne({ referenceId })
    const progress = refundProgress(updated?.total ?? 0, updated?.refunds ?? [])
    if (progress.fullyRefunded) {
      await collection.updateOne(
        {
          referenceId,
          status: 'paid',
          $or: [{ refundId: { $exists: false } }, { refundId: null }],
        },
        {
          $set: {
            refundId: refund.refundId,
            refundStatus: refund.status,
            refundAmount: progress.refunded,
            refundCurrency: refund.currency,
            refundedAt: at,
            refundedBy: refund.byEmail,
          },
        },
      )
    }
    return {
      ok: true,
      fullyRefunded: progress.fullyRefunded,
      alreadyRecorded: false,
    }
  }

  const existing = await collection.findOne({ referenceId })
  if (!existing || existing.status !== 'paid') {
    return { ok: false, fullyRefunded: false, alreadyRecorded: false }
  }
  const duplicate = (existing.refunds ?? []).some(
    (entry) => entry.requestId === refund.requestId || entry.refundId === refund.refundId,
  )
  const alreadyFull = Boolean(existing.refundId)
  return {
    ok: duplicate || alreadyFull,
    fullyRefunded:
      alreadyFull || refundProgress(existing.total, existing.refunds ?? []).fullyRefunded,
    alreadyRecorded: duplicate,
  }
}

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
