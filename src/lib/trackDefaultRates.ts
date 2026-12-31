import type { TrackType } from './amortization'

/**
 * Bank of Israel track-type default rates.
 *
 * Derived from the two monthly housing-credit workbooks published by the
 * Bank of Israel's Supervisor of Banks:
 *   - n11a.xls (L11.1): CPI-indexed mortgages
 *   - n11b.xls (L11.2): unindexed mortgages
 * Source page (updated monthly):
 *   https://www.boi.org.il/roles/statistics/banking/housing_cred/xls_report
 *
 * Each workbook reports one row per month. The newest row's fixed-rate column
 * gives the fixed default; the variable default is the row's published margin
 * plus its anchor rate. Prime tracks are not seeded here: they follow the
 * live policy-rate anchor from GET /api/rates/prime. Values are percentages,
 * rounded to two decimals for the rate field.
 *
 * Shared by the server parser/service and the client, so this module holds
 * pure types and helpers only.
 */

export const TRACK_DEFAULT_RATE_KINDS = ['indexed', 'unindexed'] as const
export type TrackDefaultRateKind = (typeof TRACK_DEFAULT_RATE_KINDS)[number]

/** Non-prime track types seeded from the workbooks. */
export const DEFAULT_RATE_TRACK_TYPES = [
  'fixed',
  'variable5y',
  'variable',
  'fixedIndexed',
  'variableIndexed5y',
  'variableIndexed',
] as const
export type DefaultRateTrackType = (typeof DEFAULT_RATE_TRACK_TYPES)[number]

export const DEFAULT_RATE_TYPES_BY_KIND: Record<
  TrackDefaultRateKind,
  readonly DefaultRateTrackType[]
> = {
  indexed: ['fixedIndexed', 'variableIndexed5y', 'variableIndexed'],
  unindexed: ['fixed', 'variable5y', 'variable'],
}

export type TrackDefaultRateStatus = 'ok' | 'stale' | 'unavailable'

export interface TrackDefaultRateTable {
  kind: TrackDefaultRateKind
  /** Publication month of the newest reported row, 'YYYY-MM'. */
  asOf: string
  rates: Partial<Record<DefaultRateTrackType, number>>
}

export interface TrackDefaultRateTablePayload {
  kind: TrackDefaultRateKind
  status: TrackDefaultRateStatus
  /** Newest publication month, 'YYYY-MM', or null when unavailable. */
  asOf: string | null
  fetchedAt: string | null
  rates: Partial<Record<DefaultRateTrackType, number>>
}

export interface TrackDefaultRatesResponse {
  tables: TrackDefaultRateTablePayload[]
}

/** A published percentage rate is plausible only strictly between 0 and 100. */
export function isValidDefaultRate(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value < 100
}

/** Rounds a computed published rate to the two decimals the rate field shows. */
export function roundDefaultRate(value: number): number {
  return Math.round(value * 100) / 100
}

/**
 * Flattens a defaults response into the per-type map stores seed from. Tables
 * that are unavailable (or malformed) are skipped, so a single failed workbook
 * leaves only its own track types on the static fallback.
 */
export function defaultRatesFromSnapshot(
  response: TrackDefaultRatesResponse | undefined | null,
): Partial<Record<DefaultRateTrackType, number>> {
  const rates: Partial<Record<DefaultRateTrackType, number>> = {}
  if (!response || !Array.isArray(response.tables)) return rates

  for (const table of response.tables) {
    if (!table || (table.status !== 'ok' && table.status !== 'stale')) continue
    const types = DEFAULT_RATE_TYPES_BY_KIND[table.kind]
    if (!types) continue
    for (const type of types as readonly DefaultRateTrackType[]) {
      const value = table.rates?.[type]
      if (isValidDefaultRate(value)) rates[type] = value
    }
  }
  return rates
}

/** Type guard for the non-prime track types seeded from the workbooks. */
export function isDefaultRateTrackType(type: TrackType): type is DefaultRateTrackType {
  return (DEFAULT_RATE_TRACK_TYPES as readonly string[]).includes(type)
}
