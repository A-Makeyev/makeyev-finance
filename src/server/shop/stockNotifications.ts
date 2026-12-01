import { randomUUID } from 'node:crypto'
import type { WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { EMAIL_REGEX } from '@/features/contact/validation'
import { SHOP_SIZES, type ShopSize } from '@/features/shop/product'

/**
 * Back-in-stock email alerts.
 *
 * Double opt-in: submitting the wishlist form stores a PENDING row and sends a
 * confirmation link. Only WAITING rows are emailed when a size is restocked,
 * so a forged form cannot subscribe somebody else's address. Every row has an
 * unsubscribe token, and both tokens are unguessable. Rows hold the minimum:
 * address, design, size, locale, consent time and status. No account, IP or
 * browser id is stored.
 */

const COLLECTION = 'shop_stock_notifications'

export const CONFIRM_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000

export type StockNotificationStatus =
  | 'pending'
  | 'waiting'
  | 'notifying'
  | 'notified'
  | 'unsubscribed'

export interface StockNotificationDoc {
  email: string
  productId: string
  size: ShopSize
  locale: 'he' | 'en'
  status: StockNotificationStatus
  consentAt: Date
  createdAt: Date
  updatedAt: Date
  confirmToken: string
  confirmTokenExpiresAt: Date
  unsubscribeToken: string
  confirmedAt: Date | null
  notifiedAt: Date | null
  unsubscribedAt: Date | null
  notifyingAt?: Date | null
}

export interface StockNotificationInput {
  email: string
  productId: string
  size: ShopSize
  locale: 'he' | 'en'
}

/** Lowercases and validates an address; null means it cannot be stored. */
export function normalizeStockEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const email = raw.trim().toLowerCase()
  if (email.length === 0 || email.length > 254) return null
  return EMAIL_REGEX.test(email) ? email : null
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        const collection = db.collection<StockNotificationDoc>(COLLECTION)
        await collection.createIndex(
          { email: 1, productId: 1, size: 1 },
          { unique: true },
        )
        await collection.createIndex({ status: 1, size: 1 })
        await collection.createIndex({ confirmToken: 1 }, { unique: true })
        await collection.createIndex({ unsubscribeToken: 1 }, { unique: true })
      })
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

export interface StockSubscription {
  confirmToken: string
  unsubscribeToken: string
}

/**
 * Creates or refreshes a pending subscription. Re-submitting rotates the
 * confirmation token and starts consent again; an existing unsubscribe token
 * is kept so an old unsubscribe link still works.
 */
export async function subscribeToStockNotifications(
  input: StockNotificationInput,
  now: number = Date.now(),
): Promise<StockSubscription> {
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<StockNotificationDoc>(COLLECTION)
  const email = normalizeStockEmail(input.email)
  if (!email) throw new Error('[shop] invalid stock notification email')

  const existing = await collection.findOne({
    email,
    productId: input.productId,
    size: input.size,
  })
  const confirmToken = randomUUID()
  const unsubscribeToken = existing?.unsubscribeToken ?? randomUUID()
  const at = new Date(now)
  const update = {
    $set: {
      email,
      productId: input.productId,
      size: input.size,
      locale: input.locale,
      status: 'pending' as const,
      consentAt: at,
      updatedAt: at,
      confirmToken,
      confirmTokenExpiresAt: new Date(now + CONFIRM_TOKEN_TTL_MS),
      unsubscribeToken,
      confirmedAt: null,
      notifiedAt: null,
      unsubscribedAt: null,
      notifyingAt: null,
    },
    $setOnInsert: { createdAt: at },
  }

  try {
    await collection.updateOne(
      { email, productId: input.productId, size: input.size },
      update,
      { upsert: true },
    )
  } catch (error) {
    // Two first-time submissions can race the unique index. The second one is
    // an update, which is safe to retry.
    const code = (error as { code?: number }).code
    if (code !== 11000) throw error
    await collection.updateOne(
      { email, productId: input.productId, size: input.size },
      update,
    )
  }

  return { confirmToken, unsubscribeToken }
}

export interface ConfirmStockResult {
  ok: boolean
  locale: 'he' | 'en' | null
}

/** Confirms a pending alert. Repeated clicks on a valid token are idempotent. */
export async function confirmStockNotification(
  token: string,
  now: number = Date.now(),
): Promise<ConfirmStockResult> {
  if (typeof token !== 'string' || token.length === 0) return { ok: false, locale: null }
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<StockNotificationDoc>(COLLECTION)
  const doc = await collection.findOne({ confirmToken: token })
  if (!doc) return { ok: false, locale: null }
  if (doc.status === 'unsubscribed') return { ok: false, locale: doc.locale }
  if (doc.status === 'pending' && doc.confirmTokenExpiresAt.getTime() <= now) {
    return { ok: false, locale: doc.locale }
  }
  if (doc.status === 'pending') {
    await collection.updateOne(
      { _id: doc._id, status: 'pending' },
      {
        $set: {
          status: 'waiting',
          confirmedAt: new Date(now),
          updatedAt: new Date(now),
        },
      },
    )
  }
  return { ok: true, locale: doc.locale }
}

/** Unsubscribes by its own token. Unknown or already-unsubscribed tokens are no-ops. */
export async function unsubscribeStockNotifications(
  token: string,
  now: number = Date.now(),
): Promise<'he' | 'en' | null> {
  if (typeof token !== 'string' || token.length === 0) return null
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<StockNotificationDoc>(COLLECTION)
  const doc = await collection.findOne({ unsubscribeToken: token })
  if (!doc) return null
  if (doc.status !== 'unsubscribed') {
    await collection.updateOne(
      { _id: doc._id, status: { $ne: 'unsubscribed' } },
      {
        $set: {
          status: 'unsubscribed',
          unsubscribedAt: new Date(now),
          updatedAt: new Date(now),
          notifyingAt: null,
        },
      },
    )
  }
  return doc.locale
}

/**
 * Sizes that currently have a confirmed watcher, in catalogue order. The cron
 * sweep checks live stock before mailing, so a waiting row alone is not enough.
 * A crashed `notifying` claim is included so an interrupted send is retried.
 */
export async function listWaitingStockNotificationSizes(
  now: number = Date.now(),
  limit: number = 5,
): Promise<ShopSize[]> {
  await ensureIndexes()
  const db = await getDb()
  const staleBefore = new Date(now - 15 * 60 * 1000)
  const docs = await db
    .collection<StockNotificationDoc>(COLLECTION)
    .find(
      {
        $or: [
          { status: 'waiting' },
          { status: 'notifying', notifyingAt: { $lte: staleBefore } },
        ],
      },
      { projection: { size: 1 } },
    )
    .limit(100)
    .toArray()
  return SHOP_SIZES.filter((size) => docs.some((doc) => doc.size === size)).slice(
    0,
    Math.max(1, limit),
  )
}

/**
 * Claims up to `limit` waiting alerts for a size. A claim is a lock: two
 * concurrent restocks cannot both email the same row. A claim older than 15
 * minutes is considered crashed and may be retried.
 */
export async function claimStockNotifications(
  size: ShopSize,
  now: number = Date.now(),
  limit: number = 50,
): Promise<WithId<StockNotificationDoc>[]> {
  if (!SHOP_SIZES.includes(size)) return []
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<StockNotificationDoc>(COLLECTION)
  const staleBefore = new Date(now - 15 * 60 * 1000)
  const candidates = await collection
    .find({
      size,
      $or: [
        { status: 'waiting' },
        { status: 'notifying', notifyingAt: { $lte: staleBefore } },
      ],
    })
    .limit(Math.min(100, Math.max(1, limit)))
    .toArray()

  const claimed: WithId<StockNotificationDoc>[] = []
  for (const candidate of candidates) {
    const locked = await collection.findOneAndUpdate(
      {
        _id: candidate._id,
        $or: [
          { status: 'waiting' },
          { status: 'notifying', notifyingAt: { $lte: staleBefore } },
        ],
      },
      { $set: { status: 'notifying', notifyingAt: new Date(now) } },
      { returnDocument: 'after' },
    )
    if (locked) claimed.push(locked)
  }
  return claimed
}

export async function markStockNotificationSent(
  id: WithId<StockNotificationDoc>['_id'],
  now: number = Date.now(),
): Promise<void> {
  const db = await getDb()
  await db.collection<StockNotificationDoc>(COLLECTION).updateOne(
    { _id: id, status: 'notifying' },
    {
      $set: {
        status: 'notified',
        notifiedAt: new Date(now),
        updatedAt: new Date(now),
        notifyingAt: null,
      },
    },
  )
}

/** Gives a failed send back to the waiting pool for the next restock. */
export async function releaseStockNotificationClaim(
  id: WithId<StockNotificationDoc>['_id'],
  now: number = Date.now(),
): Promise<void> {
  const db = await getDb()
  await db.collection<StockNotificationDoc>(COLLECTION).updateOne(
    { _id: id, status: 'notifying' },
    { $set: { status: 'waiting', updatedAt: new Date(now), notifyingAt: null } },
  )
}

/** Drops a claim whose design no longer exists, so it is never retried. */
export async function retireStockNotification(
  id: WithId<StockNotificationDoc>['_id'],
  now: number = Date.now(),
): Promise<void> {
  const db = await getDb()
  await db.collection<StockNotificationDoc>(COLLECTION).updateOne(
    { _id: id, status: 'notifying' },
    {
      $set: {
        status: 'unsubscribed',
        unsubscribedAt: new Date(now),
        updatedAt: new Date(now),
        notifyingAt: null,
      },
    },
  )
}
