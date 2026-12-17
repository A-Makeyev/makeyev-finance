/**
 * The published mix tables in `src/data/referenceMixes.ts` (Mashkanta Guru,
 * 29/11/2026). Each track is entered with the amount, term and annual rate the
 * table prints, and the expected first-month payment is the table's own.
 *
 * The tables' "highest payment" and lifetime-total rows price an assumed future
 * rate path and are deliberately not asserted; only the first month is a
 * today's-index figure the engine can reproduce without a rate forecast.
 */
import { describe, expect, it } from 'vitest'
import {
  FALLBACK_INFLATION,
  MAX_TRACKS,
  MAX_YEARS,
  computeTrackResult,
  variableShareExceeded,
  type TrackResult,
} from '@/lib/amortization'
import { parseAmountText } from '@/lib/format'
import {
  REFERENCE_MIXES,
  referenceMixTermYears,
  type ReferenceMixTrack,
} from '@/data/referenceMixes'

/** One agora, plus room for the table's own rounding. */
const PAYMENT_TOLERANCE = 0.05
/** Five tracks rounded to the agora can drift by a few agorot in the sum. */
const MIX_TOLERANCE = 0.1

function price(track: ReferenceMixTrack, annualInflation?: number): TrackResult {
  const result = computeTrackResult({
    principal: parseAmountText(track.amountText),
    years: Number(track.yearsText),
    annualRatePercent: Number(track.rateText),
    type: track.type,
    method: track.method,
    resetMonths: track.resetMonths,
    graceMonths: track.graceMonths,
    graceMode: track.graceMode,
    annualInflation,
  })
  expect(result, `${track.type} track must price`).not.toBeNull()
  return result!
}

describe('published reference mixes', () => {
  it.each(
    REFERENCE_MIXES.flatMap((mix) =>
      mix.tracks.map((track, index) => [`${mix.id} track ${index + 1}`, track] as const),
    ),
  )('%s pays the published first payment', (_label, track) => {
    expect(Math.abs(price(track).firstPayment - track.payment)).toBeLessThan(
      track.paymentTolerance ?? PAYMENT_TOLERANCE,
    )
  })

  it.each(REFERENCE_MIXES.map((mix) => [mix.id, mix] as const))(
    '%s: the tracks add up to the published loan',
    (_id, mix) => {
      const total = mix.tracks.reduce((sum, track) => sum + parseAmountText(track.amountText), 0)
      expect(total).toBe(mix.loan)
    },
  )

  it.each(REFERENCE_MIXES.map((mix) => [mix.id, mix] as const))(
    '%s: the published mix payment is the sum of its tracks',
    (_id, mix) => {
      const total = mix.tracks.reduce((sum, track) => sum + price(track).firstPayment, 0)
      expect(Math.abs(total - mix.firstPayment)).toBeLessThan(
        mix.firstPaymentTolerance ?? MIX_TOLERANCE,
      )
    },
  )

  it('keeps every published first payment unchanged by the default CPI assumption', () => {
    // Month 1 applies no indexation, so a loaded CPI-linked track shows the
    // published first payment even though later months drift with the CPI.
    for (const mix of REFERENCE_MIXES) {
      for (const track of mix.tracks) {
        const flat = price(track, 0).firstPayment
        const withCpi = price(track, FALLBACK_INFLATION).firstPayment
        expect(Math.abs(flat - withCpi)).toBeLessThan(1e-9)
      }
    }
  })

  it('loads within the calculator limits and the variable-share cap', () => {
    for (const mix of REFERENCE_MIXES) {
      expect(mix.tracks.length).toBeLessThanOrEqual(MAX_TRACKS)
      expect(referenceMixTermYears(mix)).toBeLessThanOrEqual(MAX_YEARS)
      const results = mix.tracks.map((track) => price(track))
      const total = results.reduce((sum, result) => sum + result.principal, 0)
      const variable = results
        .filter((result) => result.isVariable)
        .reduce((sum, result) => sum + result.principal, 0)
      expect(variableShareExceeded(total, variable)).toBe(false)
    }
  })

  it('marks only the CPI-linked tracks as indexed', () => {
    const indexed = REFERENCE_MIXES.flatMap((mix) => mix.tracks).filter((track) =>
      price(track).isIndexed,
    )
    expect(indexed.map((track) => track.type).sort()).toEqual(
      [
        'fixedIndexed',
        'fixedIndexed',
        'fixedIndexed',
        'variableIndexed',
        'variableIndexed',
        'variableIndexed',
        'variableIndexed5y',
        'variableIndexed5y',
        'variableIndexed5y',
      ].sort(),
    )
  })

  it('loads the 798k table as its three loans without the 60,000 grant', () => {
    const mix = REFERENCE_MIXES.find((entry) => entry.id === 'mix-798k')
    expect(mix).toBeDefined()
    expect(mix!.loan).toBe(738_300)
    expect(mix!.firstPayment).toBe(3_983.81)
    expect(mix!.tracks.map((entry) => entry.type)).toEqual([
      'prime',
      'fixed',
      'variableIndexed5y',
    ])
    expect(mix!.tracks.map((entry) => entry.amountText)).toEqual([
      '239,490',
      '295,320',
      '203,490',
    ])
  })

  it('treats the 850k eligibility track as CPI-linked', () => {
    // Eligibility loans from the Ministry of Housing are fixed-rate and linked
    // to the CPI by law; loading this one as an unlinked fixed track would
    // understate its later payments.
    const mix = REFERENCE_MIXES.find((entry) => entry.id === 'mix-850k')
    const eligibility = mix?.tracks[3]
    expect(eligibility?.type).toBe('fixedIndexed')
    expect(price(eligibility!).isIndexed).toBe(true)
  })
})
