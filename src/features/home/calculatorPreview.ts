import {
  calculateWeightedAvgInterestRate,
  computeTrackResult,
  DEFAULT_RATES_BY_TYPE,
  defaultRateForType,
  FALLBACK_PRIME_RATE,
  type LiveDefaultRates,
  type TrackResult,
  type TrackType,
} from '@/lib/amortization'
import { DEFAULT_RATE_TRACK_TYPES, isValidDefaultRate } from '@/lib/trackDefaultRates'

/**
 * The illustrative mortgage shown on the home page. It is deliberately a
 * fixed, realistic scenario so the preview can never show a blank or a NaN,
 * and it is computed with the same `computeTrackResult` the calculator uses so
 * the numbers on the marketing page always match the real tool.
 */
export const HOME_PREVIEW_LOAN = 1_200_000
export const HOME_PREVIEW_YEARS = 30

export interface HomePreviewTrackDefinition {
  type: TrackType
  /** Relative share of the loan; normalized to sum to 1 (or 100, etc.). */
  share: number
  /** Annual interest rate in percent. */
  rate: number
}

export const HOME_PREVIEW_TRACKS: readonly HomePreviewTrackDefinition[] = [
  { type: 'fixed', share: 0.5, rate: DEFAULT_RATES_BY_TYPE.fixed },
  { type: 'prime', share: 0.3, rate: FALLBACK_PRIME_RATE },
  { type: 'variable5y', share: 0.2, rate: DEFAULT_RATES_BY_TYPE.variable5y },
]

function hasLiveDefaults(liveDefaultRates: LiveDefaultRates | null | undefined): boolean {
  if (!liveDefaultRates) return false
  return DEFAULT_RATE_TRACK_TYPES.some((type) => isValidDefaultRate(liveDefaultRates[type]))
}

/**
 * The same sample mix with its prime track priced from the live BOI anchor and
 * its non-prime tracks from the live track-type defaults when available.
 */
export function homePreviewTracksWithRates(
  primeRate: number | null | undefined,
  liveDefaultRates: LiveDefaultRates | null | undefined = null,
): readonly HomePreviewTrackDefinition[] {
  const prime =
    primeRate === null || primeRate === undefined || !Number.isFinite(primeRate)
      ? null
      : primeRate
  const hasDefaults = hasLiveDefaults(liveDefaultRates)
  if (prime === null && !hasDefaults) return HOME_PREVIEW_TRACKS
  return HOME_PREVIEW_TRACKS.map((track) => {
    if (track.type === 'prime') return prime === null ? track : { ...track, rate: prime }
    if (!hasDefaults) return track
    return { ...track, rate: defaultRateForType(track.type, prime, liveDefaultRates) }
  })
}

/** Backwards-compatible prime-only helper. */
export function homePreviewTracksWithPrime(
  primeRate: number | null | undefined,
): readonly HomePreviewTrackDefinition[] {
  return homePreviewTracksWithRates(primeRate, null)
}

export interface HomeCalculatorPreviewTrack {
  type: TrackType
  /** Normalized share of the loan, 0 to 1. */
  share: number
  /** Annual interest rate in percent. */
  rate: number
  /** Allocated principal in ILS. */
  amount: number
  /** First monthly payment for this track in ILS. */
  monthlyPayment: number
}

export interface HomeCalculatorPreview {
  loan: number
  years: number
  /** Combined first monthly payment across the tracks, in ILS. */
  monthlyPayment: number
  /** Combined interest paid over the full term, in ILS. */
  totalInterest: number
  /** Loan-amount-weighted average annual rate, in percent. */
  averageRate: number
  tracks: HomeCalculatorPreviewTrack[]
}

/**
 * Builds the home-page calculator preview from a scenario. Shares are
 * normalized (so callers may pass 0.5 or 50), each track is computed with a
 * Spitzer schedule, and the last track absorbs the rounding remainder so the
 * allocated principal sums exactly to the loan (the same rule as the
 * calculator's own preset allocation). Invalid inputs degrade to zeroed
 * output rather than NaN or Infinity.
 */
export function buildHomeCalculatorPreview(
  loan: number = HOME_PREVIEW_LOAN,
  years: number = HOME_PREVIEW_YEARS,
  definitions: readonly HomePreviewTrackDefinition[] = HOME_PREVIEW_TRACKS,
): HomeCalculatorPreview {
  const empty: HomeCalculatorPreview = {
    loan: Number.isFinite(loan) && loan > 0 ? loan : 0,
    years: Number.isFinite(years) && years > 0 ? years : 0,
    monthlyPayment: 0,
    totalInterest: 0,
    averageRate: 0,
    tracks: [],
  }
  if (empty.loan <= 0 || empty.years <= 0) return empty

  const normalized = definitions
    .filter(
      (track) =>
        Number.isFinite(track.share) &&
        track.share > 0 &&
        Number.isFinite(track.rate) &&
        track.rate >= 0,
    )
    .map((track) => ({ ...track }))
  const shareTotal = normalized.reduce((sum, track) => sum + track.share, 0)
  if (normalized.length === 0 || shareTotal <= 0) return empty

  const shares = normalized.map((track) => track.share / shareTotal)
  let allocated = 0
  const tracks: HomeCalculatorPreviewTrack[] = []
  const results: TrackResult[] = []

  normalized.forEach((definition, index) => {
    // The last track absorbs the rounding remainder so the sum is exact.
    const amount =
      index === normalized.length - 1
        ? Math.max(0, loan - allocated)
        : Math.max(0, Math.round(loan * shares[index]))
    allocated += amount

    const result = computeTrackResult({
      principal: amount,
      years,
      annualRatePercent: definition.rate,
      type: definition.type,
      method: 'spitzer',
    })
    if (!result) return
    results.push(result)
    tracks.push({
      type: definition.type,
      share: shares[index],
      rate: definition.rate,
      amount,
      monthlyPayment: result.firstPayment,
    })
  })

  if (results.length === 0) return empty

  return {
    loan,
    years,
    monthlyPayment: results.reduce((sum, result) => sum + result.firstPayment, 0),
    totalInterest: results.reduce((sum, result) => sum + result.totalInterest, 0),
    averageRate: calculateWeightedAvgInterestRate(results),
    tracks,
  }
}

/** The fixed sample shown on the home page. */
export const HOME_CALCULATOR_PREVIEW = buildHomeCalculatorPreview()
