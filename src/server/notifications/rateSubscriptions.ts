import { createHash } from 'node:crypto'
import { ObjectId, type Filter, type WithId } from 'mongodb'
import { siteOrigin } from '@/config/siteUrl'
import {
  buildVerifiedRateValues,
  rateChangeMatchesSubscription,
  subscriptionAllowsDelivery,
  type VerifiedRateValue,
} from '@/lib/rateSubscriptions'
import { getDb } from '../auth/mongo'
import { canSendMail } from '../mail/config'
import { sendMail, type MailTransport } from '../mail/client'
import { isEmailLike } from '../mail/contact'
import { buildRateChangeEmail } from '../mail/rateChangeEmail'
import { PrimeRateService } from '../rates/PrimeRateService'
import { AverageRatesService } from '../rates/AverageRatesService'
import {
  claimRateChangeDelivery,
  getRateSubscriptionById,
  listActiveRateSubscriptions,
  listRateChangeEvents,
  markRateChangeDeliveriesFailed,
  markRateChangeDeliveriesSent,
  markRateChangeDeliveriesStale,
  recordVerifiedRateSnapshot,
  updateSubscriptionLastDigest,
} from '../alerts/repo'
import type { RateChangeEventRecord, RateSubscriptionRecord } from '../alerts/schema'

/**
 * Sweep for verified public rate-change subscriptions (Step 41).
 *
 * Only snapshots whose source status is `ok` enter `buildVerifiedRateValues`;
 * stale or unavailable Bank of Israel responses are ignored before any
 * comparison, so a fallback can never look like a new publication. The first
 * observation of a watch key is a baseline, and each later published change
 * is stored once under a unique event key. Every (subscription, event)
 * delivery is claimed atomically, retried up to three times, and marked sent
 * only after the mail transport accepts it. The email omits account or
 * financial data beyond the public rate values and the unsubscribe token.
 */

export interface RateSubscriptionsNotifyOptions {
  transport?: MailTransport
  now?: number
  /** Test override; defaults to the configured public origin. */
  origin?: string
  /** Upper bound on digest messages sent in one sweep. */
  limit?: number
  /** Test override for the verified official snapshots. */
  loadVerifiedValues?: () => Promise<VerifiedRateValue[]>
}

export interface RateSubscriptionsNotifySummary {
  /** New verified rate-change events detected in this sweep. */
  detected: number
  /** Subscription-event deliveries that were due in this sweep. */
  alerts: number
  /** Subscription-event deliveries included in accepted messages. */
  sent: number
  failed: number
  skipped: number
  /** Digest messages accepted by the transport. */
  messages: number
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

/** Default loader for the two official sources. Never returns stale values. */
async function loadOfficialVerifiedValues(): Promise<VerifiedRateValue[]> {
  try {
    const primeService = new PrimeRateService()
    const averageService = new AverageRatesService({ persist: false })
    const [prime, average] = await Promise.all([
      primeService.getSnapshot(),
      averageService.getSnapshot(),
    ])
    return buildVerifiedRateValues(prime, average.tables)
  } catch (error) {
    console.warn(
      `[rate-subscriptions] official source fetch failed: ${error instanceof Error ? error.name : 'unknown error'}`,
    )
    return []
  }
}

function profilePreferencesUrl(origin: string, locale: 'he' | 'en'): string {
  return `${origin}${locale === 'en' ? '/en' : ''}/profile#profile-alerts`
}

function idempotencyKey(
  subscriptionId: string,
  events: Array<Pick<RateChangeEventRecord, 'eventKey'>>,
): string {
  const digest = createHash('sha256')
    .update(events.map((event) => event.eventKey).sort().join('\n'))
    .digest('hex')
    .slice(0, 32)
  return `rate-change:${subscriptionId}:${digest}`
}

function eventStillMatches(
  event: WithId<RateChangeEventRecord>,
  subscription: RateSubscriptionRecord,
): boolean {
  return (
    event.detectedAt.getTime() >= subscription.consentAt.getTime() &&
    rateChangeMatchesSubscription(event, subscription)
  )
}

export async function notifyRateSubscriptions(
  options: RateSubscriptionsNotifyOptions = {},
): Promise<RateSubscriptionsNotifySummary> {
  const summary: RateSubscriptionsNotifySummary = {
    detected: 0,
    alerts: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
    messages: 0,
  }
  if (!canSendMail()) return summary

  const nowMs = options.now ?? Date.now()
  const origin = (options.origin ?? siteOrigin()).replace(/\/+$/, '')
  const values = await (options.loadVerifiedValues ?? loadOfficialVerifiedValues)()
  if (values.length === 0) return summary

  for (const snapshot of values) {
    const change = await recordVerifiedRateSnapshot(snapshot, nowMs)
    if (change) summary.detected += 1
  }

  const subscriptions = await listActiveRateSubscriptions()
  if (subscriptions.length === 0) return summary
  const contacts = await loadUserContacts([
    ...new Set(subscriptions.map((subscription) => subscription.userId)),
  ])
  const limit = Math.max(1, options.limit ?? 100)
  let delivered = 0

  for (const subscription of subscriptions) {
    if (delivered >= limit) break
    const contact = contacts.get(subscription.userId)
    if (!contact) continue
    if (
      !subscriptionAllowsDelivery(
        subscription.frequency,
        subscription.lastDigestDate,
        nowMs,
      )
    ) {
      continue
    }

    const events = await listRateChangeEvents(
      subscription.watchKey,
      subscription.consentAt,
      20,
    )
    const eligible = events.filter((event) => eventStillMatches(event, subscription))
    if (eligible.length === 0) continue
    summary.alerts += eligible.length

    const claimed: Array<{
      doc: NonNullable<Awaited<ReturnType<typeof claimRateChangeDelivery>>>
      event: WithId<RateChangeEventRecord>
    }> = []
    for (const event of eligible) {
      const doc = await claimRateChangeDelivery(
        subscription.userId,
        subscription.id,
        event.eventKey,
        nowMs,
      )
      if (!doc) {
        summary.skipped += 1
        continue
      }
      claimed.push({ doc, event })
    }
    if (claimed.length === 0) continue

    // Fresh read before sending: an unsubscribe, consent change, threshold
    // change or daily slot already used by another sweep invalidates the claim.
    const fresh = await getRateSubscriptionById(subscription.id)
    if (
      !fresh ||
      fresh.status !== 'active' ||
      !subscriptionAllowsDelivery(fresh.frequency, fresh.lastDigestDate, nowMs)
    ) {
      await markRateChangeDeliveriesStale(
        claimed.map((item) => item.doc._id),
        nowMs,
      )
      summary.skipped += claimed.length
      continue
    }
    const valid = claimed.filter((item) => eventStillMatches(item.event, fresh))
    const stale = claimed.filter((item) => !eventStillMatches(item.event, fresh))
    if (stale.length > 0) {
      await markRateChangeDeliveriesStale(
        stale.map((item) => item.doc._id),
        nowMs,
      )
      summary.skipped += stale.length
    }
    if (valid.length === 0) continue

    const content = buildRateChangeEmail({
      locale: fresh.locale,
      changes: valid.map(({ event }) => ({
        source: event.source,
        bucket: event.bucket,
        oldValue: event.oldValue,
        newValue: event.newValue,
        changePp: event.changePp,
        asOf: event.asOf,
        classification: event.classification,
        sourceUrl: event.sourceUrl,
      })),
      preferencesUrl: profilePreferencesUrl(origin, fresh.locale),
      unsubscribeUrl: `${origin}/api/rate-subscriptions/unsubscribe?token=${encodeURIComponent(fresh.unsubscribeToken)}`,
    })

    let sendSucceeded = false
    try {
      await sendMail(
        {
          to: contact.email,
          subject: content.subject,
          html: content.html,
          text: content.text,
          idempotencyKey: idempotencyKey(
            fresh.id,
            valid.map((item) => item.event),
          ),
        },
        options.transport,
      )
      sendSucceeded = true
    } catch {
      sendSucceeded = false
    }

    if (sendSucceeded) {
      summary.sent += valid.length
      summary.messages += 1
      delivered += 1
      try {
        await markRateChangeDeliveriesSent(
          valid.map((item) => item.doc._id),
          nowMs,
        )
        if (fresh.frequency === 'daily') {
          await updateSubscriptionLastDigest(
            fresh.id,
            new Date(nowMs).toISOString().slice(0, 10),
            nowMs,
          )
        }
      } catch (error) {
        console.error(
          `[rate-subscriptions] mark sent failed: ${error instanceof Error ? error.name : 'unknown error'}`,
        )
      }
    } else {
      summary.failed += valid.length
      try {
        await markRateChangeDeliveriesFailed(
          valid.map((item) => item.doc._id),
          nowMs,
        )
      } catch (error) {
        console.error(
          `[rate-subscriptions] mark failed failed: ${error instanceof Error ? error.name : 'unknown error'}`,
        )
      }
    }
  }

  return summary
}
