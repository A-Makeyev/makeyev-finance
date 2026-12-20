import { describe, expect, it } from 'vitest'
import { MAX_TRACKS, computeTrackResult } from '@/lib/amortization'
import {
  computeCombinedLoans,
  COMBINED_LOAN_CPI_ASSUMPTION,
  type CombinedLoanSource,
} from '@/features/combined/combinedLoans'
import type { SavedTrackInput } from '@/stores/calculatorStore'

function fixedTrack(amountText: string, yearsText: string, rateText: string): SavedTrackInput {
  return {
    type: 'fixed',
    amountText,
    yearsText,
    rateText,
    method: 'spitzer',
  }
}

function source(id: string, tracks: SavedTrackInput[]): CombinedLoanSource {
  return { id, label: id, tracks, updatedAt: '2026-12-20T10:00:00.000Z' }
}

function singleTrackTotals(principal: number, years: number, rate: number) {
  return computeTrackResult({
    principal,
    years,
    annualRatePercent: rate,
    type: 'fixed',
    method: 'spitzer',
    annualInflation: COMBINED_LOAN_CPI_ASSUMPTION,
  })!
}

describe('computeCombinedLoans', () => {
  it('reconciles two independent fixed schedules to their summed totals', () => {
    const first = singleTrackTotals(100_000, 10, 4)
    const second = singleTrackTotals(50_000, 5, 6)
    const result = computeCombinedLoans([
      source('a', [fixedTrack('100,000', '10', '4')]),
      source('b', [fixedTrack('50,000', '5', '6')]),
    ])

    expect(result.valid).toBe(true)
    expect(result.principal).toBe(150_000)
    expect(result.maxTermYears).toBe(10)
    expect(result.totals.firstPayment).toBeCloseTo(first.firstPayment + second.firstPayment, 10)
    expect(result.totals.totalPaid).toBeCloseTo(first.totalPaid + second.totalPaid, 10)
    expect(result.totals.totalInterest).toBeCloseTo(
      first.totalInterest + second.totalInterest,
      10,
    )
    expect(result.yearlyRows).toHaveLength(10)
    expect(result.yearlyRows[0].paid).toBeCloseTo(
      first.yearlyRows[0].paid + second.yearlyRows[0].paid,
      10,
    )
    // After the 5-year loan ends, the remaining years hold only the first loan.
    expect(result.yearlyRows[9].paid).toBeCloseTo(first.yearlyRows[9].paid, 10)
    expect(result.yearlyRows[9].closing).toBeCloseTo(first.yearlyRows[9].closing, 10)
  })

  it('sums monthly rows only where each source schedule still exists', () => {
    const result = computeCombinedLoans([
      source('a', [fixedTrack('100,000', '10', '4')]),
      source('b', [fixedTrack('50,000', '5', '6')]),
    ])
    const first = result.loans[0]
    const second = result.loans[1]

    expect(result.monthlyRows).toHaveLength(first.monthlyRows.length)
    for (let index = 0; index < result.monthlyRows.length; index++) {
      const a = first.monthlyRows[index]
      const b = second.monthlyRows[index]
      expect(result.monthlyRows[index].paid).toBeCloseTo(a.paid + (b?.paid ?? 0), 10)
      expect(result.monthlyRows[index].closing).toBeCloseTo(a.closing + (b?.closing ?? 0), 10)
    }
  })

  it('keeps per-loan labels, terms and schedules without mutating the sources', () => {
    const firstTracks = [fixedTrack('100,000', '10', '4')]
    const secondTracks = [fixedTrack('50,000', '5', '6')]
    const snapshot = JSON.stringify({ firstTracks, secondTracks })

    const result = computeCombinedLoans([source('a', firstTracks), source('b', secondTracks)])

    expect(result.loans.map((loan) => loan.label)).toEqual(['a', 'b'])
    expect(result.loans[0].tracks[0]).toMatchObject({
      type: 'fixed',
      principal: 100_000,
      years: 10,
      annualRatePercent: 4,
    })
    expect(result.loans[1].tracks[0]).toMatchObject({ principal: 50_000, years: 5 })
    expect(result.loans[0].yearlyRows).toHaveLength(10)
    expect(result.loans[1].yearlyRows).toHaveLength(5)
    expect(JSON.stringify({ firstTracks, secondTracks })).toBe(snapshot)
  })

  it('requires at least two sources', () => {
    const one = computeCombinedLoans([source('a', [fixedTrack('100,000', '10', '4')])])
    expect(one.valid).toBe(false)
    expect(one.monthlyRows).toEqual([])
    expect(one.totals.totalPaid).toBe(0)
    expect(one.loans).toHaveLength(1)
  })

  it('refuses a source with more than MAX_TRACKS tracks instead of flattening it', () => {
    const tooMany = Array.from({ length: MAX_TRACKS + 1 }, () =>
      fixedTrack('10,000', '10', '4'),
    )
    const result = computeCombinedLoans([
      source('ok', [fixedTrack('100,000', '10', '4')]),
      source('too-many', tooMany),
    ])
    expect(result.valid).toBe(false)
    expect(result.loans[1].error).toBe('too_many_tracks')
    expect(result.totals.totalPaid).toBe(0)
  })

  it('allows two valid sources whose total track count exceeds MAX_TRACKS', () => {
    const fill = (id: string) =>
      source(
        id,
        Array.from({ length: MAX_TRACKS }, () => fixedTrack('10,000', '10', '4')),
      )
    const result = computeCombinedLoans([fill('a'), fill('b')])
    expect(result.valid).toBe(true)
    expect(result.loans.every((loan) => loan.error === null)).toBe(true)
    expect(result.principal).toBe(MAX_TRACKS * 2 * 10_000)
  })

  it('marks a schedule with an uncomputable track invalid', () => {
    const result = computeCombinedLoans([
      source('a', [fixedTrack('100,000', '10', '4')]),
      source('bad', [fixedTrack('0', '10', '4')]),
    ])
    expect(result.valid).toBe(false)
    expect(result.loans[1].error).toBe('invalid_track')
  })
})
