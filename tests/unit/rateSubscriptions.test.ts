import { describe, expect, it } from 'vitest'
import {
  ALL_AVERAGE_RATE_BUCKET_IDS,
  RATE_WATCH_SOURCE_URLS,
  buildVerifiedRateValues,
  bucketsForWatchSource,
  detectRateChange,
  isValidWatchBucket,
  rateChangeDay,
  rateChangeMatchesSubscription,
  rateWatchKey,
  roundPercentagePoints,
  subscriptionAllowsDelivery,
  type RateWatchSource,
  type VerifiedRateValue,
} from '@/lib/rateSubscriptions'
import type { AverageRateTablePayload } from '@/lib/averageRates'
import type { PrimeRateSnapshot } from '@/lib/primeRate'

const PRIME_OK: PrimeRateSnapshot = {
  status: 'ok',
  keyRate: 4.5,
  primeRate: 6,
  asOf: '2026-12-01',
  nextDecisionDate: '2027-01-04',
  fetchedAt: '2026-12-01T10:00:00.000Z',
}

function table(
  kind: 'indexed' | 'nonIndexed',
  status: AverageRateTablePayload['status'],
  values: Partial<Record<string, number>>,
  validFrom = '2026-12-01',
): AverageRateTablePayload {
  return {
    kind,
    status,
    rows: [{ validFrom, periodToDueDate: null, average: 4, buckets: values }],
    buckets: [...bucketsForWatchSource(kind === 'indexed' ? 'average_indexed' : 'average_nonIndexed')],
    asOf: status === 'ok' ? validFrom : null,
    fetchedAt: status === 'ok' ? '2026-12-01T10:00:00.000Z' : null,
  }
}

describe('rate watch sources and buckets', () => {
  it('allows prime only without a bucket and validates average buckets per table', () => {
    expect(isValidWatchBucket('prime', null)).toBe(true)
    expect(isValidWatchBucket('prime', 'over25')).toBe(false)
    expect(isValidWatchBucket('average_indexed', null)).toBe(false)
    expect(isValidWatchBucket('average_indexed', 'upTo5')).toBe(true)
    expect(isValidWatchBucket('average_indexed', 'upTo1')).toBe(false)
    expect(isValidWatchBucket('average_nonIndexed', 'upTo1')).toBe(true)
    expect(isValidWatchBucket('average_nonIndexed', 'upTo5')).toBe(false)
    expect(bucketsForWatchSource('prime')).toEqual([])
    expect(ALL_AVERAGE_RATE_BUCKET_IDS).toContain('upTo5')
    expect(ALL_AVERAGE_RATE_BUCKET_IDS).toContain('upTo1')
  })

  it('builds stable watch keys', () => {
    expect(rateWatchKey('prime', null)).toBe('prime')
    expect(rateWatchKey('average_indexed', 'over25')).toBe('average_indexed:over25')
    expect(rateWatchKey('average_nonIndexed', 'upTo1')).toBe('average_nonIndexed:upTo1')
  })
})

describe('buildVerifiedRateValues', () => {
  it('takes only fresh ok snapshots and exposes every published bucket', () => {
    const values = buildVerifiedRateValues(PRIME_OK, [
      table('indexed', 'ok', { over25: 4.25, upTo5: 3.9, upTo1: 9.9 }),
      table('nonIndexed', 'stale', { upTo1: 5.1 }),
    ])
    expect(values).toEqual([
      {
        watchKey: 'prime',
        source: 'prime',
        bucket: null,
        value: 6,
        asOf: '2026-12-01',
        classification: 'official',
        sourceUrl: RATE_WATCH_SOURCE_URLS.prime,
      },
      {
        watchKey: 'average_indexed:over25',
        source: 'average_indexed',
        bucket: 'over25',
        value: 4.25,
        asOf: '2026-12-01',
        classification: 'official',
        sourceUrl: RATE_WATCH_SOURCE_URLS.average_indexed,
      },
      {
        watchKey: 'average_indexed:upTo5',
        source: 'average_indexed',
        bucket: 'upTo5',
        value: 3.9,
        asOf: '2026-12-01',
        classification: 'official',
        sourceUrl: RATE_WATCH_SOURCE_URLS.average_indexed,
      },
    ])
  })

  it('drops stale, unavailable, out-of-range and undated values', () => {
    expect(
      buildVerifiedRateValues(
        { ...PRIME_OK, status: 'stale' },
        [table('indexed', 'unavailable', { over25: 4.25 })],
      ),
    ).toEqual([])
    expect(
      buildVerifiedRateValues(
        { ...PRIME_OK, primeRate: 0 },
        [table('indexed', 'ok', { over25: 0, upTo5: 101, '20to25': Number.NaN })],
      ),
    ).toEqual([])
    expect(
      buildVerifiedRateValues(
        { ...PRIME_OK, asOf: '2026-02-30' },
        [table('indexed', 'ok', { over25: 4.25 }, '2026-02-30')],
      ),
    ).toEqual([])
    expect(buildVerifiedRateValues(null, [])).toEqual([])
  })
})

describe('detectRateChange', () => {
  const snapshot: VerifiedRateValue = {
    watchKey: 'prime',
    source: 'prime',
    bucket: null,
    value: 6.25,
    asOf: '2027-01-04',
    classification: 'official',
    sourceUrl: RATE_WATCH_SOURCE_URLS.prime,
  }

  it('treats the first observation as a baseline and ignores unchanged or older dates', () => {
    expect(detectRateChange(snapshot, null)).toBeNull()
    expect(detectRateChange(snapshot, { value: 6.25, asOf: '2026-12-01' })).toBeNull()
    expect(detectRateChange(snapshot, { value: 6, asOf: '2027-02-01' })).toBeNull()
    expect(detectRateChange(snapshot, { value: 6, asOf: 'bad-date' })).toBeNull()
  })

  it('reports old, new, rounded points and a stable event key for a real change', () => {
    expect(detectRateChange(snapshot, { value: 6, asOf: '2026-12-01' })).toEqual({
      eventKey: 'prime:2027-01-04:6:6.25',
      watchKey: 'prime',
      source: 'prime',
      bucket: null,
      oldValue: 6,
      newValue: 6.25,
      changePp: 0.25,
      asOf: '2027-01-04',
      classification: 'official',
      sourceUrl: RATE_WATCH_SOURCE_URLS.prime,
    })
  })

  it('alerts once for a corrected value on the same as-of date', () => {
    const change = detectRateChange(
      { ...snapshot, value: 6.3 },
      { value: 6.25, asOf: '2027-01-04' },
    )
    expect(change?.eventKey).toBe('prime:2027-01-04:6.25:6.3')
    expect(change?.changePp).toBe(0.05)
    expect(
      detectRateChange({ ...snapshot, value: 6.3 }, { value: 6.3, asOf: '2027-01-04' }),
    ).toBeNull()
  })

  it('rounds percentage point changes to four decimals', () => {
    expect(roundPercentagePoints(0.1 + 0.2)).toBe(0.3)
    expect(roundPercentagePoints(-0.123456)).toBe(-0.1235)
  })
})

describe('subscription matching and digest slots', () => {
  const subscription = {
    source: 'average_nonIndexed' as RateWatchSource,
    bucket: 'upTo5' as const,
    thresholdPp: 0.25 as number | null,
  }
  const change = { watchKey: 'average_nonIndexed:upTo5', changePp: 0.25 }

  it('matches only the same watch key and applies the absolute threshold', () => {
    expect(rateChangeMatchesSubscription(change, subscription)).toBe(true)
    expect(rateChangeMatchesSubscription(change, { ...subscription, thresholdPp: 0.26 })).toBe(false)
    expect(rateChangeMatchesSubscription(change, { ...subscription, thresholdPp: 0.1 })).toBe(true)
    expect(rateChangeMatchesSubscription(change, { ...subscription, thresholdPp: null })).toBe(true)
    expect(rateChangeMatchesSubscription(change, { ...subscription, thresholdPp: 0 })).toBe(true)
    expect(rateChangeMatchesSubscription({ ...change, changePp: -0.25 }, subscription)).toBe(true)
    expect(rateChangeMatchesSubscription({ ...change, changePp: 0 }, subscription)).toBe(false)
    expect(
      rateChangeMatchesSubscription(change, { ...subscription, bucket: 'upTo1' }),
    ).toBe(false)
    expect(
      rateChangeMatchesSubscription(
        { watchKey: 'prime', changePp: 0.5 },
        { source: 'prime', bucket: null, thresholdPp: 0.5 },
      ),
    ).toBe(true)
  })

  it('allows immediate sends on every sweep and one daily digest per UTC day', () => {
    const now = Date.UTC(2026, 11, 24, 12, 0, 0)
    expect(rateChangeDay(now)).toBe('2026-12-24')
    expect(subscriptionAllowsDelivery('immediate', '2026-12-24', now)).toBe(true)
    expect(subscriptionAllowsDelivery('daily', null, now)).toBe(true)
    expect(subscriptionAllowsDelivery('daily', '2026-12-23', now)).toBe(true)
    expect(subscriptionAllowsDelivery('daily', '2026-12-24', now)).toBe(false)
  })
})
