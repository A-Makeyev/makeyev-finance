import {
  TRACK_DEFAULT_RATE_KINDS,
  type TrackDefaultRateKind,
  type TrackDefaultRateTable,
  type TrackDefaultRateTablePayload,
  type TrackDefaultRatesResponse,
} from '@/lib/trackDefaultRates'
import {
  AVERAGE_RATE_PERSISTED_MAX_AGE_MS,
  AVERAGE_RATE_TIMEOUT_MS,
  AVERAGE_RATE_TTL_MS,
  AVERAGE_RATE_USER_AGENT,
  TRACK_DEFAULT_RATE_WORKBOOK_URLS,
} from './config'
import { isWorkbookContainer, parseTrackDefaultRateWorkbook } from './parseTrackDefaults'
import { loadTrackDefaultRates, saveTrackDefaultRates } from './persistence'

/**
 * TrackDefaultRatesService - fetches, parses and caches the two BOI
 * housing-credit workbooks that publish track-type default rates.
 *
 * Mirrors AverageRatesService: each workbook is independent and degrades
 * fresh cache -> last cached table (stale) -> disk-persisted table (stale) ->
 * unavailable. A number is never invented to fill a missing table.
 */

export type FetchTrackDefaultWorkbook = (
  kind: TrackDefaultRateKind,
  signal: AbortSignal,
) => Promise<Uint8Array>

export interface TrackDefaultRatesServiceOptions {
  fetchWorkbook?: FetchTrackDefaultWorkbook
  now?: () => number
  ttlMs?: number
  timeoutMs?: number
  persist?: boolean
}

interface CachedTable {
  table: TrackDefaultRateTable
  fetchedAt: number
  freshUntil: number
}

export class TrackDefaultRatesService {
  private readonly fetchWorkbook: FetchTrackDefaultWorkbook
  private readonly now: () => number
  private readonly ttlMs: number
  private readonly timeoutMs: number
  private readonly persist: boolean

  private readonly cache = new Map<TrackDefaultRateKind, CachedTable>()
  private readonly inFlight = new Map<TrackDefaultRateKind, Promise<TrackDefaultRateTablePayload>>()
  private persistedTables: Partial<Record<TrackDefaultRateKind, TrackDefaultRateTable>> = {}
  private persistedAt: number | null = null

  constructor(options: TrackDefaultRatesServiceOptions = {}) {
    this.fetchWorkbook = options.fetchWorkbook ?? fetchBoiWorkbook
    this.now = options.now ?? Date.now
    this.ttlMs = options.ttlMs ?? AVERAGE_RATE_TTL_MS
    this.timeoutMs = options.timeoutMs ?? AVERAGE_RATE_TIMEOUT_MS
    this.persist = options.persist ?? true

    if (this.persist) {
      const stored = loadTrackDefaultRates()
      const now = this.now()
      if (stored && now - stored.savedAt <= AVERAGE_RATE_PERSISTED_MAX_AGE_MS) {
        this.persistedTables = stored.tables
        this.persistedAt = stored.savedAt
      }
    }
  }

  async getSnapshot(): Promise<TrackDefaultRatesResponse> {
    const tables = await Promise.all(
      TRACK_DEFAULT_RATE_KINDS.map((kind) => this.getTable(kind)),
    )
    return { tables }
  }

  private async getTable(kind: TrackDefaultRateKind): Promise<TrackDefaultRateTablePayload> {
    const now = this.now()
    const cached = this.cache.get(kind)
    if (cached && cached.freshUntil > now) {
      return this.payload(kind, cached.table, 'ok', cached.fetchedAt)
    }

    const existing = this.inFlight.get(kind)
    if (existing) return existing

    const promise = this.refresh(kind).finally(() => this.inFlight.delete(kind))
    this.inFlight.set(kind, promise)
    return promise
  }

  private async refresh(kind: TrackDefaultRateKind): Promise<TrackDefaultRateTablePayload> {
    const cached = this.cache.get(kind)

    try {
      const bytes = await fetchWithTimeout(this.fetchWorkbook, kind, this.timeoutMs)
      const table = parseTrackDefaultRateWorkbook(bytes, kind)
      const fetchedAt = this.now()
      this.cache.set(kind, {
        table,
        fetchedAt,
        freshUntil: fetchedAt + this.ttlMs,
      })
      this.remember(table)
      return this.payload(kind, table, 'ok', fetchedAt)
    } catch (error) {
      console.warn(
        `[rates] could not refresh ${kind} default rates: ${
          error instanceof Error ? error.message : String(error)
        }`,
      )

      const fallback = cached?.table ?? this.persistedTables[kind]
      if (!fallback) return this.unavailable(kind)

      const fetchedAt = cached?.fetchedAt ?? this.persistedAt
      return this.payload(kind, fallback, 'stale', fetchedAt)
    }
  }

  private payload(
    kind: TrackDefaultRateKind,
    table: TrackDefaultRateTable,
    status: TrackDefaultRateTablePayload['status'],
    fetchedAt: number | null,
  ): TrackDefaultRateTablePayload {
    return {
      kind,
      status,
      asOf: table.asOf,
      fetchedAt: fetchedAt === null ? null : new Date(fetchedAt).toISOString(),
      rates: table.rates,
    }
  }

  private unavailable(kind: TrackDefaultRateKind): TrackDefaultRateTablePayload {
    return {
      kind,
      status: 'unavailable',
      asOf: null,
      fetchedAt: null,
      rates: {},
    }
  }

  private remember(table: TrackDefaultRateTable): void {
    if (!this.persist) return
    this.persistedTables = { ...this.persistedTables, [table.kind]: table }
    this.persistedAt = this.now()
    saveTrackDefaultRates(this.persistedTables, this.persistedAt)
  }
}

async function fetchWithTimeout(
  fetchWorkbook: FetchTrackDefaultWorkbook,
  kind: TrackDefaultRateKind,
  timeoutMs: number,
): Promise<Uint8Array> {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(new Error(`timed out after ${timeoutMs}ms`))
    }, timeoutMs)
  })

  try {
    return await Promise.race([fetchWorkbook(kind, controller.signal), timeout])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

async function fetchBoiWorkbook(
  kind: TrackDefaultRateKind,
  signal: AbortSignal,
): Promise<Uint8Array> {
  const response = await fetch(TRACK_DEFAULT_RATE_WORKBOOK_URLS[kind], {
    signal,
    cache: 'no-store',
    headers: {
      accept: 'application/vnd.ms-excel,*/*;q=0.8',
      'user-agent': AVERAGE_RATE_USER_AGENT,
    },
  })

  if (!response.ok) {
    throw new Error(`BOI returned HTTP ${response.status}`)
  }

  const contentType = response.headers.get('content-type') ?? ''
  if (/text\/html/i.test(contentType)) {
    throw new Error('BOI returned HTML instead of a workbook')
  }

  const bytes = new Uint8Array(await response.arrayBuffer())
  if (!isWorkbookContainer(bytes)) {
    throw new Error('BOI response is not a workbook file')
  }
  return bytes
}
