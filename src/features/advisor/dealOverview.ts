import type { PropertyPurpose, TrackType } from '@/lib/amortization'
import { parseAmountText } from '@/lib/format'
import type { SavedMixScenario, SavedTrackInput } from '@/stores/calculatorStore'
import { summarizeSavedMix } from '@/features/mixes/summary'

/**
 * One read-only view of a saved mix as a deal.
 *
 * The saved mix is the source of truth: this module does not persist or copy
 * the scenario elsewhere. Every figure comes from the stored text inputs plus
 * the shared amortization engine (via summarizeSavedMix), so the overview
 * reconciles with the calculator and the profile card.
 *
 * Missing scenario values stay null ("not entered"), never zero. An older mix
 * saved before the scenario existed still opens, with a note that the scenario
 * data is absent.
 */

export interface DealSourceMix {
  id: string
  label: string
  tracks: SavedTrackInput[]
  scenario: SavedMixScenario | null
}

export type EquitySource = 'entered' | 'derived' | 'unknown'

export interface DealTrackLine {
  type: TrackType
  amount: number
  sharePercent: number
  annualRatePercent: number
  years: number
}

export interface DealOverview {
  mixId: string
  label: string
  hasScenario: boolean
  propertyValue: number | null
  equity: number | null
  equitySource: EquitySource
  income: number | null
  requestedLoan: number
  monthlyPayment: number
  purpose: PropertyPurpose | null
  tracks: DealTrackLine[]
  valid: boolean
}

/**
 * The exact case data a support ticket may carry. Kept free of ids and owner
 * details: the shared snapshot contains only what the preview shows.
 */
export interface SharedCaseSnapshot {
  label: string
  propertyValue: number | null
  equity: number | null
  equitySource: EquitySource
  income: number | null
  requestedLoan: number
  monthlyPayment: number
  purpose: PropertyPurpose | null
  tracks: Array<{
    type: TrackType
    amount: number
    annualRatePercent: number
    years: number
  }>
}

function positiveOrNull(value: number): number | null {
  return Number.isFinite(value) && value > 0 ? value : null
}

function finiteOrZero(value: number): number {
  return Number.isFinite(value) ? value : 0
}

export function dealOverviewFromSavedMix(mix: DealSourceMix): DealOverview {
  const summary = summarizeSavedMix(mix.tracks)
  const scenario = mix.scenario
  const propertyValue = scenario
    ? positiveOrNull(parseAmountText(scenario.propertyValueText))
    : null
  const enteredEquity = scenario ? positiveOrNull(parseAmountText(scenario.capitalText)) : null
  const income = scenario ? positiveOrNull(parseAmountText(scenario.incomeText)) : null
  const requestedLoan = finiteOrZero(summary.totalAmount)

  let equity: number | null = enteredEquity
  let equitySource: EquitySource = enteredEquity !== null ? 'entered' : 'unknown'
  if (
    equity === null &&
    propertyValue !== null &&
    requestedLoan > 0 &&
    propertyValue > requestedLoan
  ) {
    equity = propertyValue - requestedLoan
    equitySource = 'derived'
  }

  const tracks: DealTrackLine[] = mix.tracks.map((track) => {
    const amount = finiteOrZero(parseAmountText(track.amountText))
    const years = Number(track.yearsText)
    const rate = Number(track.rateText)
    return {
      type: track.type,
      amount,
      sharePercent: requestedLoan > 0 ? (amount / requestedLoan) * 100 : 0,
      annualRatePercent: Number.isFinite(rate) ? rate : 0,
      years: Number.isFinite(years) ? years : 0,
    }
  })

  return {
    mixId: mix.id,
    label: mix.label,
    hasScenario: scenario !== null,
    propertyValue,
    equity,
    equitySource,
    income,
    requestedLoan,
    monthlyPayment: finiteOrZero(summary.monthlyPayment),
    purpose: scenario?.purpose ?? null,
    tracks,
    valid: summary.valid,
  }
}

export function toSharedCaseSnapshot(overview: DealOverview): SharedCaseSnapshot {
  return {
    label: overview.label,
    propertyValue: overview.propertyValue,
    equity: overview.equity,
    equitySource: overview.equitySource,
    income: overview.income,
    requestedLoan: overview.requestedLoan,
    monthlyPayment: overview.monthlyPayment,
    purpose: overview.purpose,
    tracks: overview.tracks.map((track) => ({
      type: track.type,
      amount: track.amount,
      annualRatePercent: track.annualRatePercent,
      years: track.years,
    })),
  }
}
