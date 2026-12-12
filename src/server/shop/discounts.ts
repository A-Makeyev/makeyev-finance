import { MongoServerError, ObjectId, type WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import {
  normalizeShopDiscountCode,
  shopDiscountFailure,
  type ShopDiscountFailure,
  type ShopDiscountKind,
} from '@/features/shop/discount'
import type { ShopDiscountDoc } from './types'

/**
 * Discount-code storage and redemption.
 *
 * A code holds its own counters so the total cap is enforced by a single atomic
 * update, even when two checkouts race. Redemption rows are the ledger: each
 * row belongs to one order, is reserved when the order is created, and is
 * released when the order is abandoned, which also gives the counter back.
 * Per-user limits use one counter row per code and user, guarded the same way.
 *
 * Nothing here trusts a code the browser sent as valid: the order endpoint
 * looks the document up and recomputes the totals before charging.
 */

const CODES = 'shop_discount_codes'
const REDEMPTIONS = 'shop_discount_redemptions'
const USER_COUNTS = 'shop_discount_user_counts'

const MAX_LISTED_CODES = 200

export interface ShopDiscountRedemptionDoc {
  codeId: ObjectId
  /** Our unguessable order reference; unique, so one hold per order. */
  orderId: string
  userId: string | null
  reservedAt: Date
  releasedAt: Date | null
}

interface ShopDiscountUserCountDoc {
  codeId: ObjectId
  userId: string
  count: number
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        await db
          .collection<ShopDiscountDoc>(CODES)
          .createIndex({ code: 1 }, { unique: true })
        await db
          .collection<ShopDiscountRedemptionDoc>(REDEMPTIONS)
          .createIndex({ orderId: 1 }, { unique: true })
        await db
          .collection<ShopDiscountRedemptionDoc>(REDEMPTIONS)
          .createIndex({ codeId: 1, userId: 1 })
        await db
          .collection<ShopDiscountUserCountDoc>(USER_COUNTS)
          .createIndex({ codeId: 1, userId: 1 }, { unique: true })
      })
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

function toRule(doc: ShopDiscountDoc) {
  return {
    kind: doc.kind,
    value: doc.value,
    minSubtotalAgorot: doc.minSubtotalAgorot,
    ...(doc.productIds == null ? {} : { productIds: doc.productIds }),
  }
}

/** A code document by its normalized code, or null. */
export async function getShopDiscount(code: unknown): Promise<WithId<ShopDiscountDoc> | null> {
  const normalized = normalizeShopDiscountCode(code)
  if (!normalized) return null
  await ensureIndexes()
  return (await getDb())
    .collection<ShopDiscountDoc>(CODES)
    .findOne({ code: normalized })
}

/**
 * The rule for a code that may be used with this subtotal right now, or the
 * reason it cannot. Amounts are converted to ILS only at this boundary.
 * `eligibleSubtotal` is the part of the cart the code may discount: the whole
 * subtotal for an unscoped code, only the assigned lines for a scoped one.
 */
export function evaluateShopDiscount(
  doc: ShopDiscountDoc,
  subtotal: number,
  now: Date = new Date(),
  eligibleSubtotal: number = subtotal,
): { ok: true; rule: ReturnType<typeof toRule> } | { ok: false; reason: ShopDiscountFailure } {
  const rule = toRule(doc)
  const failure = shopDiscountFailure(
    {
      ...rule,
      active: doc.active,
      startsAt: doc.startsAt ?? null,
      endsAt: doc.endsAt ?? null,
    },
    subtotal,
    now,
    eligibleSubtotal,
  )
  return failure ? { ok: false, reason: failure } : { ok: true, rule }
}

export type ReserveDiscountResult =
  | 'reserved'
  | 'not_found'
  | 'inactive'
  | 'not_started'
  | 'expired'
  | 'min_subtotal'
  | 'not_applicable'
  | 'invalid'
  | 'exhausted'
  | 'per_user_limit'

/**
 * Reserves one redemption for an order. Idempotent for the same order id: a
 * retried create or a capture of an expired hold finds its own active row.
 *
 * `subtotal` is the cart subtotal the order will charge, so the minimum-spend
 * check and the total cap are decided against the same figures the buyer saw.
 */
export async function reserveShopDiscount(input: {
  doc: WithId<ShopDiscountDoc>
  orderId: string
  userId: string | null
  subtotal: number
  /** The part of the subtotal a scoped code may discount; defaults to all. */
  eligibleSubtotal?: number
  now?: Date
}): Promise<ReserveDiscountResult> {
  const { doc, orderId, userId, subtotal } = input
  await ensureIndexes()
  const db = await getDb()
  const redemptions = db.collection<ShopDiscountRedemptionDoc>(REDEMPTIONS)
  const codes = db.collection<ShopDiscountDoc>(CODES)
  const userCounts = db.collection<ShopDiscountUserCountDoc>(USER_COUNTS)

  const evaluation = evaluateShopDiscount(
    doc,
    subtotal,
    input.now ?? new Date(),
    input.eligibleSubtotal ?? subtotal,
  )
  if (!evaluation.ok) return evaluation.reason

  const existing = await redemptions.findOne({ orderId })
  if (existing && existing.releasedAt === null) return 'reserved'

  let userCountTaken = false
  if (userId && doc.perUserLimit !== null) {
    try {
      await userCounts.updateOne(
        { codeId: doc._id, userId, count: { $lt: doc.perUserLimit } },
        { $inc: { count: 1 } },
        { upsert: true },
      )
      userCountTaken = true
    } catch (error) {
      // The upsert raced a concurrent first use and the unique (codeId, userId)
      // index rejected the second insert. Retry against the row the winner
      // created: the limit may still have room.
      if (error instanceof MongoServerError && error.code === 11000) {
        const retried = await userCounts.updateOne(
          { codeId: doc._id, userId, count: { $lt: doc.perUserLimit } },
          { $inc: { count: 1 } },
        )
        if (retried.modifiedCount !== 1) return 'per_user_limit'
        userCountTaken = true
      } else {
        throw error
      }
    }
  }

  async function giveBackUserCount(): Promise<void> {
    if (!userCountTaken) return
    await userCounts.updateOne(
      { codeId: doc._id, userId: userId as string, count: { $gt: 0 } },
      { $inc: { count: -1 } },
    )
    await userCounts.deleteOne({ codeId: doc._id, userId: userId as string, count: { $lte: 0 } })
  }

  const totalFilter =
    doc.maxRedemptions === null
      ? { _id: doc._id }
      : {
          _id: doc._id,
          $expr: { $lt: [{ $ifNull: ['$redeemedCount', 0] }, doc.maxRedemptions] },
        }
  const reserved = await codes.findOneAndUpdate(
    totalFilter,
    { $inc: { redeemedCount: 1 } },
    { returnDocument: 'after' },
  )
  if (!reserved) {
    await giveBackUserCount()
    return 'exhausted'
  }

  const now = new Date()
  if (existing) {
    const reopened = await redemptions.updateOne(
      { _id: existing._id, releasedAt: { $ne: null } },
      { $set: { releasedAt: null, reservedAt: now } },
    )
    if (reopened.modifiedCount !== 1) {
      // Another request already reopened it; our increment is a duplicate.
      await codes.updateOne({ _id: doc._id, redeemedCount: { $gt: 0 } }, { $inc: { redeemedCount: -1 } })
      await giveBackUserCount()
      return 'reserved'
    }
    return 'reserved'
  }

  try {
    await redemptions.insertOne({
      codeId: doc._id,
      orderId,
      userId,
      reservedAt: now,
      releasedAt: null,
    })
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      // The order id was inserted by a concurrent request for the same order.
      await codes.updateOne({ _id: doc._id, redeemedCount: { $gt: 0 } }, { $inc: { redeemedCount: -1 } })
      await giveBackUserCount()
      return 'reserved'
    }
    await codes.updateOne({ _id: doc._id, redeemedCount: { $gt: 0 } }, { $inc: { redeemedCount: -1 } })
    await giveBackUserCount()
    throw error
  }

  return 'reserved'
}

/**
 * Gives a reservation back once, when its order is abandoned. Repeating the
 * call is harmless: only the request that closes the row decrements counters.
 */
export async function releaseShopDiscount(orderId: string): Promise<boolean> {
  await ensureIndexes()
  const db = await getDb()
  const redemptions = db.collection<ShopDiscountRedemptionDoc>(REDEMPTIONS)
  const closing = await redemptions.findOneAndUpdate(
    { orderId, releasedAt: null },
    { $set: { releasedAt: new Date() } },
    { returnDocument: 'after' },
  )
  if (!closing) return false

  await db
    .collection<ShopDiscountDoc>(CODES)
    .updateOne({ _id: closing.codeId, redeemedCount: { $gt: 0 } }, { $inc: { redeemedCount: -1 } })

  if (closing.userId) {
    const userCounts = db.collection<ShopDiscountUserCountDoc>(USER_COUNTS)
    await userCounts.updateOne(
      { codeId: closing.codeId, userId: closing.userId, count: { $gt: 0 } },
      { $inc: { count: -1 } },
    )
    await userCounts.deleteOne({ codeId: closing.codeId, userId: closing.userId, count: { $lte: 0 } })
  }
  return true
}

/** Every code for the admin list, newest first. */
export async function listShopDiscounts(): Promise<WithId<ShopDiscountDoc>[]> {
  await ensureIndexes()
  return (await getDb())
    .collection<ShopDiscountDoc>(CODES)
    .find({})
    .sort({ createdAt: -1 })
    .limit(MAX_LISTED_CODES)
    .toArray()
}

export interface CreateShopDiscountInput {
  code: string
  kind: ShopDiscountKind
  value: number
  minSubtotalAgorot: number
  /** Assigned product slugs; omit or null for every product. */
  productIds?: string[] | null
  startsAt: Date | null
  endsAt: Date | null
  maxRedemptions: number | null
  perUserLimit: number | null
  createdBy: string | null
}

export async function createShopDiscount(
  input: CreateShopDiscountInput,
): Promise<WithId<ShopDiscountDoc>> {
  await ensureIndexes()
  const doc: ShopDiscountDoc = {
    code: input.code,
    kind: input.kind,
    value: input.value,
    minSubtotalAgorot: input.minSubtotalAgorot,
    ...(input.productIds == null ? {} : { productIds: input.productIds }),
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    maxRedemptions: input.maxRedemptions,
    perUserLimit: input.perUserLimit,
    active: true,
    redeemedCount: 0,
    createdAt: new Date(),
    createdBy: input.createdBy,
  }
  const result = await (await getDb()).collection<ShopDiscountDoc>(CODES).insertOne(doc)
  return { ...doc, _id: result.insertedId }
}

/**
 * Makes one product's coupon assignments match the checkbox list an admin
 * submitted. Unscoped codes already cover every product and are left alone; a
 * scoped code gains or loses this slug. Removing the last assignment leaves an
 * empty list, which the checkout treats as a code that applies to nothing
 * rather than quietly widening it to every product.
 */
export async function syncProductDiscounts(
  productSlug: string,
  selectedIds: readonly string[],
): Promise<void> {
  await ensureIndexes()
  const codes = (await getDb()).collection<ShopDiscountDoc>(CODES)
  const docs = await codes.find({ productIds: { $exists: true } }).toArray()
  const selected = new Set(selectedIds)
  const operations = docs.flatMap((doc) => {
    const ids = doc.productIds
    if (!Array.isArray(ids)) return []
    const has = ids.includes(productSlug)
    const want = selected.has(doc._id.toHexString())
    if (has === want) return []
    const next = want ? [...ids, productSlug] : ids.filter((id) => id !== productSlug)
    return [
      {
        updateOne: {
          filter: { _id: doc._id },
          update: { $set: { productIds: next } },
        },
      },
    ]
  })
  if (operations.length > 0) await codes.bulkWrite(operations)
}

/** Pauses or resumes a code. Returns false when the id is not a real code. */
export async function setShopDiscountActive(id: string, active: boolean): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const result = await (await getDb())
    .collection<ShopDiscountDoc>(CODES)
    .updateOne({ _id: new ObjectId(id) }, { $set: { active } })
  return result.matchedCount > 0
}

/**
 * Removes a code permanently. The reservation ledger keeps its rows so past
 * orders still explain which code they used; only the code itself goes away.
 * Returns false when the id is not a real code.
 */
export async function deleteShopDiscount(id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const result = await (await getDb())
    .collection<ShopDiscountDoc>(CODES)
    .deleteOne({ _id: new ObjectId(id) })
  return result.deletedCount > 0
}
