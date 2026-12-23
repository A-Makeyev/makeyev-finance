import {
  FALLBACK_INFLATION,
  MAX_YEARS,
  computeTrackResult,
  firstPaymentWithRateBump,
  isIndexedType,
  isVariableType,
  sumTotals,
  type AmortizationMethod,
  type GraceMode,
  type TrackComputationInput,
  type TrackResult,
  type TrackType,
} from '@/lib/amortization'
import { cheapestPrepaymentOrder } from '@/lib/prepayment'
import type { PrepaymentFeeRow, PrepaymentProjectionTrack } from '@/lib/prepaymentProjection'
import {
  parseGoalAmountText,
  parseGoalPercentText,
  rentalFigures,
  type GoalRentalInputs,
} from '@/lib/mortgageGoals'

/**
 * Calculation-backed scenario analysis (Step 35).
 *
 * Every figure comes from the shared schedule engine or from the existing
 * verified prepayment-fee module. This file builds explanations, method
 * comparisons, goal-based alternatives and payoff-priority rows only; it does
 * not recommend a mix and it surfaces missing inputs instead of filling them.
 */

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/** The inputs every analysis needs: the same shape the calculator schedule uses. */
export interface AnalysisTrack {
  amount: number
  type: TrackType
  years: number
  annualRatePercent: number
  method: AmortizationMethod
  resetMonths: number
  graceMonths: number
  graceMode: GraceMode
}

function toComputationInput(
  track: AnalysisTrack,
  annualInflation: number,
  overrides?: { years?: number; method?: AmortizationMethod },
): TrackComputationInput {
  const years = overrides?.years ?? track.years
  return {
    principal: track.amount,
    years,
    annualRatePercent: track.annualRatePercent,
    type: track.type,
    method: overrides?.method ?? track.method,
    annualInflation,
    resetMonths: track.resetMonths,
    graceMonths: Math.min(track.graceMonths, Math.max(0, years * 12)),
    graceMode: track.graceMode,
  }
}

function validResults(
  tracks: readonly AnalysisTrack[],
  annualInflation: number,
  overrides?: { years?: number; method?: AmortizationMethod },
): TrackResult[] {
  const results: TrackResult[] = []
  for (const track of tracks) {
    const result = computeTrackResult(toComputationInput(track, annualInflation, overrides))
    if (result) results.push(result)
  }
  return results
}

export type PaymentTrajectory = 'level' | 'decreasing' | 'increasing'

export type TrackFactor =
  | 'variableRate'
  | 'rateReset'
  | 'cpiIndexed'
  | 'graceInterestOnly'
  | 'graceFullDeferral'
  | 'equalPrincipal'

export interface TrackExplanation {
  type: TrackType
  method: AmortizationMethod
  years: number
  principal: number
  annualRatePercent: number
  resetMonths: number
  graceMonths: number
  graceMode: GraceMode
  isVariable: boolean
  isIndexed: boolean
  firstPayment: number
  highestPayment: number
  totalPaid: number
  totalInterest: number
  totalIndexation: number
  paybackRatio: number
  capitalizedInterest: number
  paymentTrajectory: PaymentTrajectory
  factors: TrackFactor[]
}

/**
 * Explains one track from the shared engine: payment trajectory, rate/reset
 * and CPI exposure, term, grace and total repayment. Returns null for invalid
 * inputs instead of showing guessed figures.
 */
export function explainTrack(
  track: AnalysisTrack,
  annualInflation: number = FALLBACK_INFLATION,
): TrackExplanation | null {
  const result = computeTrackResult(toComputationInput(track, annualInflation))
  if (!result) return null

  const isVariable = isVariableType(track.type)
  const isIndexed = isIndexedType(track.type)
  // Report the values the engine actually applied (normalized reset cadence,
  // capped grace and accepted grace mode), not the raw caller input.
  const resetMonths = result.resetMonths
  const graceMonths = result.graceMonths
  const graceMode = result.graceMode
  const paymentTrajectory: PaymentTrajectory =
    track.method === 'equalPrincipal'
      ? 'decreasing'
      : result.highestPayment > result.firstPayment + 0.5
        ? 'increasing'
        : 'level'

  const factors: TrackFactor[] = []
  if (isVariable) factors.push('variableRate')
  if (resetMonths > 0) factors.push('rateReset')
  if (isIndexed) factors.push('cpiIndexed')
  if (graceMonths > 0) {
    factors.push(graceMode === 'fullDeferral' ? 'graceFullDeferral' : 'graceInterestOnly')
  }
  if (track.method === 'equalPrincipal') factors.push('equalPrincipal')

  return {
    type: track.type,
    method: track.method,
    years: result.years,
    principal: result.principal,
    annualRatePercent: result.annualRatePercent,
    resetMonths,
    graceMonths,
    graceMode,
    isVariable,
    isIndexed,
    firstPayment: result.firstPayment,
    highestPayment: result.highestPayment,
    totalPaid: result.totalPaid,
    totalInterest: result.totalInterest,
    totalIndexation: result.totalIndexation,
    paybackRatio: result.paybackRatio,
    capitalizedInterest: result.totalCapitalizedInterest,
    paymentTrajectory,
    factors,
  }
}

export interface MethodSnapshot {
  firstPayment: number
  highestPayment: number
  totalPaid: number
  totalInterest: number
  totalIndexation: number
}

export interface MethodComparison {
  spitzer: MethodSnapshot
  equalPrincipal: MethodSnapshot
  /** Spitzer minus equal-principal. */
  firstPaymentDifference: number
  totalPaidDifference: number
  totalInterestDifference: number
}

function methodSnapshot(result: TrackResult): MethodSnapshot {
  return {
    firstPayment: result.firstPayment,
    highestPayment: result.highestPayment,
    totalPaid: result.totalPaid,
    totalInterest: result.totalInterest,
    totalIndexation: result.totalIndexation,
  }
}

/**
 * Compares Spitzer and equal-principal under identical inputs using the shared
 * engine. The result is a fixed-rate/fixed-CPI comparison, not a universal
 * ranking: changing rates or CPI can change the gap.
 */
export function compareRepaymentMethods(
  track: AnalysisTrack,
  annualInflation: number = FALLBACK_INFLATION,
): MethodComparison | null {
  const spitzer = computeTrackResult(
    toComputationInput(track, annualInflation, { method: 'spitzer' }),
  )
  const equalPrincipal = computeTrackResult(
    toComputationInput(track, annualInflation, { method: 'equalPrincipal' }),
  )
  if (!spitzer || !equalPrincipal) return null
  const s = methodSnapshot(spitzer)
  const e = methodSnapshot(equalPrincipal)
  return {
    spitzer: s,
    equalPrincipal: e,
    firstPaymentDifference: s.firstPayment - e.firstPayment,
    totalPaidDifference: s.totalPaid - e.totalPaid,
    totalInterestDifference: s.totalInterest - e.totalInterest,
  }
}

export interface TermCase {
  termYears: number
  firstPayment: number
  totalPaid: number
  totalInterest: number
  totalIndexation: number
}

export type TermAlternativesReason =
  | 'ready'
  | 'noTracks'
  | 'noPaymentLimit'
  | 'noAffordableTerm'

export interface TermAlternatives {
  /** The current scenario as entered (the lower-payment option when it is longest). */
  lowerPayment: TermCase | null
  /** Shortest whole term within the entered monthly payment limit. */
  shorterAffordable: TermCase | null
  paymentLimit: number | null
  reason: TermAlternativesReason
}

function caseFromResults(termYears: number, results: readonly TrackResult[]): TermCase | null {
  if (results.length === 0) return null
  const totals = sumTotals([...results])
  return {
    termYears,
    firstPayment: totals.firstPayment,
    totalPaid: totals.totalPaid,
    totalInterest: totals.totalInterest,
    totalIndexation: totals.totalIndexation,
  }
}

/**
 * Owner-occupied term alternatives: the current scenario versus the shortest
 * whole term whose first payment stays within the user's payment limit.
 *
 * Missing limits or a limit below even the longest term produce no shorter
 * case (no invented recommendation). Rates, mix proportions and fees are held
 * at their entered values, which the UI states explicitly.
 */
export function buildTermAlternatives(
  tracks: readonly AnalysisTrack[],
  currentTermYears: number,
  paymentLimit: number | null,
  annualInflation: number = FALLBACK_INFLATION,
): TermAlternatives {
  const currentResults = validResults(tracks, annualInflation)
  const safeCurrentTerm = Math.min(
    MAX_YEARS,
    Math.max(1, Number.isFinite(currentTermYears) ? Math.round(currentTermYears) : 1),
  )
  const limit =
    paymentLimit !== null && Number.isFinite(paymentLimit) && paymentLimit >= 0
      ? paymentLimit
      : null

  if (currentResults.length === 0) {
    return { lowerPayment: null, shorterAffordable: null, paymentLimit: limit, reason: 'noTracks' }
  }

  const lowerPayment = caseFromResults(safeCurrentTerm, currentResults)
  if (limit === null) {
    return {
      lowerPayment,
      shorterAffordable: null,
      paymentLimit: null,
      reason: 'noPaymentLimit',
    }
  }

  let shorterAffordable: TermCase | null = null
  for (let years = 1; years <= safeCurrentTerm; years += 1) {
    const results = validResults(tracks, annualInflation, { years })
    if (results.length !== tracks.length) continue
    const candidate = caseFromResults(years, results)
    if (!candidate) continue
    if (candidate.firstPayment <= limit) {
      shorterAffordable = candidate
      break
    }
  }

  return {
    lowerPayment,
    shorterAffordable,
    paymentLimit: limit,
    reason: shorterAffordable ? 'ready' : 'noAffordableTerm',
  }
}

export type RentalScenarioId = 'base' | 'rentDown' | 'vacancyUp' | 'paymentUp' | 'combined'

export interface RentalScenario {
  id: RentalScenarioId
  grossRent: number | null
  vacancyPercent: number | null
  declaredMonthlyCosts: number
  monthlyPayment: number | null
  vacancyAllowance: number | null
  effectiveRent: number | null
  netBeforeMortgage: number | null
  netAfterMortgage: number | null
  rentCoverageRatio: number | null
  grossRentCoversPayment: boolean | null
}

export interface DebtTrajectoryPoint {
  year: number
  closingBalance: number
}

export interface RentalAnalysisInput {
  tracks: readonly AnalysisTrack[]
  rental: GoalRentalInputs
  annualInflation?: number
  rateBumpPercent?: number
  vacancyIncreasePoints?: number
  rentDropPercent?: number
}

export interface RentalAnalysis {
  scenarios: RentalScenario[]
  basePayment: number | null
  stressedPayment: number | null
  debtTrajectory: DebtTrajectoryPoint[]
  missing: string[]
  rateBumpPercent: number
  vacancyIncreasePoints: number
  rentDropPercent: number
}

/**
 * Rental cash flow and downside cases for an investment property.
 *
 * Base figures come from the entered goal profile. The illustrative shocks are
 * fixed and stated: rent down 10%, vacancy up 10 percentage points, and the
 * first payment under a +1 point rate move on variable tracks (shared engine).
 * The combined case applies all three. Missing rent, vacancy or payment fields
 * leave the affected figures null instead of assuming precision.
 */
export function buildRentalAnalysis(input: RentalAnalysisInput): RentalAnalysis {
  const annualInflation = input.annualInflation ?? FALLBACK_INFLATION
  const rateBumpPercent = input.rateBumpPercent ?? 1
  const vacancyIncreasePoints = input.vacancyIncreasePoints ?? 10
  const rentDropPercent = input.rentDropPercent ?? 10

  const results = validResults(input.tracks, annualInflation)
  const baseFirstPayment = results.length > 0 ? sumTotals(results).firstPayment : 0
  const basePayment =
    Number.isFinite(baseFirstPayment) && baseFirstPayment > 0 ? round2(baseFirstPayment) : null
  const stressedRaw =
    results.length > 0 ? firstPaymentWithRateBump(results, rateBumpPercent, annualInflation) : 0
  const stressedPayment =
    basePayment === null || !Number.isFinite(stressedRaw) || stressedRaw <= 0
      ? null
      : round2(stressedRaw)

  const rent = parseGoalAmountText(input.rental.monthlyRentText)
  const vacancy = parseGoalPercentText(input.rental.vacancyPercentText)
  const expenses = parseGoalAmountText(input.rental.monthlyExpensesText)
  const insurance = parseGoalAmountText(input.rental.monthlyInsuranceText)
  const other = parseGoalAmountText(input.rental.otherMonthlyCostsText)
  const declaredCosts = round2((expenses ?? 0) + (insurance ?? 0) + (other ?? 0))

  const missing: string[] = []
  if (rent === null) missing.push('rent')
  if (vacancy === null) missing.push('vacancy')
  if (expenses === null) missing.push('expenses')
  if (insurance === null) missing.push('insurance')
  if (basePayment === null) missing.push('payment')

  const scenario = (
    id: RentalScenarioId,
    grossRent: number | null,
    vacancyPercent: number | null,
    monthlyPayment: number | null,
    derivedAllowed: boolean,
  ): RentalScenario => {
    const figures = derivedAllowed
      ? rentalFigures({
          grossRent,
          vacancyPercent,
          declaredMonthlyCosts: declaredCosts,
          monthlyPayment,
        })
      : {
          vacancyAllowance: null,
          effectiveRent: null,
          netBeforeMortgage: null,
          netAfterMortgage: null,
          rentCoverageRatio: null,
          grossRentCoversPayment: null,
        }
    return {
      id,
      grossRent: grossRent === null ? null : round2(grossRent),
      vacancyPercent,
      declaredMonthlyCosts: declaredCosts,
      monthlyPayment,
      ...figures,
    }
  }

  const rentDown =
    rent === null ? null : round2(rent * (1 - Math.max(0, Math.min(100, rentDropPercent)) / 100))
  const vacancyUp =
    vacancy === null
      ? null
      : Math.min(100, Math.max(0, vacancy + Math.max(0, vacancyIncreasePoints)))

  const scenarios: RentalScenario[] = [
    scenario('base', rent, vacancy, basePayment, rent !== null),
    scenario('rentDown', rentDown, vacancy, basePayment, rent !== null),
    scenario(
      'vacancyUp',
      rent,
      vacancyUp,
      basePayment,
      rent !== null && vacancy !== null,
    ),
    scenario(
      'paymentUp',
      rent,
      vacancy,
      stressedPayment,
      rent !== null && stressedPayment !== null,
    ),
    scenario(
      'combined',
      rentDown,
      vacancyUp,
      stressedPayment,
      rent !== null && vacancy !== null && stressedPayment !== null,
    ),
  ]

  const maxYears = results.reduce((longest, result) => Math.max(longest, result.yearlyRows.length), 0)
  const debtTrajectory: DebtTrajectoryPoint[] = []
  for (let year = 1; year <= maxYears; year += 1) {
    const closingBalance = results.reduce(
      (sum, result) => sum + (result.yearlyRows[year - 1]?.closing ?? 0),
      0,
    )
    debtTrajectory.push({ year, closingBalance: round2(closingBalance) })
  }

  return {
    scenarios,
    basePayment,
    stressedPayment,
    debtTrajectory,
    missing,
    rateBumpPercent,
    vacancyIncreasePoints,
    rentDropPercent,
  }
}

export interface PayoffPriorityRow {
  id: string
  type: TrackType
  balance: number
  fee: number
  exempt: boolean
  exemptReason: string | null
  nextPayment: number
  cashNeeded: number
  remainingInterest: number
  remainingIndexation: number
  avoidedCost: number
  horizonInterestIndexation: number
  feePerShekel: number
  rank: number
}

export interface PayoffPriorityResult {
  rows: PayoffPriorityRow[]
  order: string[]
  months: number
  horizonMonths: number
  totalCashNeeded: number
  totalFee: number
}

/**
 * Which track carries the lowest fee per shekel if paid off now, beside the
 * figures a borrower needs to weigh it: remaining balance, verified fee from
 * the existing fee rows, future interest and indexation avoided, the same cost
 * over a common horizon, cash needed now and the monthly payment removed.
 *
 * The rank only orders fee per shekel; it is not a winner claim. The UI shows
 * the liquidity and horizon trade-offs next to it.
 */
export function buildPayoffPriority(
  feeRows: readonly PrepaymentFeeRow[],
  tracks: readonly PrepaymentProjectionTrack[],
  months: number,
  horizonMonths = 60,
): PayoffPriorityResult {
  const horizon = Math.max(1, Math.round(horizonMonths))
  const trackById = new Map(tracks.map((track) => [track.id, track]))
  const candidates = feeRows.map((row) => ({
    id: row.id,
    balance: row.balance,
    fee: row.breakdown.fee,
  }))
  const totalBalance = candidates.reduce((sum, candidate) => sum + candidate.balance, 0)
  const plan = cheapestPrepaymentOrder(candidates, totalBalance)
  const rankById = new Map(plan.order.map((id, index) => [id, index + 1]))

  const rows: PayoffPriorityRow[] = []
  for (const row of feeRows) {
    const track = trackById.get(row.id)
    if (!track) continue
    const remainingRows = track.monthlyRows.slice(months)
    let remainingInterest = 0
    let remainingIndexation = 0
    let horizonInterestIndexation = 0
    remainingRows.forEach((entry, index) => {
      const cost = entry.interest + entry.indexation
      remainingInterest += entry.interest
      remainingIndexation += entry.indexation
      if (index < horizon) horizonInterestIndexation += cost
    })
    rows.push({
      id: row.id,
      type: row.type,
      balance: round2(row.balance),
      fee: round2(row.breakdown.fee),
      exempt: row.breakdown.exemptReason !== null,
      exemptReason: row.breakdown.exemptReason,
      nextPayment: round2(row.nextPayment),
      cashNeeded: round2(row.balance + row.breakdown.fee),
      remainingInterest: round2(remainingInterest),
      remainingIndexation: round2(remainingIndexation),
      avoidedCost: round2(remainingInterest + remainingIndexation),
      horizonInterestIndexation: round2(horizonInterestIndexation),
      feePerShekel: row.balance > 0 ? row.breakdown.fee / row.balance : 0,
      rank: rankById.get(row.id) ?? 0,
    })
  }

  return {
    rows,
    order: plan.order,
    months,
    horizonMonths: horizon,
    totalCashNeeded: round2(rows.reduce((sum, row) => sum + row.cashNeeded, 0)),
    totalFee: round2(rows.reduce((sum, row) => sum + row.fee, 0)),
  }
}
