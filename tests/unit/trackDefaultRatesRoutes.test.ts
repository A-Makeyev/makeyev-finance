import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TrackDefaultRatesResponse } from '@/lib/trackDefaultRates'
import {
  handleTrackDefaultRates,
  setTrackDefaultRatesService,
} from '@/server/rates/defaults'
import { GET } from '@/app/api/rates/defaults/route'

function sampleResponse(): TrackDefaultRatesResponse {
  return {
    tables: [
      {
        kind: 'indexed',
        status: 'ok',
        asOf: '2026-11',
        fetchedAt: '2026-12-31T12:00:00.000Z',
        rates: { fixedIndexed: 3.35, variableIndexed5y: 3.26, variableIndexed: 3.26 },
      },
      {
        kind: 'unindexed',
        status: 'unavailable',
        asOf: null,
        fetchedAt: null,
        rates: {},
      },
    ],
  }
}

afterEach(() => {
  setTrackDefaultRatesService(null)
  vi.restoreAllMocks()
})

describe('GET /api/rates/defaults', () => {
  it('returns the normalized snapshot with a no-store header', async () => {
    const body = sampleResponse()
    setTrackDefaultRatesService({ getSnapshot: async () => body })

    const response = await GET()
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual(body)
  })

  it('does not expose workbook URLs or provider payloads', async () => {
    setTrackDefaultRatesService({ getSnapshot: async () => sampleResponse() })
    const response = await GET()
    const json = (await response.json()) as Record<string, unknown>
    expect(Object.keys(json).sort()).toEqual(['tables'])
    expect(JSON.stringify(json)).not.toContain('n11a')
    expect(JSON.stringify(json)).not.toContain('n11b')
    expect(JSON.stringify(json)).not.toContain('boi.org.il')
  })

  it('maps an unexpected service failure to a generic 500', async () => {
    setTrackDefaultRatesService({
      getSnapshot: async () => {
        throw new Error('secret upstream detail')
      },
    })

    const result = await handleTrackDefaultRates()
    expect(result).toEqual({ status: 500, body: { error: 'rates unavailable' } })
  })
})
