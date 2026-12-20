import { randomUUID } from 'node:crypto'
import type { ObjectId, WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { normalizeStockEmail } from './stockNotifications'

/**
 * Shop price-drop email subscribers.
 *
 * One row per address, not per design: a visitor subscribes once and hears
 * about any design that gets cheaper. Same double opt-in as the back-in-stock
 * alerts ~ submitting the form stores a PENDING row and sends a confirmation
 * link, and only a confirmed (ACTIVE) row is mailed.
 *
 * A mail is sent for one price event (a design and the exact drop), and the row
 * remembers the event it was last told about, so the same drop cannot be mailed
 * twice. A manual admin message uses its own marker field, so a broadcast never
 * hides a later price drop. Rows hold the minimum: address, locale, consent time
 * and status. No account, IP or browser id is stored.
 */

const COLLECTION = 'shop_price_subscribers'

export const PRICE_CONFIRM_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000

export type PriceSubscriberStatus = 'pending' | 'active' | 'notifying' | 'unsubscribed'

export interface PriceSubscriberDoc {
  email: string
  locale: 'he' | 'en'
  status: PriceSubscriberStatus
  consentAt: Date
  createdAt: Date
  updatedAt: Date
  confirmToken: string
  confirmTokenExpiresAt: Date
  unsubscribeToken: string
  confirmedAt: Date | null
  lastNotifiedAt: Date | null
  unsubscribedAt: Date | null
  notifyingAt?: Date | null
  /** The price event this address was last emailed about. */
  lastDropKey: string | null
  /** The admin message this address was last emailed. */
  lastBroadcastKey: string | null
  /** The back-in-stock event this address was last emailed about. */
  lastStockKey: string | null
}

export interface PriceSubscriptionInput {
  email: string
  locale: 'he' | 'en'
}

export interface PriceSubscription {
  confirmToken: string
  unsubscribeToken: string
  /** True when this address is already confirmed (or being notified), so no new mail is needed. */
  alreadyActive?: boolean
}

export interface PriceSubscriberCounts {
  active: number
  pending: number
  unsubscribed: number
}

export interface PriceSubscriberSummary {
  email: string
  locale: 'he' | 'en'
  /** `notifying` is shown as `active`; it only means a send is in flight. */
  status: Exclude<PriceSubscriberStatus, 'notifying'>
  subscribedAt: string
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        const collection = db.collection<PriceSubscriberDoc>(COLLECTION)
        await collection.createIndex({ email: 1 }, { unique: true })
        await collection.createIndex({ status: 1, createdAt: 1 })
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

/**
 * Creates or refreshes a pending subscription. Re-submitting rotates the
 * confirmation token and starts consent again; an existing unsubscribe token
 * is kept so an old unsubscribe link still works.
 */
export async function subscribeToPriceAlerts(
  input: PriceSubscriptionInput,
  now: number = Date.now(),
): Promise<PriceSubscription> {
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<PriceSubscriberDoc>(COLLECTION)
  const email = normalizeStockEmail(input.email)
  if (!email) throw new Error('[shop] invalid price alert email')

  const existing = await collection.findOne({ email })
  if (existing && (existing.status === 'active' || existing.status === 'notifying')) {
    return {
      confirmToken: existing.confirmToken,
      unsubscribeToken: existing.unsubscribeToken,
      alreadyActive: true,
    }
  }
  const confirmToken = randomUUID()
  const unsubscribeToken = existing?.unsubscribeToken ?? randomUUID()
  const at = new Date(now)
  const update = {
    $set: {
      email,
      locale: input.locale,
      status: 'pending' as const,
      consentAt: at,
      updatedAt: at,
      confirmToken,
      confirmTokenExpiresAt: new Date(now + PRICE_CONFIRM_TOKEN_TTL_MS),
      unsubscribeToken,
      confirmedAt: null,
      unsubscribedAt: null,
      notifyingAt: null,
      lastDropKey: null,
      lastBroadcastKey: null,
      lastStockKey: null,
    },
    $setOnInsert: { createdAt: at, lastNotifiedAt: null },
  }

  try {
    await collection.updateOne({ email }, update, { upsert: true })
  } catch (error) {
    // Two first-time submissions can race the unique index. The second one is
    // an update, which is safe to retry.
    const code = (error as { code?: number }).code
    if (code !== 11000) throw error
    await collection.updateOne({ email }, update)
  }

  return { confirmToken, unsubscribeToken }
}

export interface ConfirmPriceResult {
  ok: boolean
  locale: 'he' | 'en' | null
}

/** Confirms a pending subscription. Repeated clicks on a valid token are idempotent. */
export async function confirmPriceAlert(
  token: string,
  now: number = Date.now(),
): Promise<ConfirmPriceResult> {
  if (typeof token !== 'string' || token.length === 0) return { ok: false, locale: null }
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<PriceSubscriberDoc>(COLLECTION)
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
          status: 'active',
          confirmedAt: new Date(now),
          updatedAt: new Date(now),
        },
      },
    )
  }
  return { ok: true, locale: doc.locale }
}

/** Unsubscribes by its own token. Unknown or already-unsubscribed tokens are no-ops. */
export async function unsubscribePriceAlerts(
  token: string,
  now: number = Date.now(),
): Promise<'he' | 'en' | null> {
  if (typeof token !== 'string' || token.length === 0) return null
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<PriceSubscriberDoc>(COLLECTION)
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

/** Unsubscribes the signed-in buyer's own address. */
export async function unsubscribePriceAlertsByEmail(
  emailInput: string,
  now: number = Date.now(),
): Promise<'he' | 'en' | null> {
  const email = normalizeStockEmail(emailInput)
  if (!email) return null
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<PriceSubscriberDoc>(COLLECTION)
  const doc = await collection.findOne({ email })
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

type ClaimField = 'lastDropKey' | 'lastBroadcastKey' | 'lastStockKey'

/**
 * Claims up to `limit` confirmed subscribers that were not yet emailed about
 * `key` on `field`. A claim is a lock: two concurrent sends cannot both email
 * the same row. A claim older than 15 minutes is considered crashed and may be
 * retried. `excludeIds` keeps one send run from picking up a row it already
 * tried and failed on.
 */
async function claimSubscribers(
  field: ClaimField,
  key: string,
  now: number,
  limit: number,
  excludeIds: ObjectId[],
): Promise<WithId<PriceSubscriberDoc>[]> {
  if (typeof key !== 'string' || key.length === 0) return []
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<PriceSubscriberDoc>(COLLECTION)
  const staleBefore = new Date(now - 15 * 60 * 1000)
  const filter = {
    status: { $in: ['active', 'notifying'] as PriceSubscriberStatus[] },
    [field]: { $ne: key },
    $and: [
      {
        $or: [
          { status: 'active' as const },
          { status: 'notifying' as const, notifyingAt: { $lte: staleBefore } },
        ],
      },
      ...(excludeIds.length > 0 ? [{ _id: { $nin: excludeIds } }] : []),
    ],
  }
  const candidates = await collection
    .find(filter)
    .sort({ createdAt: 1 })
    .limit(Math.min(100, Math.max(1, limit)))
    .toArray()

  const claimed: WithId<PriceSubscriberDoc>[] = []
  for (const candidate of candidates) {
    const locked = await collection.findOneAndUpdate(
      { _id: candidate._id, status: { $in: ['active', 'notifying'] } },
      { $set: { status: 'notifying', notifyingAt: new Date(now) } },
      { returnDocument: 'after' },
    )
    if (locked) claimed.push(locked)
  }
  return claimed
}

export async function claimPriceDropRecipients(
  dropKey: string,
  now: number = Date.now(),
  limit: number = 50,
  excludeIds: ObjectId[] = [],
): Promise<WithId<PriceSubscriberDoc>[]> {
  return claimSubscribers('lastDropKey', dropKey, now, limit, excludeIds)
}

export async function claimBroadcastRecipients(
  broadcastKey: string,
  now: number = Date.now(),
  limit: number = 50,
  excludeIds: ObjectId[] = [],
): Promise<WithId<PriceSubscriberDoc>[]> {
  return claimSubscribers('lastBroadcastKey', broadcastKey, now, limit, excludeIds)
}

export async function claimStockReturnRecipients(
  stockKey: string,
  now: number = Date.now(),
  limit: number = 50,
  excludeIds: ObjectId[] = [],
): Promise<WithId<PriceSubscriberDoc>[]> {
  return claimSubscribers('lastStockKey', stockKey, now, limit, excludeIds)
}

async function markSent(
  field: ClaimField,
  id: WithId<PriceSubscriberDoc>['_id'],
  key: string,
  now: number,
): Promise<void> {
  const db = await getDb()
  await db.collection<PriceSubscriberDoc>(COLLECTION).updateOne(
    { _id: id, status: 'notifying' },
    {
      $set: {
        status: 'active',
        [field]: key,
        lastNotifiedAt: new Date(now),
        updatedAt: new Date(now),
        notifyingAt: null,
      },
    },
  )
}

/** Records a sent price-drop mail, so that drop never mails this address again. */
export async function markPriceAlertSent(
  id: WithId<PriceSubscriberDoc>['_id'],
  dropKey: string,
  now: number = Date.now(),
): Promise<void> {
  await markSent('lastDropKey', id, dropKey, now)
}

/** Records a sent admin message. */
export async function markBroadcastSent(
  id: WithId<PriceSubscriberDoc>['_id'],
  broadcastKey: string,
  now: number = Date.now(),
): Promise<void> {
  await markSent('lastBroadcastKey', id, broadcastKey, now)
}

/** Records a sent back-in-stock mail, so that event never mails this address again. */
export async function markStockAlertSent(
  id: WithId<PriceSubscriberDoc>['_id'],
  stockKey: string,
  now: number = Date.now(),
): Promise<void> {
  await markSent('lastStockKey', id, stockKey, now)
}

/** Gives a failed send back to the pool, still due for that same event. */
export async function releasePriceAlertClaim(
  id: WithId<PriceSubscriberDoc>['_id'],
  now: number = Date.now(),
): Promise<void> {
  const db = await getDb()
  await db.collection<PriceSubscriberDoc>(COLLECTION).updateOne(
    { _id: id, status: 'notifying' },
    { $set: { status: 'active', updatedAt: new Date(now), notifyingAt: null } },
  )
}

/** Current subscription state for an address, or null when it has never subscribed. */
export async function getPriceSubscriberStatus(
  emailInput: string,
): Promise<Exclude<PriceSubscriberStatus, 'notifying'> | null> {
  const email = normalizeStockEmail(emailInput)
  if (!email) return null
  await ensureIndexes()
  const db = await getDb()
  const doc = await db
    .collection<PriceSubscriberDoc>(COLLECTION)
    .findOne({ email }, { projection: { status: 1 } })
  if (!doc) return null
  return doc.status === 'notifying' ? 'active' : doc.status
}

/** Subscriber totals for the admin console. A missing database reads as zero. */
export async function getPriceSubscriberCounts(): Promise<PriceSubscriberCounts> {
  await ensureIndexes()
  const db = await getDb()
  const rows = await db
    .collection<PriceSubscriberDoc>(COLLECTION)
    .aggregate<{ _id: PriceSubscriberStatus; count: number }>([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ])
    .toArray()
  const counts: PriceSubscriberCounts = { active: 0, pending: 0, unsubscribed: 0 }
  for (const row of rows) {
    if (row._id === 'active' || row._id === 'notifying') counts.active += row.count
    if (row._id === 'pending') counts.pending += row.count
    if (row._id === 'unsubscribed') counts.unsubscribed += row.count
  }
  return counts
}

/** Newest subscriber rows for the admin console. */
export async function listPriceSubscribers(
  limit: number = 20,
): Promise<PriceSubscriberSummary[]> {
  await ensureIndexes()
  const db = await getDb()
  const docs = await db
    .collection<PriceSubscriberDoc>(COLLECTION)
    .find({}, { projection: { email: 1, locale: 1, status: 1, createdAt: 1 } })
    .sort({ createdAt: -1 })
    .limit(Math.min(500, Math.max(1, limit)))
    .toArray()
  return docs.map((doc) => ({
    email: doc.email,
    locale: doc.locale,
    status: doc.status === 'notifying' ? 'active' : doc.status,
    subscribedAt: doc.createdAt.toISOString(),
  }))
}
