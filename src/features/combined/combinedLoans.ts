import {
  EMPTY_TOTALS,
  FALLBACK_INFLATION,
  MAX_TRACKS,
  combineMonthlySchedules,
  combineSchedules,
  computeTrackResult,
  sumTotals,
  type CombinedMonthlyRow,
  type CombinedScheduleRow,
  type TotalsSummary,
} from '@/lib/amortization'
import { parseAmountText } from '@/lib/format'
import type { SavedTrackInput } from '@/stores/calculatorStore'

/**
 * Combined household view of separate loan schedules.
 *
 * Each source is a saved mix treated as one loan. Its tracks are computed with
 * the same engine as the calculator, and its schedule is kept intact. The
 * combined view only adds the separate schedules on a common month timeline;
 * it never flattens the sources into one mix, edits them, or applies the
 * single-mix track limit to the total.
 */

export const COMBINED_LOAN_CPI_ASSUMPTION = FALLBACK_INFLATION

export interface CombinedLoanSource {
  id: string
  label: string
  tracks: SavedTrackInput[]
  updatedAt?: string | null
}

export type CombinedLoanError = 'empty' | 'too_many_tracks' | 'invalid_track'

export interface CombinedLoanTrack {
  type: string
  principal: number
  years: number
  annualRatePercent: number
  method: string
  resetMonths: number
  graceMonths: number
}

export interface CombinedLoanSchedule {
  id: string
  label: string
  updatedAt: string | null
  tracks: CombinedLoanTrack[]
  monthlyRows: CombinedMonthlyRow[]
  yearlyRows: CombinedScheduleRow[]
  totals: TotalsSummary
  principal: number
  maxTermYears: number
  error: CombinedLoanError | null
}

export interface CombinedLoansResult {
  loans: CombinedLoanSchedule[]
  /** True only when at least two loans are present and every source is valid. */
  valid: boolean
  monthlyRows: CombinedMonthlyRow[]
  yearlyRows: CombinedScheduleRow[]
  totals: TotalsSummary
  principal: number
  maxTermYears: number
}

/**
 * Computes every source independently, then totals their schedules month by
 * month and year by year. A selected invalid source makes the combined result
 * invalid instead of silently dropping part of the household obligation.
 */
export function computeCombinedLoans(
  sources: readonly CombinedLoanSource[],
): CombinedLoansResult {
  const loans = sources.map(computeLoanSchedule)
  const valid = loans.length >= 2 && loans.every((loan) => loan.error === null)
  if (!valid) {
    return {
      loans,
      valid: false,
      monthlyRows: [],
      yearlyRows: [],
      totals: EMPTY_TOTALS,
      principal: 0,
      maxTermYears: 0,
    }
  }

  return {
    loans,
    valid: true,
    monthlyRows: aggregateMonthlyRows(loans),
    yearlyRows: aggregateYearlyRows(loans),
    totals: sumLoanTotals(loans),
    principal: loans.reduce((sum, loan) => sum + loan.principal, 0),
    maxTermYears: Math.max(...loans.map((loan) => loan.maxTermYears)),
  }
}

function computeLoanSchedule(source: CombinedLoanSource): CombinedLoanSchedule {
  const base: CombinedLoanSchedule = {
    id: source.id,
    label: source.label,
    updatedAt: source.updatedAt ?? null,
    tracks: [],
    monthlyRows: [],
    yearlyRows: [],
    totals: EMPTY_TOTALS,
    principal: 0,
    maxTermYears: 0,
    error: null,
  }

  if (source.tracks.length === 0) return { ...base, error: 'empty' }
  if (source.tracks.length > MAX_TRACKS) return { ...base, error: 'too_many_tracks' }

  const results = source.tracks.map((track) =>
    computeTrackResult({
      principal: parseAmountText(track.amountText),
      years: Number(track.yearsText) || 0,
      annualRatePercent: Number(track.rateText) || 0,
      type: track.type,
      method: track.method,
      resetMonths: track.resetMonths,
      graceMonths: track.graceMonths,
      graceMode: track.graceMode,
      annualInflation: COMBINED_LOAN_CPI_ASSUMPTION,
    }),
  )
  if (results.some((result) => result === null)) {
    return { ...base, error: 'invalid_track' }
  }

  const validResults = results.filter((result): result is NonNullable<typeof result> => result !== null)
  const totals = sumTotals(validResults)
  return {
    ...base,
    tracks: validResults.map((result) => ({
      type: result.type,
      principal: result.principal,
      years: result.years,
      annualRatePercent: result.annualRatePercent,
      method: result.method,
      resetMonths: result.resetMonths,
      graceMonths: result.graceMonths,
    })),
    monthlyRows: combineMonthlySchedules(validResults),
    yearlyRows: combineSchedules(validResults),
    totals,
    principal: validResults.reduce((sum, result) => sum + result.principal, 0),
    maxTermYears: Math.max(...validResults.map((result) => result.years)),
  }
}

function aggregateMonthlyRows(loans: readonly CombinedLoanSchedule[]): CombinedMonthlyRow[] {
  const maxMonths = Math.max(...loans.map((loan) => loan.monthlyRows.length))
  const combined: CombinedMonthlyRow[] = []
  for (let index = 0; index < maxMonths; index++) {
    const rows = loans.map((loan) => loan.monthlyRows[index]).filter(Boolean)
    if (rows.length === 0) continue
    combined.push({
      year: rows[0].year,
      month: rows[0].month,
      principal: rows.reduce((sum, row) => sum + row.principal, 0),
      indexation: rows.reduce((sum, row) => sum + row.indexation, 0),
      principalIndexation: rows.reduce((sum, row) => sum + row.principalIndexation, 0),
      paid: rows.reduce((sum, row) => sum + row.paid, 0),
      interest: rows.reduce((sum, row) => sum + row.interest, 0),
      capitalizedInterest: rows.reduce((sum, row) => sum + row.capitalizedInterest, 0),
      closing: rows.reduce((sum, row) => sum + row.closing, 0),
    })
  }
  return combined
}

function aggregateYearlyRows(loans: readonly CombinedLoanSchedule[]): CombinedScheduleRow[] {
  const maxYears = Math.max(...loans.map((loan) => loan.yearlyRows.length))
  const combined: CombinedScheduleRow[] = []
  for (let index = 0; index < maxYears; index++) {
    const rows = loans.map((loan) => loan.yearlyRows[index]).filter(Boolean)
    if (rows.length === 0) continue
    combined.push({
      year: index + 1,
      opening: rows.reduce((sum, row) => sum + row.opening, 0),
      principal: rows.reduce((sum, row) => sum + row.principal, 0),
      indexation: rows.reduce((sum, row) => sum + row.indexation, 0),
      principalIndexation: rows.reduce((sum, row) => sum + row.principalIndexation, 0),
      paid: rows.reduce((sum, row) => sum + row.paid, 0),
      interest: rows.reduce((sum, row) => sum + row.interest, 0),
      closing: rows.reduce((sum, row) => sum + row.closing, 0),
    })
  }
  return combined
}

function sumLoanTotals(loans: readonly CombinedLoanSchedule[]): TotalsSummary {
  return loans.reduce<TotalsSummary>(
    (sum, loan) => ({
      firstPayment: sum.firstPayment + loan.totals.firstPayment,
      highestPayment: sum.highestPayment + loan.totals.highestPayment,
      totalPaid: sum.totalPaid + loan.totals.totalPaid,
      totalInterest: sum.totalInterest + loan.totals.totalInterest,
      totalIndexation: sum.totalIndexation + loan.totals.totalIndexation,
    }),
    EMPTY_TOTALS,
  )
}
