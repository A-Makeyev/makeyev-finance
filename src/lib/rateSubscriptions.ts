import {
  AVERAGE_RATE_BUCKETS,
  type AverageRateBucketId,
  type AverageRateKind,
  type AverageRateTablePayload,
} from './averageRates'
import type { PrimeRateSnapshot } from './primeRate'
import { parseDateOnly } from './rateValidity'

/**
 * Opt-in email subscriptions for verified public rate changes (Step 41).
 *
 * Two kinds of official published data are supported, both fetched from the
 * Bank of Israel: the policy rate (which sets prime as policy + 1.5 points)
 * and the two monthly average mortgage-rate workbooks, watched per term
 * bucket. A subscription stores one watch key, an optional minimum change in
 * percentage points, a digest frequency and a consent timestamp.
 *
 * Nothing here fetches anything or knows about a user. The pure rules below
 * are shared by the server sweep, its routes and the profile UI, and they
 * exist so a stale or unavailable source can never produce a "change".
 */

export const RATE_WATCH_SOURCES = ['prime', 'average_indexed', 'average_nonIndexed'] as const
export type RateWatchSource = (typeof RATE_WATCH_SOURCES)[number]

/** Every term bucket that either official average-rate table publishes. */
export const ALL_AVERAGE_RATE_BUCKET_IDS = Array.from(
  new Set([
    ...AVERAGE_RATE_BUCKETS.indexed.map((bucket) => bucket.id),
    ...AVERAGE_RATE_BUCKETS.nonIndexed.map((bucket) => bucket.id),
  ]),
) as AverageRateBucketId[]

export const RATE_SUBSCRIPTION_FREQUENCIES = ['immediate', 'daily'] as const
export type RateSubscriptionFrequency = (typeof RATE_SUBSCRIPTION_FREQUENCIES)[number]

export const RATE_CHANGE_CLASSIFICATION = 'official' as const
export type RateChangeClassification = typeof RATE_CHANGE_CLASSIFICATION

export const MAX_RATE_THRESHOLD_PP = 20
export const RATE_SUBSCRIPTION_LOCALES = ['he', 'en'] as const
export type RateSubscriptionLocale = (typeof RATE_SUBSCRIPTION_LOCALES)[number]

/** Official source pages linked from the UI and every alert email. */
export const RATE_WATCH_SOURCE_URLS: Record<RateWatchSource, string> = {
  prime:
    'https://www.boi.org.il/en/economic-roles/monetary-policy/interest-rate-announcement-dates/',
  average_indexed: 'https://www.boi.org.il/information/interestrates/mortgage/',
  average_nonIndexed: 'https://www.boi.org.il/information/interestrates/mortgage/',
}

/** The workbook table an average-rate watch reads, or null for prime. */
export function averageKindForWatchSource(source: RateWatchSource): AverageRateKind | null {
  if (source === 'average_indexed') return 'indexed'
  if (source === 'average_nonIndexed') return 'nonIndexed'
  return null
}

export function bucketsForWatchSource(source: RateWatchSource): readonly AverageRateBucketId[] {
  const kind = averageKindForWatchSource(source)
  return kind ? AVERAGE_RATE_BUCKETS[kind].map((bucket) => bucket.id) : []
}

/** Prime has no term bucket; average tables require a real bucket id. */
export function isValidWatchBucket(
  source: RateWatchSource,
  bucket: AverageRateBucketId | null,
): boolean {
  if (source === 'prime') return bucket === null
  return bucket !== null && bucketsForWatchSource(source).includes(bucket)
}

/** Stable identity of one watched value. */
export function rateWatchKey(
  source: RateWatchSource,
  bucket: AverageRateBucketId | null,
): string {
  return source === 'prime' ? 'prime' : `${source}:${bucket}`
}

/** Round percentage-point changes to a fixed precision for display and keys. */
export function roundPercentagePoints(value: number): number {
  return Math.round(value * 10000) / 10000
}

export interface VerifiedRateValue {
  watchKey: string
  source: RateWatchSource
  bucket: AverageRateBucketId | null
  /** Annual percentage, e.g. 4.25 for 4.25%. */
  value: number
  /** Official effective or publication date as YYYY-MM-DD. */
  asOf: string
  classification: RateChangeClassification
  sourceUrl: string
}

function validRateValue(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 100
}

function validDateOnly(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '' && parseDateOnly(value.trim()) !== null
}

/**
 * Builds the verified values that this sweep may compare. Stale or unavailable
 * snapshots are dropped entirely: a fallback value must never look like a new
 * publication. Monthly tables contribute every published bucket.
 */
export function buildVerifiedRateValues(
  prime: PrimeRateSnapshot | null,
  tables: readonly AverageRateTablePayload[],
): VerifiedRateValue[] {
  const values: VerifiedRateValue[] = []

  if (
    prime &&
    prime.status === 'ok' &&
    validRateValue(prime.primeRate) &&
    validDateOnly(prime.asOf)
  ) {
    const source: RateWatchSource = 'prime'
    const asOf = prime.asOf.trim()
    values.push({
      watchKey: rateWatchKey(source, null),
      source,
      bucket: null,
      value: prime.primeRate,
      asOf,
      classification: RATE_CHANGE_CLASSIFICATION,
      sourceUrl: RATE_WATCH_SOURCE_URLS[source],
    })
  }

  for (const source of ['average_indexed', 'average_nonIndexed'] as const) {
    const kind = averageKindForWatchSource(source)
    if (!kind) continue
    const table = tables.find((entry) => entry.kind === kind)
    if (!table || table.status !== 'ok') continue
    const newest = table.rows[0]
    if (!newest || !validDateOnly(newest.validFrom)) continue
    const asOf = newest.validFrom.trim()
    for (const bucket of bucketsForWatchSource(source)) {
      const value = newest.buckets[bucket]
      if (!validRateValue(value)) continue
      values.push({
        watchKey: rateWatchKey(source, bucket),
        source,
        bucket,
        value,
        asOf,
        classification: RATE_CHANGE_CLASSIFICATION,
        sourceUrl: RATE_WATCH_SOURCE_URLS[source],
      })
    }
  }

  return values
}

export interface RatePublicationState {
  value: number
  asOf: string
}

export interface DetectedRateChange {
  eventKey: string
  watchKey: string
  source: RateWatchSource
  bucket: AverageRateBucketId | null
  oldValue: number
  newValue: number
  /** New minus old, rounded to four decimals. */
  changePp: number
  asOf: string
  classification: RateChangeClassification
  sourceUrl: string
}

/**
 * Detects a change against the last stored publication for the same watch
 * key. A first observation is only a baseline (null), an older publication
 * date is ignored, and an unchanged value never creates an alert. When the
 * same as-of date carries a corrected value, the old/new pair is part of the
 * event key so the correction is alerted once rather than repeatedly.
 */
export function detectRateChange(
  snapshot: VerifiedRateValue,
  previous: RatePublicationState | null,
): DetectedRateChange | null {
  if (!previous) return null
  if (parseDateOnly(previous.asOf) === null) return null
  if (parseDateOnly(snapshot.asOf) === null) return null
  if (snapshot.asOf < previous.asOf) return null
  if (!validRateValue(snapshot.value) || !validRateValue(previous.value)) return null
  if (snapshot.value === previous.value) return null
  const changePp = roundPercentagePoints(snapshot.value - previous.value)
  if (changePp === 0) return null
  return {
    eventKey: `${snapshot.watchKey}:${snapshot.asOf}:${previous.value}:${snapshot.value}`,
    watchKey: snapshot.watchKey,
    source: snapshot.source,
    bucket: snapshot.bucket,
    oldValue: previous.value,
    newValue: snapshot.value,
    changePp,
    asOf: snapshot.asOf,
    classification: snapshot.classification,
    sourceUrl: snapshot.sourceUrl,
  }
}

/**
 * A subscription matches a change only for the same watch key, and only when
 * the absolute change reaches its threshold. A blank or zero threshold means
 * any non-zero change, even the smallest published movement.
 */
export function rateChangeMatchesSubscription(
  change: Pick<DetectedRateChange, 'watchKey' | 'changePp'>,
  subscription: {
    source: RateWatchSource
    bucket: AverageRateBucketId | null
    thresholdPp: number | null
  },
): boolean {
  if (change.watchKey !== rateWatchKey(subscription.source, subscription.bucket)) return false
  if (change.changePp === 0) return false
  const threshold = subscription.thresholdPp
  if (threshold === null) return true
  return Math.abs(change.changePp) >= threshold
}

/** UTC calendar date used for daily digest slots. */
export function rateChangeDay(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10)
}

/**
 * Immediate subscriptions are eligible on any sweep. Daily subscriptions send
 * at most one digest per UTC calendar day: once a digest went out on `now`'s
 * date, later events wait for the next day's first sweep.
 */
export function subscriptionAllowsDelivery(
  frequency: RateSubscriptionFrequency,
  lastDigestDate: string | null,
  nowMs: number,
): boolean {
  if (frequency === 'immediate') return true
  return lastDigestDate !== rateChangeDay(nowMs)
}
