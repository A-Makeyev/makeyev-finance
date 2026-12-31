import * as XLSX from 'xlsx'
import {
  roundDefaultRate,
  type DefaultRateTrackType,
  type TrackDefaultRateKind,
  type TrackDefaultRateTable,
} from '@/lib/trackDefaultRates'
import { RateParseError, rateCellToNumber } from './parse'

/**
 * Parser for the Bank of Israel's two monthly housing-credit workbooks that
 * back the track-type default rates:
 *   - n11a.xls, sheet L11.1: CPI-indexed mortgages (columns up to date 11)
 *   - n11b.xls, sheet L11.2: unindexed mortgages (columns up to date 15)
 *
 * Each workbook publishes one row per reporting month, newest first, but the
 * parser picks the newest valid month by value rather than row position. The
 * layout is fixed and validated: a changed sheet name, date column or rate
 * column fails loudly as an unexpected shape instead of reading the wrong
 * cell as a rate. The unindexed variable rate is reported as a margin above
 * (or below) an anchor rate, so its rate is their sum.
 */

interface TrackDefaultRateLayout {
  sheetName: string
  dateColumn: number
  fixedColumn: number
  variableAdditionColumn: number
  variableAnchorColumn: number
  fixedType: DefaultRateTrackType
  variableTypes: readonly [DefaultRateTrackType, DefaultRateTrackType]
}

const LAYOUTS: Record<TrackDefaultRateKind, TrackDefaultRateLayout> = {
  indexed: {
    sheetName: 'L11.1',
    dateColumn: 11,
    fixedColumn: 9,
    variableAdditionColumn: 5,
    variableAnchorColumn: 6,
    fixedType: 'fixedIndexed',
    variableTypes: ['variableIndexed5y', 'variableIndexed'],
  },
  unindexed: {
    sheetName: 'L11.2',
    dateColumn: 15,
    fixedColumn: 13,
    variableAdditionColumn: 9,
    variableAnchorColumn: 10,
    fixedType: 'fixed',
    variableTypes: ['variable5y', 'variable'],
  },
}

const PUBLICATION_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

/**
 * True for the two workbook containers the BOI serves for these tables: an
 * OLE compound document (BIFF8 .xls) or a ZIP container (.xlsx, which the
 * n11a/n11b links currently return under a .xls name). SheetJS reads both.
 */
export function isWorkbookContainer(data: Uint8Array): boolean {
  if (data.byteLength < 8) return false
  const ole = data[0] === 0xd0 && data[1] === 0xcf && data[2] === 0x11 && data[3] === 0xe0
  const zip = data[0] === 0x50 && data[1] === 0x4b && data[2] === 0x03 && data[3] === 0x04
  return ole || zip
}

export function parseTrackDefaultRateWorkbook(
  bytes: Uint8Array | ArrayBuffer,
  kind: TrackDefaultRateKind,
): TrackDefaultRateTable {
  const data = bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes
  if (!isWorkbookContainer(data)) {
    throw new RateParseError('malformed-workbook', `the ${kind} defaults file is not a workbook file`)
  }

  let workbook: XLSX.WorkBook
  try {
    workbook = XLSX.read(data, { type: 'array', cellDates: false })
  } catch (error) {
    throw new RateParseError(
      'malformed-workbook',
      `could not read the ${kind} defaults workbook: ${error instanceof Error ? error.message : String(error)}`,
    )
  }

  if (workbook.SheetNames.length === 0) {
    throw new RateParseError('unexpected-shape', `the ${kind} defaults workbook has no sheets`)
  }

  const layout = LAYOUTS[kind]
  const sheetName = workbook.SheetNames.find(
    (name) => name.trim().toLowerCase() === layout.sheetName.toLowerCase(),
  )
  if (!sheetName) {
    throw new RateParseError(
      'unexpected-shape',
      `the ${kind} defaults workbook has no ${layout.sheetName} sheet`,
    )
  }

  const sheet = workbook.Sheets[sheetName]
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: null,
    blankrows: false,
  })

  let sawMonthRow = false
  const byMonth = new Map<string, TrackDefaultRateTable>()
  for (const row of rows) {
    if (!Array.isArray(row)) continue
    const month = monthCell(row[layout.dateColumn])
    if (!month) continue
    sawMonthRow = true
    if (row.length <= layout.dateColumn) continue

    const fixedRaw = rateCellToNumber(row[layout.fixedColumn])
    const additionRaw = signedRateCellToNumber(row[layout.variableAdditionColumn])
    const anchorRaw = rateCellToNumber(row[layout.variableAnchorColumn])
    if (fixedRaw === null || additionRaw === null || anchorRaw === null) continue
    if (!(fixedRaw > 0 && fixedRaw < 100)) continue
    if (!(anchorRaw > 0 && anchorRaw < 100)) continue
    if (!(additionRaw > -100 && additionRaw < 100)) continue
    const variableRaw = additionRaw + anchorRaw
    if (!(variableRaw > 0 && variableRaw < 100)) continue

    const fixed = roundDefaultRate(fixedRaw)
    const variable = roundDefaultRate(variableRaw)
    if (!(fixed > 0 && fixed < 100) || !(variable > 0 && variable < 100)) continue
    if (byMonth.has(month)) continue

    byMonth.set(month, {
      kind,
      asOf: month,
      rates: {
        [layout.fixedType]: fixed,
        [layout.variableTypes[0]]: variable,
        [layout.variableTypes[1]]: variable,
      },
    })
  }

  if (byMonth.size === 0) {
    throw new RateParseError(
      sawMonthRow ? 'unexpected-shape' : 'no-rows',
      sawMonthRow
        ? `the ${kind} defaults workbook does not match the expected column layout`
        : `the ${kind} defaults workbook contains no data rows`,
    )
  }

  const newest = [...byMonth.values()].sort((a, b) => b.asOf.localeCompare(a.asOf))[0]
  return newest
}

function monthCell(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return PUBLICATION_MONTH.test(text) ? text : null
}

/** A rate cell that may be negative (a margin below the anchor). */
function signedRateCellToNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null
  const cleaned = value.replace(/[%\s]/g, '')
  if (!/^-?\d+(?:[.,]\d+)?$/.test(cleaned)) return null
  const number = Number(cleaned.replace(',', '.'))
  return Number.isFinite(number) ? number : null
}
