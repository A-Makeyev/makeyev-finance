import fs from 'node:fs'
import path from 'node:path'
import * as XLSX from 'xlsx'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_RATE_TRACK_TYPES,
  defaultRatesFromSnapshot,
  isDefaultRateTrackType,
  isValidDefaultRate,
  roundDefaultRate,
  type TrackDefaultRateKind,
  type TrackDefaultRatesResponse,
} from '@/lib/trackDefaultRates'
import { parseTrackDefaultRateWorkbook } from '@/server/rates/parseTrackDefaults'
import { RateParseError } from '@/server/rates/parse'

const FIXTURES = path.join(process.cwd(), 'tests', 'fixtures', 'rates')

function fixture(name: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(path.join(FIXTURES, name)))
}

interface RowInput {
  month: string
  fixed: unknown
  addition: unknown
  anchor: unknown
}

function workbookFromRows(
  kind: TrackDefaultRateKind,
  rows: RowInput[],
  sheetName?: string,
): Uint8Array {
  const indexed = kind === 'indexed'
  const sheet = sheetName ?? (indexed ? 'L11.1' : 'L11.2')
  const width = indexed ? 12 : 16
  const dateColumn = indexed ? 11 : 15
  const fixedColumn = indexed ? 9 : 13
  const additionColumn = indexed ? 5 : 9
  const anchorColumn = indexed ? 6 : 10
  const aoa: unknown[][] = [
    ['Bank of Israel housing credit'],
    ['Published', '2026-11'],
  ]
  for (const row of rows) {
    const values = Array<unknown>(width).fill(null)
    values[dateColumn] = row.month
    values[fixedColumn] = row.fixed
    values[additionColumn] = row.addition
    values[anchorColumn] = row.anchor
    aoa.push(values)
  }
  const worksheet = XLSX.utils.aoa_to_sheet(aoa)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, sheet)
  const written = XLSX.write(workbook, { bookType: 'biff8', type: 'array' }) as ArrayBuffer
  return new Uint8Array(written)
}

describe('track default rate helpers', () => {
  it('accepts only finite percentages strictly between 0 and 100', () => {
    expect(isValidDefaultRate(0.01)).toBe(true)
    expect(isValidDefaultRate(4.78)).toBe(true)
    expect(isValidDefaultRate(99.99)).toBe(true)
    expect(isValidDefaultRate(0)).toBe(false)
    expect(isValidDefaultRate(100)).toBe(false)
    expect(isValidDefaultRate(-1)).toBe(false)
    expect(isValidDefaultRate(Number.NaN)).toBe(false)
    expect(isValidDefaultRate(Number.POSITIVE_INFINITY)).toBe(false)
    expect(isValidDefaultRate('4.78')).toBe(false)
  })

  it('rounds computed rates to two decimals', () => {
    expect(roundDefaultRate(4.7849)).toBe(4.78)
    expect(roundDefaultRate(4.785)).toBe(4.79)
    expect(roundDefaultRate(4.372268)).toBe(4.37)
    expect(roundDefaultRate(3.26451)).toBe(3.26)
  })

  it('knows the non-prime track types seeded from the workbooks', () => {
    expect(DEFAULT_RATE_TRACK_TYPES).toEqual([
      'fixed',
      'variable5y',
      'variable',
      'fixedIndexed',
      'variableIndexed5y',
      'variableIndexed',
    ])
    expect(isDefaultRateTrackType('fixed')).toBe(true)
    expect(isDefaultRateTrackType('variableIndexed5y')).toBe(true)
    expect(isDefaultRateTrackType('prime')).toBe(false)
  })

  it('flattens only ok/stale tables into a per-type live map', () => {
    const snapshot: TrackDefaultRatesResponse = {
      tables: [
        {
          kind: 'indexed',
          status: 'ok',
          asOf: '2026-11',
          fetchedAt: '2026-12-13T00:00:00.000Z',
          rates: { fixedIndexed: 3.35, variableIndexed5y: 3.26, variableIndexed: 3.26 },
        },
        {
          kind: 'unindexed',
          status: 'stale',
          asOf: '2026-10',
          fetchedAt: '2026-11-13T00:00:00.000Z',
          rates: { fixed: 4.78, variable5y: 4.37, variable: 4.37 },
        },
      ],
    }
    expect(defaultRatesFromSnapshot(snapshot)).toEqual({
      fixedIndexed: 3.35,
      variableIndexed5y: 3.26,
      variableIndexed: 3.26,
      fixed: 4.78,
      variable5y: 4.37,
      variable: 4.37,
    })
  })

  it('skips unavailable, malformed and out-of-range tables and rates', () => {
    expect(defaultRatesFromSnapshot(null)).toEqual({})
    expect(defaultRatesFromSnapshot({ tables: [] })).toEqual({})
    const snapshot = {
      tables: [
        {
          kind: 'indexed',
          status: 'unavailable',
          asOf: null,
          fetchedAt: null,
          rates: { fixedIndexed: 3.35 },
        },
        {
          kind: 'unindexed',
          status: 'ok',
          asOf: '2026-11',
          fetchedAt: null,
          rates: { fixed: 4.78, variable5y: 0, variable: 100 },
        },
        {
          kind: 'unknown',
          status: 'ok',
          asOf: '2026-11',
          fetchedAt: null,
          rates: { fixed: 1 },
        },
        null,
      ],
    } as unknown as TrackDefaultRatesResponse
    expect(defaultRatesFromSnapshot(snapshot)).toEqual({ fixed: 4.78 })
  })
})

describe('the real track-default workbooks', () => {
  it('parses n11a (indexed) to the official 2026-11 fixed and variable rates', () => {
    const table = parseTrackDefaultRateWorkbook(fixture('n11a-2026-11.xls'), 'indexed')
    expect(table).toEqual({
      kind: 'indexed',
      asOf: '2026-11',
      rates: {
        fixedIndexed: 3.35,
        variableIndexed5y: 3.26,
        variableIndexed: 3.26,
      },
    })
  })

  it('parses n11b (unindexed) to the official 2026-11 fixed and variable rates', () => {
    const table = parseTrackDefaultRateWorkbook(fixture('n11b-2026-11.xls'), 'unindexed')
    expect(table).toEqual({
      kind: 'unindexed',
      asOf: '2026-11',
      rates: {
        fixed: 4.78,
        variable5y: 4.37,
        variable: 4.37,
      },
    })
  })
})

describe('track-default workbook edge cases', () => {
  it('picks the newest month by value, not row order', () => {
    const bytes = workbookFromRows('indexed', [
      { month: '2026-09', fixed: 3.1, addition: 1, anchor: 2.1 },
      { month: '2026-11', fixed: 3.3, addition: 1.1, anchor: 2.2 },
      { month: '2026-10', fixed: 3.2, addition: 1.05, anchor: 2.15 },
    ])
    const table = parseTrackDefaultRateWorkbook(bytes, 'indexed')
    expect(table.asOf).toBe('2026-11')
    expect(table.rates.fixedIndexed).toBe(3.3)
    expect(table.rates.variableIndexed5y).toBe(3.3)
    expect(table.rates.variableIndexed).toBe(3.3)
  })

  it('sums the margin and anchor and rounds to two decimals', () => {
    const bytes = workbookFromRows('unindexed', [
      { month: '2026-11', fixed: 4.567, addition: 1.234, anchor: 4.567 },
    ])
    const table = parseTrackDefaultRateWorkbook(bytes, 'unindexed')
    expect(table.rates).toEqual({
      fixed: 4.57,
      variable5y: 5.8,
      variable: 5.8,
    })
  })

  it('supports a negative margin and percent text cells', () => {
    const bytes = workbookFromRows('unindexed', [
      { month: '2026-11', fixed: '4.78%', addition: '-0.5%', anchor: '4.2%' },
    ])
    const table = parseTrackDefaultRateWorkbook(bytes, 'unindexed')
    expect(table.rates).toEqual({
      fixed: 4.78,
      variable5y: 3.7,
      variable: 3.7,
    })
  })

  it('keeps the first row for a duplicated publication month', () => {
    const bytes = workbookFromRows('indexed', [
      { month: '2026-11', fixed: 3.3, addition: 1, anchor: 2.2 },
      { month: '2026-11', fixed: 9.9, addition: 1, anchor: 2.2 },
    ])
    const table = parseTrackDefaultRateWorkbook(bytes, 'indexed')
    expect(table.rates.fixedIndexed).toBe(3.3)
  })

  it('skips invalid rows but still uses a valid row', () => {
    const bytes = workbookFromRows('unindexed', [
      { month: '2026-11', fixed: 0, addition: 1, anchor: 4 },
      { month: '2026-10', fixed: 4.5, addition: 1, anchor: 0 },
      { month: '2026-09', fixed: 4.4, addition: -100, anchor: 4 },
      { month: '2026-08', fixed: 4.3, addition: 1, anchor: 3.2 },
    ])
    const table = parseTrackDefaultRateWorkbook(bytes, 'unindexed')
    expect(table.asOf).toBe('2026-08')
    expect(table.rates.fixed).toBe(4.3)
    expect(table.rates.variable).toBe(4.2)
  })

  it('rejects the wrong sheet name as an unexpected shape', () => {
    const bytes = workbookFromRows(
      'indexed',
      [{ month: '2026-11', fixed: 3.3, addition: 1, anchor: 2.2 }],
      'L11.2',
    )
    try {
      parseTrackDefaultRateWorkbook(bytes, 'indexed')
      throw new Error('expected a parse error')
    } catch (error) {
      expect(error).toBeInstanceOf(RateParseError)
      expect((error as RateParseError).code).toBe('unexpected-shape')
    }
  })

  it('reports a workbook with no month rows as no-rows', () => {
    const sheet = XLSX.utils.aoa_to_sheet([['Bank of Israel'], ['Published', '2026-11']])
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, sheet, 'L11.1')
    const bytes = new Uint8Array(
      XLSX.write(workbook, { bookType: 'biff8', type: 'array' }) as ArrayBuffer,
    )
    try {
      parseTrackDefaultRateWorkbook(bytes, 'indexed')
      throw new Error('expected a parse error')
    } catch (error) {
      expect((error as RateParseError).code).toBe('no-rows')
    }
  })

  it('reports month rows with no usable layout as an unexpected shape', () => {
    const bytes = workbookFromRows('unindexed', [
      { month: '2026-11', fixed: null, addition: null, anchor: null },
    ])
    try {
      parseTrackDefaultRateWorkbook(bytes, 'unindexed')
      throw new Error('expected a parse error')
    } catch (error) {
      expect((error as RateParseError).code).toBe('unexpected-shape')
    }
  })

  it('reports non-workbook bytes as malformed', () => {
    try {
      parseTrackDefaultRateWorkbook(new Uint8Array([1, 2, 3, 4]), 'indexed')
      throw new Error('expected a parse error')
    } catch (error) {
      expect((error as RateParseError).code).toBe('malformed-workbook')
    }
  })
})
