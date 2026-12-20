import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { primeRateFromKeyRate } from '@/lib/primeRate'
import {
  parsePrimeRateResponse,
  PrimeRateService,
  type FetchPrimeRate,
} from '@/server/rates/PrimeRateService'
import { handlePrimeRate, setPrimeRateService } from '@/server/rates/prime'
import { GET } from '@/app/api/rates/prime/route'

const SAMPLE = {
  currentInterest: 3.25,
  nextInterestDate: '2027-01-04T00:00:00Z',
  lastPublishedDate: '2026-11-23T15:59:58.253Z',
}

let warn: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  warn.mockRestore()
  setPrimeRateService(null)
  vi.restoreAllMocks()
})

describe('primeRateFromKeyRate', () => {
  it.each([
    [3.25, 4.75],
    [0.25, 1.75],
    [4.5, 6],
  ])('adds the 1.5 point spread to %s', (keyRate, expected) => {
    expect(primeRateFromKeyRate(keyRate)).toBe(expected)
  })

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'refuses the invalid key rate %s',
    (keyRate) => {
      expect(primeRateFromKeyRate(keyRate)).toBeNull()
    },
  )
})

describe('parsePrimeRateResponse', () => {
  it('reads the official payload and extracts date-only values', () => {
    expect(parsePrimeRateResponse(SAMPLE)).toEqual({
      keyRate: 3.25,
      primeRate: 4.75,
      asOf: '2026-11-23',
      nextDecisionDate: '2027-01-04',
    })
  })

  it('rejects a payload without a valid publication date', () => {
    expect(() =>
      parsePrimeRateResponse({ currentInterest: 3.25, lastPublishedDate: '' }),
    ).toThrow()
    expect(() =>
      parsePrimeRateResponse({ currentInterest: 3.25, lastPublishedDate: 'not-a-date' }),
    ).toThrow()
  })

  it('rejects a payload without a valid key rate', () => {
    expect(() =>
      parsePrimeRateResponse({ ...SAMPLE, currentInterest: 0 }),
    ).toThrow()
  })
})

describe('PrimeRateService', () => {
  it('serves a fresh cache without refetching', async () => {
    const fetchPrimeRate = vi.fn<FetchPrimeRate>(async () => SAMPLE)
    const service = new PrimeRateService({
      fetchPrimeRate,
      now: () => 1_000_000,
      ttlMs: 60_000,
    })

    const first = await service.getSnapshot()
    const second = await service.getSnapshot()
    expect(first).toMatchObject({ status: 'ok', keyRate: 3.25, primeRate: 4.75 })
    expect(second).toEqual(first)
    expect(fetchPrimeRate).toHaveBeenCalledTimes(1)
  })

  it('returns the last good snapshot as stale when a refresh fails', async () => {
    let now = 1_000_000
    let fail = false
    const fetchPrimeRate = vi.fn<FetchPrimeRate>(async () => {
      if (fail) throw new Error('BOI is down')
      return SAMPLE
    })
    const service = new PrimeRateService({
      fetchPrimeRate,
      now: () => now,
      ttlMs: 1_000,
    })

    const fresh = await service.getSnapshot()
    fail = true
    now += 1_001
    const stale = await service.getSnapshot()
    expect(stale.status).toBe('stale')
    expect(stale.primeRate).toBe(4.75)
    expect(stale.fetchedAt).toBe(fresh.fetchedAt)
  })

  it('returns unavailable, never a made-up rate, when no snapshot exists', async () => {
    const service = new PrimeRateService({
      fetchPrimeRate: async () => {
        throw new Error('offline')
      },
      now: () => 1_000_000,
    })

    expect(await service.getSnapshot()).toEqual({
      status: 'unavailable',
      keyRate: null,
      primeRate: null,
      asOf: null,
      nextDecisionDate: null,
      fetchedAt: null,
    })
  })
})

describe('GET /api/rates/prime', () => {
  it('returns the snapshot with a no-store header', async () => {
    const snapshot = {
      status: 'ok' as const,
      keyRate: 3.25,
      primeRate: 4.75,
      asOf: '2026-11-23',
      nextDecisionDate: '2027-01-04',
      fetchedAt: '2026-11-23T16:00:00.000Z',
    }
    setPrimeRateService({ getSnapshot: async () => snapshot })

    const response = await GET()
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual(snapshot)
  })

  it('maps an unexpected service failure to a generic 500', async () => {
    setPrimeRateService({
      getSnapshot: async () => {
        throw new Error('secret upstream detail')
      },
    })

    expect(await handlePrimeRate()).toEqual({
      status: 500,
      body: { error: 'rates unavailable' },
    })
  })
})
