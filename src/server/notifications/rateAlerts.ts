import { ObjectId, type Db, type Filter, type WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { siteOrigin } from '@/config/siteUrl'
import { canSendMail } from '../mail/config'
import { sendMail, type MailTransport } from '../mail/client'
import { isEmailLike } from '../mail/contact'
import { buildRateExpiryEmail } from '../mail/rateExpiry'
import { getOrCreateAlertPreference } from '../alerts/repo'
import {
  dueRateExpiryAlerts,
  revalidateRateExpiryAlert,
  type RateAlertStage,
  type RateExpiryAlert,
  type RateWatchKind,
  type RateWatchOffer,
} from '@/lib/rateExpiryAlerts'

/**
 * Rate-expiry alert delivery for saved mixes and saved comparisons.
 *
 * The sweep reads only saved documents (never client input), derives due alerts
 * with the pure rule in `src/lib/rateExpiryAlerts.ts`, claims each alert in
 * `rate_expiry_alerts` under a unique (userId, dedupeKey) index and sends one
 * digest per account. A row that is already sent, actively claimed, or marked
 * stale is skipped; a failed send is retried up to MAX_DELIVERY_ATTEMPTS.
 *
 * Every row is scoped to the owner whose saved document produced it, and the
 * digest goes only to that account's own address. Invalid dates, future dates,
 * offers outside the freshness windows and alerts whose approval date changed
 * are never sent.
 */

const ALERTS_COLLECTION = 'rate_expiry_alerts'

/** A claim older than this is treated as abandoned (crashed run) and reclaimed. */
export const CLAIM_TTL_MS = 15 * 60 * 1000
export const MAX_DELIVERY_ATTEMPTS = 3

export type RateAlertClaimStatus = 'sending' | 'sent' | 'failed' | 'stale'

export interface RateAlertClaimDoc {
  userId: string
  dedupeKey: string
  kind: RateWatchKind
  sourceId: string
  offerKey: string
  label: string
  approvalDate: string
  issueDate: string
  expiryDate: string
  stage: RateAlertStage
  daysRemaining: number
  status: RateAlertClaimStatus
  attempts: number
  claimedAt: Date
  createdAt: Date
  updatedAt: Date
  sentAt: Date | null
  failedAt: Date | null
  staleAt: Date | null
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(db: Db): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = db
      .collection<RateAlertClaimDoc>(ALERTS_COLLECTION)
      .createIndexes([
        { key: { userId: 1, dedupeKey: 1 }, unique: true },
        { key: { status: 1, claimedAt: 1 } },
      ])
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

function claimFromAlert(
  userId: string,
  alert: RateExpiryAlert,
  now: number,
): Omit<RateAlertClaimDoc, '_id' | 'createdAt' | 'updatedAt'> & {
  createdAt: Date
  updatedAt: Date
} {
  const at = new Date(now)
  return {
    userId,
    dedupeKey: alert.dedupeKey,
    kind: alert.kind,
    sourceId: alert.sourceId,
    offerKey: alert.offerKey,
    label: alert.label,
    approvalDate: alert.approvalDate,
    issueDate: alert.issueDate,
    expiryDate: alert.expiryDate,
    stage: alert.stage,
    daysRemaining: alert.daysRemaining,
    status: 'sending',
    attempts: 1,
    claimedAt: at,
    createdAt: at,
    updatedAt: at,
    sentAt: null,
    failedAt: null,
    staleAt: null,
  }
}

/**
 * Atomically claims one alert for delivery. Returns null when the alert was
 * already sent, is actively claimed, is stale, or has exhausted retries.
 */
export async function claimRateExpiryAlert(
  userId: string,
  alert: RateExpiryAlert,
  now: number = Date.now(),
): Promise<WithId<RateAlertClaimDoc> | null> {
  const db = await getDb()
  await ensureIndexes(db)
  const collection = db.collection<RateAlertClaimDoc>(ALERTS_COLLECTION)
  const doc = claimFromAlert(userId, alert, now)
  try {
    const inserted = await collection.insertOne(doc)
    return { ...doc, _id: inserted.insertedId }
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error
  }

  const existing = await collection.findOne({ userId, dedupeKey: alert.dedupeKey })
  if (!existing) return null
  if (existing.status === 'sent' || existing.status === 'stale') return null
  const at = new Date(now)

  if (existing.status === 'sending') {
    if (existing.claimedAt.getTime() + CLAIM_TTL_MS > now) return null
    if (existing.attempts >= MAX_DELIVERY_ATTEMPTS) {
      await collection.updateOne(
        { _id: existing._id, status: 'sending' },
        { $set: { status: 'failed', failedAt: at, updatedAt: at } },
      )
      return null
    }
    const reclaimed = await collection.findOneAndUpdate(
      { _id: existing._id, status: 'sending', claimedAt: existing.claimedAt },
      { $set: { status: 'sending', claimedAt: at, updatedAt: at }, $inc: { attempts: 1 } },
      { returnDocument: 'after' },
    )
    return reclaimed
  }

  if (existing.status === 'failed') {
    if (existing.attempts >= MAX_DELIVERY_ATTEMPTS) return null
    const retried = await collection.findOneAndUpdate(
      { _id: existing._id, status: 'failed', attempts: existing.attempts },
      { $set: { status: 'sending', claimedAt: at, updatedAt: at }, $inc: { attempts: 1 } },
      { returnDocument: 'after' },
    )
    return retried
  }

  return null
}

async function markClaims(
  ids: ObjectId[],
  patch: Partial<Pick<RateAlertClaimDoc, 'status' | 'sentAt' | 'failedAt' | 'staleAt'>>,
  now: number,
): Promise<void> {
  if (ids.length === 0) return
  const db = await getDb()
  await db
    .collection<RateAlertClaimDoc>(ALERTS_COLLECTION)
    .updateMany({ _id: { $in: ids } }, { $set: { ...patch, updatedAt: new Date(now) } })
}

export function markRateExpiryAlertsSent(ids: ObjectId[], now: number): Promise<void> {
  return markClaims(ids, { status: 'sent', sentAt: new Date(now) }, now)
}

export function markRateExpiryAlertsFailed(ids: ObjectId[], now: number): Promise<void> {
  return markClaims(ids, { status: 'failed', failedAt: new Date(now) }, now)
}

export function markRateExpiryAlertsStale(ids: ObjectId[], now: number): Promise<void> {
  return markClaims(ids, { status: 'stale', staleAt: new Date(now) }, now)
}

export interface OwnerOfferGroup {
  userId: string
  offers: RateWatchOffer[]
}

interface SavedMixAlertDoc {
  _id: unknown
  userId?: unknown
  label?: unknown
  scenario?: { approvalDateText?: unknown } | null
}

interface SavedComparisonAlertDoc {
  _id: unknown
  userId?: unknown
  label?: unknown
  snapshot?: {
    scenarios?: Array<{ label?: unknown; approvalDateText?: unknown }>
  } | null
}

function approvalText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * Loads the owner-scoped saved offers that carry an approval date. Only the
 * fields needed to derive an alert are projected.
 */
export async function loadRateWatchGroups(): Promise<OwnerOfferGroup[]> {
  const db = await getDb()
  const mixes = (await db
    .collection('saved_mixes')
    .find(
      { 'scenario.approvalDateText': { $type: 'string', $ne: '' } },
      { projection: { userId: 1, label: 1, 'scenario.approvalDateText': 1 } },
    )
    .toArray()) as unknown as SavedMixAlertDoc[]
  const comparisons = (await db
    .collection('saved_comparisons')
    .find(
      // Do not add $ne: '' here: on an array field it would drop the whole
      // comparison when any sibling scenario has a blank date.
      { 'snapshot.scenarios.approvalDateText': { $type: 'string' } },
      {
        projection: {
          userId: 1,
          label: 1,
          'snapshot.scenarios.label': 1,
          'snapshot.scenarios.approvalDateText': 1,
        },
      },
    )
    .toArray()) as unknown as SavedComparisonAlertDoc[]

  const byUser = new Map<string, RateWatchOffer[]>()

  const add = (userId: string, offer: RateWatchOffer) => {
    const list = byUser.get(userId) ?? []
    list.push(offer)
    byUser.set(userId, list)
  }

  for (const doc of mixes) {
    const userId = typeof doc.userId === 'string' ? doc.userId : ''
    const approvalDateText = approvalText(doc.scenario?.approvalDateText)
    if (!userId || !approvalDateText) continue
    add(userId, {
      kind: 'mix',
      sourceId: String(doc._id),
      offerKey: 'mix',
      label: typeof doc.label === 'string' ? doc.label : '',
      approvalDateText,
    })
  }

  for (const doc of comparisons) {
    const userId = typeof doc.userId === 'string' ? doc.userId : ''
    if (!userId) continue
    const comparisonLabel = typeof doc.label === 'string' ? doc.label : ''
    const scenarios = doc.snapshot?.scenarios ?? []
    scenarios.forEach((scenario, index) => {
      const approvalDateText = approvalText(scenario.approvalDateText)
      if (!approvalDateText) return
      const scenarioLabel = typeof scenario.label === 'string' ? scenario.label.trim() : ''
      const label = scenarioLabel
        ? comparisonLabel
          ? `${comparisonLabel} · ${scenarioLabel}`
          : scenarioLabel
        : comparisonLabel || `#${index + 1}`
      add(userId, {
        kind: 'comparison',
        sourceId: String(doc._id),
        offerKey: `scenario-${index + 1}`,
        label,
        approvalDateText,
      })
    })
  }

  return [...byUser.entries()].map(([userId, offers]) => ({ userId, offers }))
}

interface UserAlertContact {
  email: string
  locale: 'he' | 'en'
}

interface UserContactDoc {
  _id: string | ObjectId
  email?: unknown
  locale?: unknown
  language?: unknown
}

function contactLocale(doc: UserContactDoc): 'he' | 'en' {
  const raw = typeof doc.locale === 'string' ? doc.locale : doc.language
  return typeof raw === 'string' && raw.toLowerCase().startsWith('en') ? 'en' : 'he'
}

async function loadUserContacts(userIds: string[]): Promise<Map<string, UserAlertContact>> {
  const contacts = new Map<string, UserAlertContact>()
  if (userIds.length === 0) return contacts
  const db = await getDb()
  const ids = userIds.flatMap((userId) => [
    userId,
    ...(ObjectId.isValid(userId) ? [new ObjectId(userId)] : []),
  ])
  const docs = await db
    .collection<UserContactDoc>('user')
    .find(
      { _id: { $in: ids } } as Filter<UserContactDoc>,
      { projection: { email: 1, locale: 1, language: 1 } },
    )
    .toArray()
  for (const doc of docs) {
    const email = typeof doc.email === 'string' ? doc.email.trim() : ''
    if (!email || !isEmailLike(email)) continue
    contacts.set(String(doc._id), { email, locale: contactLocale(doc) })
  }
  return contacts
}

export interface RateAlertsNotifyOptions {
  transport?: MailTransport
  now?: number
  /** Test override; defaults to the configured public origin. */
  origin?: string
  /** Upper bound on delivered digest messages per sweep. */
  limit?: number
}

export interface RateAlertsNotifySummary {
  alerts: number
  sent: number
  failed: number
  skipped: number
}

function profileLink(origin: string, locale: 'he' | 'en', kind: RateWatchKind): string {
  const prefix = locale === 'en' ? '/en' : ''
  const anchor = kind === 'mix' ? 'saved-mixes' : 'saved-comparisons'
  return `${origin}${prefix}/profile#${anchor}`
}

/**
 * One delivery sweep. Mail is optional: with no API key it is a no-op and no
 * claim is written. Delivery records survive account deletion? No: the
 * `rate_expiry_alerts` collection is purged with the account.
 */
export async function notifyRateExpiryAlerts(
  options: RateAlertsNotifyOptions = {},
): Promise<RateAlertsNotifySummary> {
  const summary: RateAlertsNotifySummary = { alerts: 0, sent: 0, failed: 0, skipped: 0 }
  if (!canSendMail()) return summary

  const nowMs = options.now ?? Date.now()
  const now = new Date(nowMs)
  const origin = (options.origin ?? siteOrigin()).replace(/\/+$/, '')
  const groups = await loadRateWatchGroups()
  if (groups.length === 0) return summary
  const contacts = await loadUserContacts(groups.map((group) => group.userId))
  const limit = Math.max(1, options.limit ?? 100)
  let delivered = 0

  for (const group of groups) {
    if (delivered >= limit) break
    const due = dueRateExpiryAlerts(group.offers, now)
    if (due.length === 0) continue
    summary.alerts += due.length

    const contact = contacts.get(group.userId)
    if (!contact) {
      summary.skipped += due.length
      continue
    }
    const preference = await getOrCreateAlertPreference(group.userId, nowMs, contact.locale)
    if (!preference.offerExpiryEmails) {
      summary.skipped += due.length
      continue
    }

    const claimed: Array<{ doc: WithId<RateAlertClaimDoc>; alert: RateExpiryAlert }> = []
    for (const alert of due) {
      const doc = await claimRateExpiryAlert(group.userId, alert, nowMs)
      if (!doc) {
        summary.skipped += 1
        continue
      }
      claimed.push({ doc, alert })
    }
    if (claimed.length === 0) continue

    const valid: Array<{ doc: WithId<RateAlertClaimDoc>; alert: RateExpiryAlert }> = []
    // Fresh read before sending: an offer whose date changed, was deleted, or
    // left the actionable window is never emailed from a stale queued alert.
    const freshOffers =
      (await loadRateWatchGroups()).find((entry) => entry.userId === group.userId)?.offers ?? []
    for (const item of claimed) {
      const check = revalidateRateExpiryAlert(item.alert, freshOffers, now)
      if (!check.ok) {
        await markRateExpiryAlertsStale([item.doc._id], nowMs)
        summary.skipped += 1
        continue
      }
      valid.push({ doc: item.doc, alert: check.alert })
    }
    if (valid.length === 0) continue

    const content = buildRateExpiryEmail({
      locale: contact.locale,
      alerts: valid.map(({ alert }) => ({
        label: alert.label,
        issueDate: alert.issueDate,
        expiryDate: alert.expiryDate,
        stage: alert.stage,
        daysRemaining: alert.daysRemaining,
        link: profileLink(origin, contact.locale, alert.kind),
      })),
      unsubscribeUrl: `${origin}/api/rate-alerts/unsubscribe?token=${encodeURIComponent(preference.unsubscribeToken)}`,
    })

    let sendSucceeded = false
    try {
      await sendMail(
        {
          to: contact.email,
          subject: content.subject,
          html: content.html,
          text: content.text,
        },
        options.transport,
      )
      sendSucceeded = true
    } catch {
      sendSucceeded = false
    }

    if (sendSucceeded) {
      // The email left the building: bookkeeping failure must not turn a
      // delivered digest into a retryable failure and send it twice.
      summary.sent += valid.length
      delivered += 1
      try {
        await markRateExpiryAlertsSent(
          valid.map((entry) => entry.doc._id),
          nowMs,
        )
      } catch (error) {
        console.error(
          `[rate-alerts] mark sent failed: ${error instanceof Error ? error.name : 'unknown error'}`,
        )
      }
    } else {
      summary.failed += valid.length
      try {
        await markRateExpiryAlertsFailed(
          valid.map((entry) => entry.doc._id),
          nowMs,
        )
      } catch (error) {
        console.error(
          `[rate-alerts] mark failed failed: ${error instanceof Error ? error.name : 'unknown error'}`,
        )
      }
    }
  }

  return summary
}
