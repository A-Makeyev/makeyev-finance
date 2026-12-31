import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import {
  TrackDefaultRatesService,
  type FetchTrackDefaultWorkbook,
} from '@/server/rates/TrackDefaultRatesService'
import type { TrackDefaultRateKind } from '@/lib/trackDefaultRates'

/**
 * Service tests: per-workbook independence, TTL caching, in-flight collapsing,
 * stale fallback and disk persistence. The fetcher is injected so no test
 * touches the BOI site.
 */

const FIXTURES = path.join(process.cwd(), 'tests', 'fixtures', 'rates')

function fixture(kind: TrackDefaultRateKind): Uint8Array {
  const name = kind === 'indexed' ? 'n11a-2026-11.xls' : 'n11b-2026-11.xls'
  return new Uint8Array(fs.readFileSync(path.join(FIXTURES, name)))
}

function bytesByKind(): Record<TrackDefaultRateKind, Uint8Array> {
  return { indexed: fixture('indexed'), unindexed: fixture('unindexed') }
}

function fetcher(): Mock<FetchTrackDefaultWorkbook> {
  const bytes = bytesByKind()
  return vi.fn<FetchTrackDefaultWorkbook>(async (kind) => bytes[kind])
}

let warn: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  warn.mockRestore()
  vi.restoreAllMocks()
  delete process.env.RATES_CACHE_DIR
})

describe('TrackDefaultRatesService', () => {
  it('returns both official 2026-11 tables', async () => {
    const now = Date.UTC(2026, 11, 31, 12, 0, 0)
    const service = new TrackDefaultRatesService({
      fetchWorkbook: fetcher(),
      now: () => now,
      persist: false,
    })

    const snapshot = await service.getSnapshot()
    expect(snapshot.tables.map((table) => table.kind)).toEqual(['indexed', 'unindexed'])
    for (const table of snapshot.tables) {
      expect(table.status).toBe('ok')
      expect(table.asOf).toBe('2026-11')
      expect(table.fetchedAt).toBe(new Date(now).toISOString())
    }
    expect(snapshot.tables[0].rates).toEqual({
      fixedIndexed: 3.35,
      variableIndexed5y: 3.26,
      variableIndexed: 3.26,
    })
    expect(snapshot.tables[1].rates).toEqual({
      fixed: 4.78,
      variable5y: 4.37,
      variable: 4.37,
    })
  })

  it('serves a fresh cache without refetching', async () => {
    const now = 1_000_000
    const fetchWorkbook = fetcher()
    const service = new TrackDefaultRatesService({
      fetchWorkbook,
      now: () => now,
      ttlMs: 60_000,
      persist: false,
    })

    await service.getSnapshot()
    await service.getSnapshot()
    expect(fetchWorkbook).toHaveBeenCalledTimes(2)
    expect(fetchWorkbook).toHaveBeenCalledWith('indexed', expect.any(AbortSignal))
    expect(fetchWorkbook).toHaveBeenCalledWith('unindexed', expect.any(AbortSignal))
  })

  it('refetches after the TTL expires', async () => {
    let now = 1_000_000
    const fetchWorkbook = fetcher()
    const service = new TrackDefaultRatesService({
      fetchWorkbook,
      now: () => now,
      ttlMs: 1_000,
      persist: false,
    })

    await service.getSnapshot()
    now += 1_001
    await service.getSnapshot()
    expect(fetchWorkbook).toHaveBeenCalledTimes(4)
  })

  it('collapses concurrent requests into one fetch per workbook', async () => {
    const fetchWorkbook = fetcher()
    const service = new TrackDefaultRatesService({
      fetchWorkbook,
      now: () => 1_000_000,
      persist: false,
    })

    await Promise.all([service.getSnapshot(), service.getSnapshot()])
    expect(fetchWorkbook).toHaveBeenCalledTimes(2)
  })

  it('keeps the working table when only one workbook fails', async () => {
    const bytes = bytesByKind()
    const fetchWorkbook = vi.fn<FetchTrackDefaultWorkbook>(async (kind) => {
      if (kind === 'indexed') throw new Error('indexed is down')
      return bytes[kind]
    })
    const service = new TrackDefaultRatesService({
      fetchWorkbook,
      now: () => 1_000_000,
      persist: false,
    })

    const snapshot = await service.getSnapshot()
    expect(snapshot.tables[0]).toMatchObject({
      kind: 'indexed',
      status: 'unavailable',
      asOf: null,
      fetchedAt: null,
      rates: {},
    })
    expect(snapshot.tables[1].status).toBe('ok')
    expect(snapshot.tables[1].rates.fixed).toBe(4.78)
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('falls back to the last cached table and flags it stale', async () => {
    let now = 1_000_000
    let fail = false
    const bytes = bytesByKind()
    const fetchWorkbook = vi.fn<FetchTrackDefaultWorkbook>(async (kind) => {
      if (fail) throw new Error('BOI is down')
      return bytes[kind]
    })
    const service = new TrackDefaultRatesService({
      fetchWorkbook,
      now: () => now,
      ttlMs: 1_000,
      persist: false,
    })

    const first = await service.getSnapshot()
    fail = true
    now += 1_001
    const second = await service.getSnapshot()

    expect(first.tables[0].status).toBe('ok')
    expect(second.tables[0].status).toBe('stale')
    expect(second.tables[0].fetchedAt).toBe(first.tables[0].fetchedAt)
    expect(second.tables[0].rates).toEqual(first.tables[0].rates)
    expect(second.tables[1].status).toBe('stale')
  })

  it('marks a table unavailable after a timeout, without hanging', async () => {
    const fetchWorkbook = vi.fn<FetchTrackDefaultWorkbook>(
      () => new Promise<Uint8Array>(() => {}),
    )
    const service = new TrackDefaultRatesService({
      fetchWorkbook,
      timeoutMs: 10,
      persist: false,
    })

    const snapshot = await service.getSnapshot()
    expect(snapshot.tables.every((table) => table.status === 'unavailable')).toBe(true)
    expect(warn).toHaveBeenCalledTimes(2)
  })

  it('persists successful tables and serves them stale after a restart', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'default-rates-'))
    process.env.RATES_CACHE_DIR = dir
    const now = Date.UTC(2026, 11, 31, 12, 0, 0)

    try {
      const first = new TrackDefaultRatesService({
        fetchWorkbook: fetcher(),
        now: () => now,
        persist: true,
      })
      const fresh = await first.getSnapshot()
      expect(fs.existsSync(path.join(dir, 'track-default-rates.json'))).toBe(true)

      const offline = new TrackDefaultRatesService({
        fetchWorkbook: vi.fn<FetchTrackDefaultWorkbook>(async () => {
          throw new Error('offline')
        }),
        now: () => now,
        persist: true,
      })
      const stale = await offline.getSnapshot()
      expect(stale.tables[0].status).toBe('stale')
      expect(stale.tables[0].rates).toEqual(fresh.tables[0].rates)
      expect(stale.tables[0].asOf).toBe('2026-11')
      expect(stale.tables[0].fetchedAt).toBe(new Date(now).toISOString())
      expect(stale.tables[1].status).toBe('stale')
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  it('ignores a persisted snapshot older than six weeks', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'default-rates-'))
    process.env.RATES_CACHE_DIR = dir
    const savedAt = Date.UTC(2026, 0, 1)

    try {
      const first = new TrackDefaultRatesService({
        fetchWorkbook: fetcher(),
        now: () => savedAt,
        persist: true,
      })
      await first.getSnapshot()

      const offline = new TrackDefaultRatesService({
        fetchWorkbook: vi.fn<FetchTrackDefaultWorkbook>(async () => {
          throw new Error('offline')
        }),
        now: () => savedAt + 46 * 24 * 60 * 60 * 1000,
        persist: true,
      })
      const snapshot = await offline.getSnapshot()
      expect(snapshot.tables.every((table) => table.status === 'unavailable')).toBe(true)
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
})
