import { randomUUID } from 'node:crypto'
import type { Filter, ObjectId, WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import {
  detectRateChange,
  type DetectedRateChange,
  type RateSubscriptionLocale,
  type VerifiedRateValue,
} from '@/lib/rateSubscriptions'
import {
  ALERT_PREFERENCES_COLLECTION,
  MAX_RATE_SUBSCRIPTIONS,
  RATE_CHANGE_CLAIM_TTL_MS,
  RATE_CHANGE_DELIVERIES_COLLECTION,
  RATE_CHANGE_EVENTS_COLLECTION,
  RATE_CHANGE_MAX_ATTEMPTS,
  RATE_PUBLICATIONS_COLLECTION,
  RATE_SUBSCRIPTIONS_COLLECTION,
  watchKeyForInput,
  type AlertPreferenceRecord,
  type RateChangeDeliveryRecord,
  type RateChangeEventRecord,
  type RatePublicationRecord,
  type RateSubscriptionInput,
  type RateSubscriptionRecord,
} from './schema'

/**
 * Mongo access for Step 41 alert subscriptions, verified rate publications,
 * delivery claims and personal alert preferences.
 *
 * Every user-owned row is filtered by the session-derived `userId`; ids from
 * the client never choose an owner. Official rate publication rows are global
 * and contain only public Bank of Israel values. Delivery claims are unique
 * per subscription and published change, so overlapping sweeps cannot send
 * the same change twice.
 */

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        await db
          .collection<RateSubscriptionRecord>(RATE_SUBSCRIPTIONS_COLLECTION)
          .createIndexes([
            { key: { id: 1 }, unique: true },
            { key: { userId: 1, watchKey: 1 }, unique: true },
            { key: { unsubscribeToken: 1 }, unique: true },
            { key: { status: 1, createdAt: 1 } },
          ])
        await db
          .collection<RatePublicationRecord>(RATE_PUBLICATIONS_COLLECTION)
          .createIndex({ watchKey: 1 }, { unique: true })
        await db
          .collection<RateChangeEventRecord>(RATE_CHANGE_EVENTS_COLLECTION)
          .createIndexes([
            { key: { eventKey: 1 }, unique: true },
            { key: { watchKey: 1, detectedAt: -1 } },
          ])
        await db
          .collection<RateChangeDeliveryRecord>(RATE_CHANGE_DELIVERIES_COLLECTION)
          .createIndexes([
            { key: { subscriptionId: 1, eventKey: 1 }, unique: true },
            { key: { userId: 1, createdAt: -1 } },
            { key: { status: 1, claimedAt: 1 } },
          ])
        await db
          .collection<AlertPreferenceRecord>(ALERT_PREFERENCES_COLLECTION)
          .createIndexes([
            { key: { userId: 1 }, unique: true },
            { key: { unsubscribeToken: 1 }, unique: true },
          ])
      })
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 11000
  )
}

export interface PublicRateSubscription {
  id: string
  source: RateSubscriptionRecord['source']
  bucket: RateSubscriptionRecord['bucket']
  watchKey: string
  thresholdPp: number | null
  frequency: RateSubscriptionRecord['frequency']
  locale: RateSubscriptionLocale
  status: RateSubscriptionRecord['status']
  consentAt: Date
  unsubscribedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

/** Strips the owner id and unsubscribe token before returning to the browser. */
export function publicRateSubscription(record: RateSubscriptionRecord): PublicRateSubscription {
  return {
    id: record.id,
    source: record.source,
    bucket: record.bucket,
    watchKey: record.watchKey,
    thresholdPp: record.thresholdPp,
    frequency: record.frequency,
    locale: record.locale,
    status: record.status,
    consentAt: record.consentAt,
    unsubscribedAt: record.unsubscribedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  }
}

export type SubscribeRateAlertsResult =
  | { ok: true; subscription: RateSubscriptionRecord; created: boolean }
  | { ok: false; reason: 'limit' }

/**
 * Creates or re-consents one subscription per user and watch key. Repeating
 * the same watch updates the threshold/frequency/locale and starts consent
 * again, with a fresh unsubscribe token and delivery slot; the row keeps its
 * id and creation time. A user may hold at most MAX_RATE_SUBSCRIPTIONS rows.
 */
export async function subscribeToRateAlerts(
  userId: string,
  input: RateSubscriptionInput,
  nowMs: number = Date.now(),
): Promise<SubscribeRateAlertsResult> {
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<RateSubscriptionRecord>(RATE_SUBSCRIPTIONS_COLLECTION)
  const watchKey = watchKeyForInput(input)
  const existing = await collection.findOne({ userId, watchKey })
  if (!existing) {
    const count = await collection.countDocuments({ userId })
    if (count >= MAX_RATE_SUBSCRIPTIONS) return { ok: false, reason: 'limit' }
  }

  const now = new Date(nowMs)
  const id = existing?.id ?? randomUUID()
  // The filter matches the unique (userId, watchKey) pair, so id and creation
  // time are only written when the row is first inserted. Re-subscribing keeps
  // the row id but starts consent again with a fresh token and delivery slot.
  const update = {
    $set: {
      userId,
      watchKey,
      source: input.source,
      bucket: input.bucket,
      thresholdPp: input.thresholdPp,
      frequency: input.frequency,
      locale: input.locale,
      status: 'active' as const,
      consentAt: now,
      unsubscribeToken: randomUUID(),
      unsubscribedAt: null,
      lastDigestDate: null,
      updatedAt: now,
    },
    $setOnInsert: { id, createdAt: now },
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const saved = await collection.findOneAndUpdate({ userId, watchKey }, update, {
        upsert: true,
        returnDocument: 'after',
      })
      if (saved) return { ok: true, subscription: saved, created: !existing }
    } catch (error) {
      if (!isDuplicateKey(error) || attempt === 1) throw error
    }
  }
  throw new Error('[alerts] could not save subscription')
}

export async function listRateSubscriptions(userId: string): Promise<RateSubscriptionRecord[]> {
  await ensureIndexes()
  const db = await getDb()
  return db
    .collection<RateSubscriptionRecord>(RATE_SUBSCRIPTIONS_COLLECTION)
    .find({ userId })
    .sort({ createdAt: -1 })
    .limit(MAX_RATE_SUBSCRIPTIONS)
    .toArray()
}

export async function getRateSubscriptionById(
  id: string,
): Promise<RateSubscriptionRecord | null> {
  await ensureIndexes()
  const db = await getDb()
  return db.collection<RateSubscriptionRecord>(RATE_SUBSCRIPTIONS_COLLECTION).findOne({ id })
}

export async function listActiveRateSubscriptions(): Promise<RateSubscriptionRecord[]> {
  await ensureIndexes()
  const db = await getDb()
  return db
    .collection<RateSubscriptionRecord>(RATE_SUBSCRIPTIONS_COLLECTION)
    .find({ status: 'active' })
    .sort({ createdAt: 1 })
    .limit(1000)
    .toArray()
}

export interface UnsubscribeResult {
  subscription: RateSubscriptionRecord
  changed: boolean
}

export async function unsubscribeRateSubscription(
  userId: string,
  id: string,
  nowMs: number = Date.now(),
): Promise<UnsubscribeResult | null> {
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<RateSubscriptionRecord>(RATE_SUBSCRIPTIONS_COLLECTION)
  const existing = await collection.findOne({ id, userId })
  if (!existing) return null
  if (existing.status === 'unsubscribed') {
    return { subscription: existing, changed: false }
  }
  const now = new Date(nowMs)
  const updated = await collection.findOneAndUpdate(
    { id, userId, status: 'active' },
    { $set: { status: 'unsubscribed', unsubscribedAt: now, updatedAt: now } },
    { returnDocument: 'after' },
  )
  if (updated) return { subscription: updated, changed: true }
  const latest = await collection.findOne({ id, userId })
  if (!latest) return null
  return { subscription: latest, changed: false }
}

export interface TokenUnsubscribeResult {
  locale: RateSubscriptionLocale
  changed: boolean
  id: string
  userId: string
}

export async function unsubscribeRateSubscriptionByToken(
  token: string,
  nowMs: number = Date.now(),
): Promise<TokenUnsubscribeResult | null> {
  if (typeof token !== 'string' || token.length === 0) return null
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<RateSubscriptionRecord>(RATE_SUBSCRIPTIONS_COLLECTION)
  const existing = await collection.findOne({ unsubscribeToken: token })
  if (!existing) return null
  if (existing.status === 'unsubscribed') {
    return {
      locale: existing.locale,
      changed: false,
      id: existing.id,
      userId: existing.userId,
    }
  }
  const now = new Date(nowMs)
  await collection.updateOne(
    { _id: existing._id, status: 'active' },
    { $set: { status: 'unsubscribed', unsubscribedAt: now, updatedAt: now } },
  )
  return {
    locale: existing.locale,
    changed: true,
    id: existing.id,
    userId: existing.userId,
  }
}

export async function updateSubscriptionLastDigest(
  id: string,
  day: string,
  nowMs: number = Date.now(),
): Promise<void> {
  const db = await getDb()
  await db
    .collection<RateSubscriptionRecord>(RATE_SUBSCRIPTIONS_COLLECTION)
    .updateOne({ id, status: 'active' }, { $set: { lastDigestDate: day, updatedAt: new Date(nowMs) } })
}

/**
 * Records one verified snapshot. The first observation for a watch key is
 * only a baseline. A newer publication with a different value inserts one
 * event keyed by watch/date/old/new; duplicates are ignored and still update
 * the stored publication pointer.
 */
export async function recordVerifiedRateSnapshot(
  snapshot: VerifiedRateValue,
  nowMs: number = Date.now(),
): Promise<DetectedRateChange | null> {
  await ensureIndexes()
  const db = await getDb()
  const publications = db.collection<RatePublicationRecord>(RATE_PUBLICATIONS_COLLECTION)
  const at = new Date(nowMs)
  const existing = await publications.findOne({ watchKey: snapshot.watchKey })
  if (!existing) {
    try {
      await publications.insertOne({
        watchKey: snapshot.watchKey,
        source: snapshot.source,
        bucket: snapshot.bucket,
        value: snapshot.value,
        asOf: snapshot.asOf,
        classification: snapshot.classification,
        sourceUrl: snapshot.sourceUrl,
        createdAt: at,
        updatedAt: at,
      })
    } catch (error) {
      if (!isDuplicateKey(error)) throw error
    }
    return null
  }
  if (snapshot.asOf < existing.asOf) return null

  const change = detectRateChange(snapshot, { value: existing.value, asOf: existing.asOf })
  let inserted: DetectedRateChange | null = null
  if (change) {
    try {
      await db.collection<RateChangeEventRecord>(RATE_CHANGE_EVENTS_COLLECTION).insertOne({
        eventKey: change.eventKey,
        watchKey: change.watchKey,
        source: change.source,
        bucket: change.bucket,
        oldValue: change.oldValue,
        newValue: change.newValue,
        changePp: change.changePp,
        asOf: change.asOf,
        classification: change.classification,
        sourceUrl: change.sourceUrl,
        detectedAt: at,
        createdAt: at,
      })
      inserted = change
    } catch (error) {
      if (!isDuplicateKey(error)) throw error
    }
  }

  await publications.updateOne(
    { watchKey: snapshot.watchKey, asOf: { $lte: snapshot.asOf } },
    {
      $set: {
        source: snapshot.source,
        bucket: snapshot.bucket,
        value: snapshot.value,
        asOf: snapshot.asOf,
        classification: snapshot.classification,
        sourceUrl: snapshot.sourceUrl,
        updatedAt: at,
      },
    },
  )
  return inserted
}

export async function listRateChangeEvents(
  watchKey: string,
  since: Date,
  limit: number = 20,
): Promise<WithId<RateChangeEventRecord>[]> {
  await ensureIndexes()
  const db = await getDb()
  return db
    .collection<RateChangeEventRecord>(RATE_CHANGE_EVENTS_COLLECTION)
    .find({ watchKey, detectedAt: { $gte: since } })
    .sort({ detectedAt: -1 })
    .limit(Math.min(100, Math.max(1, limit)))
    .toArray()
}

export async function getRateChangeEvent(
  eventKey: string,
): Promise<WithId<RateChangeEventRecord> | null> {
  const db = await getDb()
  return db
    .collection<RateChangeEventRecord>(RATE_CHANGE_EVENTS_COLLECTION)
    .findOne({ eventKey })
}

/**
 * Atomically claims one (subscription, event) delivery. Returns null when the
 * change was already sent, is actively claimed, is stale, or has exhausted
 * MAX_RATE_CHANGE_ATTEMPTS. A failed or stale claim older than the TTL is
 * reclaimed with the attempt count incremented.
 */
export async function claimRateChangeDelivery(
  userId: string,
  subscriptionId: string,
  eventKey: string,
  nowMs: number = Date.now(),
): Promise<WithId<RateChangeDeliveryRecord> | null> {
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<RateChangeDeliveryRecord>(RATE_CHANGE_DELIVERIES_COLLECTION)
  const at = new Date(nowMs)
  const doc: RateChangeDeliveryRecord = {
    userId,
    subscriptionId,
    eventKey,
    status: 'sending',
    attempts: 1,
    claimedAt: at,
    createdAt: at,
    updatedAt: at,
    sentAt: null,
    failedAt: null,
    staleAt: null,
  }
  try {
    const inserted = await collection.insertOne(doc)
    return { ...doc, _id: inserted.insertedId }
  } catch (error) {
    if (!isDuplicateKey(error)) throw error
  }

  const existing = await collection.findOne({ subscriptionId, eventKey })
  if (!existing) return null
  if (existing.status === 'sent' || existing.status === 'stale') return null
  if (existing.status === 'sending') {
    if (existing.claimedAt.getTime() + RATE_CHANGE_CLAIM_TTL_MS > nowMs) return null
    if (existing.attempts >= RATE_CHANGE_MAX_ATTEMPTS) {
      await collection.updateOne(
        { _id: existing._id, status: 'sending' },
        { $set: { status: 'failed', failedAt: at, updatedAt: at } },
      )
      return null
    }
    return collection.findOneAndUpdate(
      { _id: existing._id, status: 'sending', claimedAt: existing.claimedAt },
      { $set: { status: 'sending', claimedAt: at, updatedAt: at }, $inc: { attempts: 1 } },
      { returnDocument: 'after' },
    )
  }
  if (existing.status === 'failed') {
    if (existing.attempts >= RATE_CHANGE_MAX_ATTEMPTS) return null
    return collection.findOneAndUpdate(
      { _id: existing._id, status: 'failed', attempts: existing.attempts },
      { $set: { status: 'sending', claimedAt: at, updatedAt: at }, $inc: { attempts: 1 } },
      { returnDocument: 'after' },
    )
  }
  return null
}

async function markDeliveries(
  ids: ObjectId[],
  patch: Partial<Pick<RateChangeDeliveryRecord, 'status' | 'sentAt' | 'failedAt' | 'staleAt'>>,
  nowMs: number,
): Promise<void> {
  if (ids.length === 0) return
  const db = await getDb()
  await db
    .collection<RateChangeDeliveryRecord>(RATE_CHANGE_DELIVERIES_COLLECTION)
    .updateMany({ _id: { $in: ids } }, { $set: { ...patch, updatedAt: new Date(nowMs) } })
}

export function markRateChangeDeliveriesSent(ids: ObjectId[], nowMs: number): Promise<void> {
  return markDeliveries(ids, { status: 'sent', sentAt: new Date(nowMs) }, nowMs)
}

export function markRateChangeDeliveriesFailed(ids: ObjectId[], nowMs: number): Promise<void> {
  return markDeliveries(ids, { status: 'failed', failedAt: new Date(nowMs) }, nowMs)
}

export function markRateChangeDeliveriesStale(ids: ObjectId[], nowMs: number): Promise<void> {
  return markDeliveries(ids, { status: 'stale', staleAt: new Date(nowMs) }, nowMs)
}

function defaultPreference(userId: string, now: Date, token: string, locale: RateSubscriptionLocale): AlertPreferenceRecord {
  return {
    userId,
    offerExpiryEmails: true,
    locale,
    unsubscribeToken: token,
    unsubscribedAt: null,
    createdAt: now,
    updatedAt: now,
  }
}

/**
 * Returns the account's alert preference, creating the default (saved-offer
 * expiry emails enabled, with its own unsubscribe token) on first use.
 */
export async function getOrCreateAlertPreference(
  userId: string,
  nowMs: number = Date.now(),
  locale?: RateSubscriptionLocale,
): Promise<AlertPreferenceRecord> {
  if (!userId) throw new Error('[alerts] missing user id')
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<AlertPreferenceRecord>(ALERT_PREFERENCES_COLLECTION)
  const now = new Date(nowMs)
  let doc = await collection.findOne({ userId })
  if (!doc) {
    try {
      await collection.insertOne(defaultPreference(userId, now, randomUUID(), locale ?? 'he'))
    } catch (error) {
      if (!isDuplicateKey(error)) throw error
    }
    doc = await collection.findOne({ userId })
  }
  if (!doc) throw new Error('[alerts] could not create preference')
  if (locale && doc.locale !== locale) {
    const updated = await collection.findOneAndUpdate(
      { userId },
      { $set: { locale, updatedAt: now } },
      { returnDocument: 'after' },
    )
    if (updated) doc = updated
  }
  return doc
}

export async function updateAlertPreference(
  userId: string,
  offerExpiryEmails: boolean,
  nowMs: number = Date.now(),
): Promise<AlertPreferenceRecord> {
  await getOrCreateAlertPreference(userId, nowMs)
  const db = await getDb()
  const now = new Date(nowMs)
  const updated = await db
    .collection<AlertPreferenceRecord>(ALERT_PREFERENCES_COLLECTION)
    .findOneAndUpdate(
      { userId },
      {
        $set: {
          offerExpiryEmails,
          unsubscribedAt: offerExpiryEmails ? null : now,
          updatedAt: now,
        },
      },
      { returnDocument: 'after' },
    )
  if (!updated) throw new Error('[alerts] preference update failed')
  return updated
}

export async function unsubscribeOfferExpiryByToken(
  token: string,
  nowMs: number = Date.now(),
): Promise<TokenUnsubscribeResult | null> {
  if (typeof token !== 'string' || token.length === 0) return null
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<AlertPreferenceRecord>(ALERT_PREFERENCES_COLLECTION)
  const existing = await collection.findOne({ unsubscribeToken: token })
  if (!existing) return null
  if (!existing.offerExpiryEmails) {
    return {
      locale: existing.locale,
      changed: false,
      id: existing.userId,
      userId: existing.userId,
    }
  }
  const now = new Date(nowMs)
  await collection.updateOne(
    { _id: existing._id, offerExpiryEmails: true },
    { $set: { offerExpiryEmails: false, unsubscribedAt: now, updatedAt: now } },
  )
  return {
    locale: existing.locale,
    changed: true,
    id: existing.userId,
    userId: existing.userId,
  }
}

/** Test helper filter type re-exported for tests needing raw documents. */
export type AlertFilter<T> = Filter<T>
