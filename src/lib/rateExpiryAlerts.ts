import { parseDateOnly, rateValidityStatus, toDateOnly } from './rateValidity'

/**
 * Rate-expiry alert rules for saved offers with an approval-in-principle date.
 *
 * The regulatory window is the same 24-day rule as `rateValidity.ts`: the
 * issue date comes from the saved approval date and the last valid day is 24
 * days later. An alert is due only inside two narrow, actionable windows:
 * - 'expiring': the existing urgency window (the last EXPIRING_SOON_DAYS days),
 * - 'expired': the first RATE_ALERT_EXPIRED_WINDOW_DAYS days after expiry.
 *
 * The overdue grace window is a notification freshness bound, not a regulatory
 * rule: an offer that expired months ago is stale and should not start sending
 * new alerts today. `now` is injected, and blank or impossible dates never
 * produce an alert.
 */

/** Notification freshness bound after expiry (product choice, not a legal rule). */
export const RATE_ALERT_EXPIRED_WINDOW_DAYS = 7

export type RateWatchKind = 'mix' | 'comparison'
export type RateAlertStage = 'expiring' | 'expired'

export interface RateWatchOffer {
  kind: RateWatchKind
  /** Saved mix / comparison id (owner-scoped by the caller). */
  sourceId: string
  /** 'mix' or the scenario slot inside a comparison. */
  offerKey: string
  label: string
  approvalDateText: string
}

export interface RateExpiryAlert {
  kind: RateWatchKind
  sourceId: string
  offerKey: string
  label: string
  /** Normalized issue date (YYYY-MM-DD). Same as approvalDate. */
  issueDate: string
  /** Last valid day (YYYY-MM-DD): issue + 24 days. */
  expiryDate: string
  /** Stable identity of the date the alert was derived from. */
  approvalDate: string
  stage: RateAlertStage
  daysRemaining: number
  dedupeKey: string
}

interface DedupeKeyParts {
  kind: RateWatchKind
  sourceId: string
  offerKey: string
  approvalDate: string
  stage: RateAlertStage
}

/** Stable idempotency key for one offer, one approval date and one stage. */
export function rateAlertDedupeKey(parts: DedupeKeyParts): string {
  return [parts.kind, parts.sourceId, parts.offerKey, parts.approvalDate, parts.stage].join(':')
}

/** Local calendar day of `now` as UTC midnight, matching rateValidityStatus. */
function localDayStart(now: Date): number {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
}

/**
 * Evaluates one saved offer at `now`. Returns null for blank or invalid dates,
 * future issue dates, offers still comfortably valid, and offers whose expiry
 * is older than the alert freshness bound.
 */
export function evaluateRateWatchOffer(offer: RateWatchOffer, now: Date): RateExpiryAlert | null {
  const validity = rateValidityStatus(offer.approvalDateText, now)
  const approved = parseDateOnly(offer.approvalDateText)
  if (!validity || approved === null) return null
  // An approval date in the future has not been issued yet.
  if (approved > localDayStart(now)) return null
  if (validity.status === 'valid') return null
  if (
    validity.status === 'expired' &&
    validity.daysRemaining < -RATE_ALERT_EXPIRED_WINDOW_DAYS
  ) {
    return null
  }
  const issueDate = toDateOnly(approved)
  const stage: RateAlertStage = validity.status === 'expired' ? 'expired' : 'expiring'
  const parts: DedupeKeyParts = {
    kind: offer.kind,
    sourceId: offer.sourceId,
    offerKey: offer.offerKey,
    approvalDate: issueDate,
    stage,
  }
  return {
    ...parts,
    label: offer.label,
    issueDate,
    expiryDate: validity.validUntil,
    daysRemaining: validity.daysRemaining,
    dedupeKey: rateAlertDedupeKey(parts),
  }
}

/** All due alerts for a set of offers, deduplicated by their stable key. */
export function dueRateExpiryAlerts(offers: RateWatchOffer[], now: Date): RateExpiryAlert[] {
  const seen = new Set<string>()
  const alerts: RateExpiryAlert[] = []
  for (const offer of offers) {
    const alert = evaluateRateWatchOffer(offer, now)
    if (!alert || seen.has(alert.dedupeKey)) continue
    seen.add(alert.dedupeKey)
    alerts.push(alert)
  }
  return alerts
}

export type RateAlertRevalidation =
  | { ok: true; alert: RateExpiryAlert }
  | { ok: false; reason: 'missing' | 'invalid' | 'changed' | 'stale' }

/**
 * Re-checks a previously derived alert against the current offer and `now`
 * before sending. The approval date must still match the date the alert was
 * derived from (otherwise the queued alert is stale), and the fresh evaluation
 * must still be due with the same stage and key.
 */
export function revalidateRateExpiryAlert(
  alert: RateExpiryAlert,
  offers: RateWatchOffer[],
  now: Date,
): RateAlertRevalidation {
  const offer = offers.find(
    (entry) =>
      entry.kind === alert.kind &&
      entry.sourceId === alert.sourceId &&
      entry.offerKey === alert.offerKey,
  )
  if (!offer) return { ok: false, reason: 'missing' }
  const approved = parseDateOnly(offer.approvalDateText)
  if (approved === null) return { ok: false, reason: 'invalid' }
  if (toDateOnly(approved) !== alert.approvalDate) return { ok: false, reason: 'changed' }
  const fresh = evaluateRateWatchOffer(offer, now)
  if (!fresh || fresh.dedupeKey !== alert.dedupeKey || fresh.stage !== alert.stage) {
    return { ok: false, reason: 'stale' }
  }
  return { ok: true, alert: fresh }
}

