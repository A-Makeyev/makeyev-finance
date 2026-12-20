import { env } from '@/config/env'
import {
  primeRateFromKeyRate,
  type PrimeRateSnapshot,
  type PrimeRateStatus,
} from '@/lib/primeRate'
import { AVERAGE_RATE_TIMEOUT_MS, AVERAGE_RATE_TTL_MS, AVERAGE_RATE_USER_AGENT } from './config'

/**
 * PrimeRateService - fetches and caches the Bank of Israel key rate.
 *
 * A fresh snapshot is served from memory until its TTL expires. If a refresh
 * fails, the last good snapshot is returned with `status: 'stale'`; if there
 * never was one, the result is `unavailable` with null rates. A rate is never
 * invented to fill a missing response.
 */

export type FetchPrimeRate = (signal: AbortSignal) => Promise<unknown>

export interface PrimeRateServiceOptions {
  fetchPrimeRate?: FetchPrimeRate
  now?: () => number
  ttlMs?: number
  timeoutMs?: number
}

interface PrimeRateData {
  keyRate: number
  primeRate: number
  asOf: string
  nextDecisionDate: string | null
}

interface CachedPrimeRate {
  data: PrimeRateData
  fetchedAt: number
  freshUntil: number
}

export class PrimeRateService {
  private readonly fetchPrimeRate: FetchPrimeRate
  private readonly now: () => number
  private readonly ttlMs: number
  private readonly timeoutMs: number
  private cache: CachedPrimeRate | null = null
  private inFlight: Promise<PrimeRateSnapshot> | null = null

  constructor(options: PrimeRateServiceOptions = {}) {
    this.fetchPrimeRate = options.fetchPrimeRate ?? fetchBoiPrimeRate
    this.now = options.now ?? Date.now
    this.ttlMs = options.ttlMs ?? AVERAGE_RATE_TTL_MS
    this.timeoutMs = options.timeoutMs ?? AVERAGE_RATE_TIMEOUT_MS
  }

  async getSnapshot(): Promise<PrimeRateSnapshot> {
    const now = this.now()
    if (this.cache && this.cache.freshUntil > now) {
      return this.payload(this.cache.data, 'ok', this.cache.fetchedAt)
    }

    if (this.inFlight) return this.inFlight
    const promise = this.refresh().finally(() => {
      this.inFlight = null
    })
    this.inFlight = promise
    return promise
  }

  private async refresh(): Promise<PrimeRateSnapshot> {
    try {
      const raw = await fetchWithTimeout(this.fetchPrimeRate, this.timeoutMs)
      const data = parsePrimeRateResponse(raw)
      const fetchedAt = this.now()
      this.cache = { data, fetchedAt, freshUntil: fetchedAt + this.ttlMs }
      return this.payload(data, 'ok', fetchedAt)
    } catch (error) {
      console.warn(
        `[rates] could not refresh the prime rate: ${
          error instanceof Error ? error.message : String(error)
        }`,
      )
      if (!this.cache) return this.unavailable()
      return this.payload(this.cache.data, 'stale', this.cache.fetchedAt)
    }
  }

  private payload(
    data: PrimeRateData,
    status: PrimeRateStatus,
    fetchedAt: number,
  ): PrimeRateSnapshot {
    return {
      status,
      keyRate: data.keyRate,
      primeRate: data.primeRate,
      asOf: data.asOf,
      nextDecisionDate: data.nextDecisionDate,
      fetchedAt: new Date(fetchedAt).toISOString(),
    }
  }

  private unavailable(): PrimeRateSnapshot {
    return {
      status: 'unavailable',
      keyRate: null,
      primeRate: null,
      asOf: null,
      nextDecisionDate: null,
      fetchedAt: null,
    }
  }
}

export function parsePrimeRateResponse(raw: unknown): PrimeRateData {
  if (!raw || typeof raw !== 'object') throw new Error('BOI response is not an object')
  const record = raw as Record<string, unknown>
  const keyRate = Number(record.currentInterest)
  const primeRate = primeRateFromKeyRate(keyRate)
  if (primeRate === null) throw new Error('BOI response has no valid currentInterest')

  const asOf = dateOnlyFromUnknown(record.lastPublishedDate)
  if (asOf === null) throw new Error('BOI response has no valid publication date')

  return {
    keyRate,
    primeRate,
    asOf,
    nextDecisionDate: dateOnlyFromUnknown(record.nextInterestDate),
  }
}

function dateOnlyFromUnknown(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim() === '') return null
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString().slice(0, 10)
}

async function fetchWithTimeout(
  fetchPrimeRate: FetchPrimeRate,
  timeoutMs: number,
): Promise<unknown> {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(new Error(`timed out after ${timeoutMs}ms`))
    }, timeoutMs)
  })

  try {
    return await Promise.race([fetchPrimeRate(controller.signal), timeout])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

async function fetchBoiPrimeRate(signal: AbortSignal): Promise<unknown> {
  const response = await fetch(env.BOI_INTEREST_URL, {
    signal,
    cache: 'no-store',
    headers: {
      accept: 'application/json',
      'user-agent': AVERAGE_RATE_USER_AGENT,
    },
  })
  if (!response.ok) throw new Error(`BOI returned HTTP ${response.status}`)
  return response.json()
}
