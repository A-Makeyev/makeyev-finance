import { randomUUID } from 'node:crypto'
import type { ObjectId, WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { normalizeStockEmail } from './stockNotifications'
import {
  MARKETING_CONFIRM_TOKEN_TTL_MS,
  MARKETING_POLICY_VERSION,
  readMarketingConsentStatus,
  type MarketingConsentStatus,
} from '@/features/shop/marketingConsent'

/**
 * Shop marketing consent rows.
 *
 * One row per normalised address, not per account and not per order. A visitor
 * opts in through the shop form, gets a confirmation mail and is only mailed
 * after the link is opened (double opt-in). Withdrawing keeps the row as proof
 * of refusal. Rows hold only email, locale, policy version, status, timestamps
 * and tokens: no account id, order reference, address, IP or browser id.
 *
 * Price and stock alerts stay in `shop_price_subscribers`; this collection is
 * never fed by them and never feeds them.
 */

const COLLECTION = 'shop_marketing_consents'

export interface MarketingConsentDoc {
  email: string
  locale: 'he' | 'en'
  status: MarketingConsentStatus
  consentAt: Date
  confirmedAt: Date | null
  withdrawnAt: Date | null
  policyVersion: string
  confirmToken: string
  confirmTokenExpiresAt: Date
  unsubscribeToken: string
  lastBroadcastKey: string | null
  broadcastClaimAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface MarketingConsentInput {
  email: string
  locale: 'he' | 'en'
}

export interface MarketingSubscription {
  confirmToken: string
  unsubscribeToken: string
  /** True when this address is already confirmed, so no new mail is needed. */
  alreadyActive?: boolean
}

export interface MarketingConsentCounts {
  active: number
  pending: number
  withdrawn: number
}

export interface MarketingConsentSummary {
  email: string
  locale: 'he' | 'en'
  status: MarketingConsentStatus
  subscribedAt: string
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        const collection = db.collection<MarketingConsentDoc>(COLLECTION)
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
 * Creates or refreshes a pending marketing consent. Re-submitting rotates the
 * confirmation token and starts consent again; an existing unsubscribe token
 * is kept so an old withdrawal link still works. An already active address
 * stays active and gets no extra mail.
 */
export async function subscribeToMarketing(
  input: MarketingConsentInput,
  now: number = Date.now(),
): Promise<MarketingSubscription> {
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<MarketingConsentDoc>(COLLECTION)
  const email = normalizeStockEmail(input.email)
  if (!email) throw new Error('[shop] invalid marketing consent email')

  const existing = await collection.findOne({ email })
  if (existing && existing.status === 'active') {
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
      policyVersion: MARKETING_POLICY_VERSION,
      confirmToken,
      confirmTokenExpiresAt: new Date(now + MARKETING_CONFIRM_TOKEN_TTL_MS),
      unsubscribeToken,
      confirmedAt: null,
      withdrawnAt: null,
      broadcastClaimAt: null,
    },
    $setOnInsert: { createdAt: at, lastBroadcastKey: null },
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

export interface ConfirmMarketingResult {
  ok: boolean
  locale: 'he' | 'en' | null
}

/** Confirms a pending opt-in. Repeated clicks on a valid token are idempotent. */
export async function confirmMarketingConsent(
  token: string,
  now: number = Date.now(),
): Promise<ConfirmMarketingResult> {
  if (typeof token !== 'string' || token.length === 0) return { ok: false, locale: null }
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<MarketingConsentDoc>(COLLECTION)
  const doc = await collection.findOne({ confirmToken: token })
  if (!doc) return { ok: false, locale: null }
  if (doc.status === 'withdrawn') return { ok: false, locale: doc.locale }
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

/** Withdraws consent by its own token. Unknown tokens return null. */
export async function withdrawMarketingConsent(
  token: string,
  now: number = Date.now(),
): Promise<'he' | 'en' | null> {
  if (typeof token !== 'string' || token.length === 0) return null
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<MarketingConsentDoc>(COLLECTION)
  const doc = await collection.findOne({ unsubscribeToken: token })
  if (!doc) return null
  if (doc.status !== 'withdrawn') {
    await collection.updateOne(
      { _id: doc._id, status: { $ne: 'withdrawn' } },
      {
        $set: {
          status: 'withdrawn',
          withdrawnAt: new Date(now),
          updatedAt: new Date(now),
          broadcastClaimAt: null,
        },
      },
    )
  }
  return doc.locale
}

/**
 * Claims up to `limit` active rows that were not yet emailed about `key`.
 * A claim is a lock: two concurrent sends cannot both email the same row. A
 * claim older than 15 minutes is considered crashed and may be retried.
 * Only the exact `active` status is ever claimed; any other stored value is
 * left alone, fail closed.
 */
export async function claimMarketingRecipients(
  broadcastKey: string,
  now: number = Date.now(),
  limit: number = 50,
  excludeIds: ObjectId[] = [],
): Promise<WithId<MarketingConsentDoc>[]> {
  if (typeof broadcastKey !== 'string' || broadcastKey.length === 0) return []
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<MarketingConsentDoc>(COLLECTION)
  const staleBefore = new Date(now - 15 * 60 * 1000)
  const claimable = {
    $or: [{ broadcastClaimAt: null }, { broadcastClaimAt: { $lte: staleBefore } }],
  }
  const candidates = await collection
    .find({
      status: 'active',
      lastBroadcastKey: { $ne: broadcastKey },
      ...(excludeIds.length > 0 ? { _id: { $nin: excludeIds } } : {}),
      $and: [claimable],
    })
    .sort({ createdAt: 1 })
    .limit(Math.min(100, Math.max(1, limit)))
    .toArray()

  const claimed: WithId<MarketingConsentDoc>[] = []
  for (const candidate of candidates) {
    const locked = await collection.findOneAndUpdate(
      { _id: candidate._id, status: 'active', ...claimable },
      { $set: { broadcastClaimAt: new Date(now) } },
      { returnDocument: 'after' },
    )
    if (locked) claimed.push(locked)
  }
  return claimed
}

/** Records a sent marketing mail, so a retried run never mails this address twice. */
export async function markMarketingBroadcastSent(
  id: WithId<MarketingConsentDoc>['_id'],
  broadcastKey: string,
  now: number = Date.now(),
): Promise<void> {
  const db = await getDb()
  await db.collection<MarketingConsentDoc>(COLLECTION).updateOne(
    { _id: id, status: 'active' },
    {
      $set: {
        lastBroadcastKey: broadcastKey,
        broadcastClaimAt: null,
        updatedAt: new Date(now),
      },
    },
  )
}

/** Gives a failed send back to the pool, still due for that same run. */
export async function releaseMarketingClaim(
  id: WithId<MarketingConsentDoc>['_id'],
  now: number = Date.now(),
): Promise<void> {
  const db = await getDb()
  await db.collection<MarketingConsentDoc>(COLLECTION).updateOne(
    { _id: id, status: 'active' },
    { $set: { broadcastClaimAt: null, updatedAt: new Date(now) } },
  )
}

/** Consent totals for the admin console. A missing database reads as zero. */
export async function getMarketingConsentCounts(): Promise<MarketingConsentCounts> {
  await ensureIndexes()
  const db = await getDb()
  const rows = await db
    .collection<MarketingConsentDoc>(COLLECTION)
    .aggregate<{ _id: unknown; count: number }>([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ])
    .toArray()
  const counts: MarketingConsentCounts = { active: 0, pending: 0, withdrawn: 0 }
  for (const row of rows) {
    if (row._id === 'active') counts.active += row.count
    else if (row._id === 'pending') counts.pending += row.count
    else counts.withdrawn += row.count
  }
  return counts
}

/** Newest marketing consent rows for the admin console. */
export async function listMarketingConsents(
  limit: number = 20,
): Promise<MarketingConsentSummary[]> {
  await ensureIndexes()
  const db = await getDb()
  const docs = await db
    .collection<MarketingConsentDoc>(COLLECTION)
    .find({}, { projection: { email: 1, locale: 1, status: 1, createdAt: 1 } })
    .sort({ createdAt: -1 })
    .limit(Math.min(500, Math.max(1, limit)))
    .toArray()
  return docs.map((doc) => ({
    email: doc.email,
    locale: doc.locale,
    status: readMarketingConsentStatus(doc.status),
    subscribedAt: doc.createdAt.toISOString(),
  }))
}
