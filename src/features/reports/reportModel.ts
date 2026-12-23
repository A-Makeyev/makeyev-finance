import {
  DTI_THRESHOLD,
  FALLBACK_INFLATION,
  MAX_TRACKS,
  PTI_DEFAULT_THRESHOLD,
  computeTrackResult,
  normalizeGraceMode,
  normalizeGraceMonths,
  normalizeResetMonths,
  peakPaymentYear,
  type AmortizationMethod,
  type GraceMode,
  type PropertyPurpose,
  type TrackType,
} from '@/lib/amortization'
import { compareCashFlows } from '@/features/compare/cashflow'
import {
  computeScenario,
  sharedFeeProfileFromTexts,
  type ScenarioResult,
  type SharedBuyerInputs,
} from '@/features/compare/computeScenario'
import { parseAmountText } from '@/lib/format'
import {
  RATE_VALIDITY_DAYS,
  RATE_VALIDITY_SOURCE_URL,
  parseDateOnly,
  rateValidityStatus,
  toDateOnly,
  type RateValidityStatus,
} from '@/lib/rateValidity'
import { clampPtiThreshold, type SavedMixScenario, type SavedTrackInput, type TrackState } from '@/stores/calculatorStore'
import type { ComparisonSnapshot } from '@/stores/comparisonStore'

/**
 * Pure report builder for the client-facing reports.
 *
 * Every number comes from the same shared engine the calculator and comparison
 * pages use (`computeScenario`, `computeTrackResult`, `compareCashFlows`), and
 * the inputs are the persisted snapshots those pages save. Nothing here keeps
 * its own amortization math, so a report cannot drift away from the app.
 *
 * The model keeps raw values and translation-neutral identifiers. Rendering
 * (labels, formatting, direction) lives in reportHtml.ts.
 */

export type ReportLocale = 'he' | 'en'

export interface ReportOptions {
  includeYearlySchedule?: boolean
  includeMonthlySchedule?: boolean
  includeAdvisorMetrics?: boolean
  /** Injected so tests and alerts evaluate validity on a fixed day. */
  now?: Date
}

export interface ResolvedReportOptions {
  includeYearlySchedule: boolean
  includeMonthlySchedule: boolean
  includeAdvisorMetrics: boolean
}

export interface SingleMixReportSource {
  kind: 'single'
  label: string
  tracks: SavedTrackInput[]
  scenario: SavedMixScenario | null
}

export interface ComparisonReportSource {
  kind: 'comparison'
  label: string
  snapshot: ComparisonSnapshot
}

export type ReportSource = SingleMixReportSource | ComparisonReportSource

export interface ReportTrackRow {
  type: TrackType
  amount: number
  annualRatePercent: number
  years: number
  method: AmortizationMethod
  resetMonths: number
  graceMonths: number
  graceMode: GraceMode
  marginPercent: number | null
  firstPayment: number
  totalPaid: number
  totalInterest: number
  totalIndexation: number
}

export interface ReportYearRow {
  year: number
  paid: number
  principal: number
  indexation: number
  principalIndexation: number
  interest: number
  closing: number
}

export interface ReportMonthRow {
  year: number
  month: number
  paid: number
  principal: number
  indexation: number
  principalIndexation: number
  interest: number
  /** Interest capitalized during full-deferral grace (0 otherwise). */
  capitalizedInterest: number
  closing: number
}

export interface ReportRateValidity {
  issueDate: string
  expiryDate: string
  status: RateValidityStatus
  daysRemaining: number
}

export interface ReportAdvisorMetrics {
  loanAmount: number
  weightedAvgInterestRate: number
  overpayPercent: number
  avgPaybackRatio: number
  variableSharePercent: number
  peakMonthlyPayment: number
  peakPaymentYear: number
  balanceAfter5Years: number
  paymentPer100k: number
  recommendedIncome: number | null
  totalInterest: number
  totalIndexation: number
}

export interface ReportInputPresence {
  propertyValue: boolean
  capital: boolean
  income: boolean
  loanAmount: boolean
  realtorPercent: boolean
  lawyerPercent: boolean
  appraiserFee: boolean
  renovations: boolean
  otherMonthly: boolean
  oneTimeExpenses: boolean
}

export interface ReportInputsSummary {
  propertyValue: number
  capital: number
  income: number
  loanAmount: number
  purpose: PropertyPurpose
  realtorPercent: number
  lawyerPercent: number
  appraiserFee: number
  renovations: number
  otherMonthly: number
  oneTimeExpenses: number
  ptiThresholdPercent: number
  suggestedCapital: number | null
  closingCostsTotal: number | null
  transactionCostsTotal: number | null
  upfrontTotal: number | null
  /** Which inputs the user actually typed; an explicit 0 is entered, not blank. */
  entered: ReportInputPresence
}

export interface ReportScenario {
  /** 1-based position, used for localized fallback labels. */
  index: number
  /** Raw user-entered label; may be empty. */
  label: string
  result: ScenarioResult
  tracks: ReportTrackRow[]
  schedule: ReportYearRow[]
  monthlySchedule: ReportMonthRow[]
  rateValidity: ReportRateValidity | null
  advisorMetrics: ReportAdvisorMetrics
}

export interface ReportCashFlowRow {
  baselineIndex: number
  baselineLabel: string
  candidateIndex: number
  candidateLabel: string
  horizonMonths: number
  horizonYears: number
  firstPaymentDelta: number
  interestDelta: number
  indexationDelta: number
  feesDelta: number
  balanceDelta: number
  netCashFlowDelta: number
  breakEvenMonth: number | null
  breaksEvenImmediately: boolean
}

export interface ReportAssumptions {
  inflationPercent: number
  ptiThresholdPercent: number
  dtiThresholdPercent: number
  rateValidityDays: number
  rateValiditySourceUrl: string
}

export interface ReportBase {
  generatedAt: string
  generatedDate: string
  label: string
  options: ResolvedReportOptions
  assumptions: ReportAssumptions
}

export interface SingleMixReport extends ReportBase {
  kind: 'single'
  inputs: ReportInputsSummary
  scenario: ReportScenario
}

export interface ComparisonReport extends ReportBase {
  kind: 'comparison'
  /** Two scenarios is the 1-on-1 report; three or more is the multi-mix report. */
  mode: 'duel' | 'multi'
  inputs: ReportInputsSummary
  scenarios: ReportScenario[]
  cashFlow: ReportCashFlowRow[]
}

export type ReportModel = SingleMixReport | ComparisonReport

const DEFAULT_SCENARIO: SavedMixScenario = {
  startingAmountText: '',
  propertyValueText: '',
  capitalText: '',
  incomeText: '',
  purpose: 'first',
  realtorPercentText: '',
  lawyerPercentText: '',
  appraiserFeeText: '',
  renovationAmountText: '',
  otherExpenses: [],
  ptiThresholdPercent: PTI_DEFAULT_THRESHOLD * 100,
  approvalDateText: '',
}

/** Resolves the optional module toggles with the report defaults. */
export function resolveReportOptions(options: ReportOptions = {}): ResolvedReportOptions {
  return {
    includeYearlySchedule: options.includeYearlySchedule ?? true,
    includeMonthlySchedule: options.includeMonthlySchedule ?? false,
    includeAdvisorMetrics: options.includeAdvisorMetrics ?? false,
  }
}

/** The local calendar date of `now` as YYYY-MM-DD (report generation day). */
function localDateOnly(now: Date): string {
  return toDateOnly(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
}

/** Normalizes one persisted track the same way the calculator store loads it. */
export function reportTrackState(track: SavedTrackInput, index: number): TrackState {
  return {
    id: `report-track-${index}`,
    type: track.type,
    amountText: track.amountText,
    yearsText: track.yearsText,
    yearsOverridden: track.yearsOverridden ?? false,
    rateText: track.rateText,
    resetMonths: normalizeResetMonths(track.type, track.resetMonths ?? 0),
    graceMonths: normalizeGraceMonths(track.graceMonths ?? 0, (Number(track.yearsText) || 0) * 12),
    graceMode: normalizeGraceMode(track.graceMode),
    marginText: track.marginText ?? '',
    method: track.method,
    isAutoRate: Boolean(track.rateText.trim()),
    loanShareMemory: null,
  }
}

/** Saved-mix scenario -> the shared buyer inputs the engine prices against. */
export function savedScenarioInputs(scenario: SavedMixScenario | null): SharedBuyerInputs {
  const source = scenario ?? DEFAULT_SCENARIO
  const profile = sharedFeeProfileFromTexts({
    realtorPercentText: source.realtorPercentText,
    lawyerPercentText: source.lawyerPercentText,
    appraiserFeeText: source.appraiserFeeText,
  })
  return {
    propertyValueText: source.propertyValueText,
    capitalText: source.capitalText,
    incomeText: source.incomeText,
    purpose: source.purpose,
    realtorPercent: profile.realtorPercent,
    lawyerPercent: profile.lawyerPercent,
    appraiserFee: profile.appraiserFee,
    renovations: parseAmountText(source.renovationAmountText),
    otherMonthly: source.otherExpenses.reduce(
      (sum, expense) => sum + parseAmountText(expense.amountText),
      0,
    ),
    oneTimeExpenses: source.otherExpenses.reduce(
      (sum, expense) => sum + parseAmountText(expense.oneTimeAmountText),
      0,
    ),
    // The calculator store clamps the ceiling while loading a saved mix, so
    // the report does the same to keep the two readings identical.
    ptiThresholdPercent: clampPtiThreshold(source.ptiThresholdPercent),
  }
}

/** Comparison snapshot shared inputs -> the same SharedBuyerInputs compare uses. */
export function comparisonSnapshotInputs(snapshot: ComparisonSnapshot): SharedBuyerInputs {
  const shared = snapshot.shared
  const profile = sharedFeeProfileFromTexts({
    realtorPercentText: shared.realtorPercentText,
    lawyerPercentText: shared.lawyerPercentText,
    appraiserFeeText: shared.appraiserFeeText,
  })
  return {
    propertyValueText: shared.propertyValueText,
    capitalText: shared.capitalText,
    incomeText: shared.incomeText,
    purpose: shared.purpose,
    realtorPercent: profile.realtorPercent,
    lawyerPercent: profile.lawyerPercent,
    appraiserFee: profile.appraiserFee,
    renovations: parseAmountText(shared.renovationAmountText),
    otherMonthly: shared.otherExpenses.reduce(
      (sum, expense) => sum + parseAmountText(expense.monthlyText),
      0,
    ),
    oneTimeExpenses: shared.otherExpenses.reduce(
      (sum, expense) => sum + parseAmountText(expense.oneTimeText),
      0,
    ),
    ptiThresholdPercent: shared.ptiThresholdPercent,
  }
}

/** Maps snapshot scenarios into the live TrackState shape used by computeScenario. */
export function comparisonScenarioTracks(snapshot: ComparisonSnapshot, scenarioIndex: number): TrackState[] {
  const scenario = snapshot.scenarios[scenarioIndex]
  if (!scenario) return []
  return scenario.tracks.slice(0, MAX_TRACKS).map((track, index) => ({
    id: `report-scenario-${scenarioIndex}-track-${index}`,
    type: track.type,
    amountText: track.amountText,
    yearsText: track.yearsText,
    yearsOverridden: track.yearsOverridden ?? (Number(track.yearsText) !== scenario.termYears),
    rateText: track.rateText,
    resetMonths: normalizeResetMonths(track.type, track.resetMonths ?? 0),
    graceMonths: normalizeGraceMonths(track.graceMonths ?? 0, (Number(track.yearsText) || 0) * 12),
    graceMode: normalizeGraceMode(track.graceMode),
    marginText: track.marginText ?? '',
    method: track.method,
    isAutoRate: Boolean(track.rateText.trim()),
    loanShareMemory: null,
  }))
}

/** Per-track rows, computed by the same pure function the mix totals use. */
function trackRowsOf(tracks: TrackState[]): ReportTrackRow[] {
  const rows: ReportTrackRow[] = []
  for (const track of tracks) {
    const result = computeTrackResult({
      principal: parseAmountText(track.amountText),
      years: Number(track.yearsText) || 0,
      annualRatePercent: Number(track.rateText) || 0,
      type: track.type,
      method: track.method,
      resetMonths: track.resetMonths,
      graceMonths: track.graceMonths,
      graceMode: track.graceMode,
      annualInflation: FALLBACK_INFLATION,
    })
    if (!result) continue
    const margin = Number(track.marginText)
    rows.push({
      type: track.type,
      amount: result.principal,
      annualRatePercent: result.annualRatePercent,
      years: result.years,
      method: track.method,
      resetMonths: track.resetMonths,
      graceMonths: track.graceMonths,
      graceMode: track.graceMode,
      marginPercent: Number.isFinite(margin) && margin > 0 ? margin : null,
      firstPayment: result.firstPayment,
      totalPaid: result.totalPaid,
      totalInterest: result.totalInterest,
      totalIndexation: result.totalIndexation,
    })
  }
  return rows
}

/** The rate-validity block shown in the report, with explicit issue/expiry dates. */
export function reportRateValidity(approvalDateText: string, now: Date): ReportRateValidity | null {
  const validity = rateValidityStatus(approvalDateText, now)
  const approved = parseDateOnly(approvalDateText)
  if (!validity || approved === null) return null
  return {
    issueDate: toDateOnly(approved),
    expiryDate: validity.validUntil,
    status: validity.status,
    daysRemaining: validity.daysRemaining,
  }
}

function advisorMetricsOf(result: ScenarioResult, monthlySchedule: ReportMonthRow[]): ReportAdvisorMetrics {
  let peakMonthlyPayment = 0
  for (const row of monthlySchedule) peakMonthlyPayment = Math.max(peakMonthlyPayment, row.paid)
  const yearFive = result.schedule.find((row) => row.year === 5)
  const lastYear = result.schedule[result.schedule.length - 1]
  return {
    loanAmount: result.loanAmount,
    weightedAvgInterestRate: result.weightedAvgInterestRate,
    overpayPercent: result.overpayPercent,
    avgPaybackRatio: result.avgPaybackRatio,
    variableSharePercent: result.variableSharePercent,
    peakMonthlyPayment,
    peakPaymentYear: peakPaymentYear(monthlySchedule),
    balanceAfter5Years: yearFive ? yearFive.closing : (lastYear?.closing ?? 0),
    paymentPer100k:
      result.loanAmount > 0 ? result.totals.firstPayment / (result.loanAmount / 100_000) : 0,
    recommendedIncome: result.recommendedIncome,
    totalInterest: result.totals.totalInterest,
    totalIndexation: result.totals.totalIndexation,
  }
}

function hasText(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim() !== ''
}

function inputsSummaryOf(
  inputs: SharedBuyerInputs,
  result: ScenarioResult,
  loanAmount: number,
  entered: ReportInputPresence,
): ReportInputsSummary {
  return {
    propertyValue: parseAmountText(inputs.propertyValueText),
    capital: parseAmountText(inputs.capitalText),
    income: parseAmountText(inputs.incomeText),
    loanAmount,
    purpose: inputs.purpose,
    realtorPercent: inputs.realtorPercent,
    lawyerPercent: inputs.lawyerPercent,
    appraiserFee: inputs.appraiserFee,
    renovations: inputs.renovations,
    otherMonthly: inputs.otherMonthly,
    oneTimeExpenses: inputs.oneTimeExpenses,
    ptiThresholdPercent: inputs.ptiThresholdPercent,
    suggestedCapital: result.suggestedCapital,
    closingCostsTotal: result.closingCosts?.total ?? null,
    transactionCostsTotal: result.transactionCosts?.total ?? null,
    upfrontTotal: result.upfrontTotal,
    entered,
  }
}

function scenarioReportOf(
  index: number,
  label: string,
  result: ScenarioResult,
  tracks: TrackState[],
  approvalDateText: string,
  now: Date,
): ReportScenario {
  const monthlySchedule: ReportMonthRow[] = result.monthlySchedule.map((row) => ({
    year: row.year,
    month: row.month,
    paid: row.paid,
    principal: row.principal,
    indexation: row.indexation,
    principalIndexation: row.principalIndexation,
    interest: row.interest,
    capitalizedInterest: row.capitalizedInterest,
    closing: row.closing,
  }))
  return {
    index,
    label: label.trim(),
    result,
    tracks: trackRowsOf(tracks),
    schedule: result.schedule.map((row) => ({ ...row })),
    monthlySchedule,
    rateValidity: reportRateValidity(approvalDateText, now),
    advisorMetrics: advisorMetricsOf(result, monthlySchedule),
  }
}

function assumptionsOf(ptiThresholdPercent: number): ReportAssumptions {
  return {
    inflationPercent: FALLBACK_INFLATION * 100,
    ptiThresholdPercent,
    dtiThresholdPercent: DTI_THRESHOLD * 100,
    rateValidityDays: RATE_VALIDITY_DAYS,
    rateValiditySourceUrl: RATE_VALIDITY_SOURCE_URL,
  }
}

/** Builds the single-mix report from a saved-mix (or current calculator) snapshot. */
export function buildSingleMixReport(
  source: SingleMixReportSource,
  options: ReportOptions = {},
): SingleMixReport {
  const now = options.now ?? new Date()
  const resolved = resolveReportOptions(options)
  const inputs = savedScenarioInputs(source.scenario)
  const tracks = source.tracks.map((track, index) => reportTrackState(track, index))
  const result = computeScenario(tracks, inputs)
  const raw = source.scenario
  const presence: ReportInputPresence = {
    propertyValue: hasText(raw?.propertyValueText),
    capital: hasText(raw?.capitalText),
    income: hasText(raw?.incomeText),
    loanAmount: source.tracks.some((track) => hasText(track.amountText)),
    realtorPercent: hasText(raw?.realtorPercentText),
    lawyerPercent: hasText(raw?.lawyerPercentText),
    appraiserFee: hasText(raw?.appraiserFeeText),
    renovations: hasText(raw?.renovationAmountText),
    otherMonthly: Boolean(raw?.otherExpenses.some((expense) => hasText(expense.amountText))),
    oneTimeExpenses: Boolean(
      raw?.otherExpenses.some((expense) => hasText(expense.oneTimeAmountText)),
    ),
  }
  const approvalDateText = source.scenario?.approvalDateText ?? ''
  const scenario = scenarioReportOf(1, source.label, result, tracks, approvalDateText, now)
  return {
    kind: 'single',
    generatedAt: now.toISOString(),
    generatedDate: localDateOnly(now),
    label: source.label.trim(),
    options: resolved,
    assumptions: assumptionsOf(inputs.ptiThresholdPercent),
    inputs: inputsSummaryOf(inputs, result, result.loanAmount, presence),
    scenario,
  }
}

function feesOf(result: ScenarioResult): number {
  return (result.closingCosts?.total ?? 0) + (result.transactionCosts?.total ?? 0)
}

/** Builds the comparison report (1-on-1 for two mixes, multi-mix for three or more). */
export function buildComparisonReport(
  source: ComparisonReportSource,
  options: ReportOptions = {},
): ComparisonReport {
  const now = options.now ?? new Date()
  const resolved = resolveReportOptions(options)
  const snapshot = source.snapshot
  const inputs = comparisonSnapshotInputs(snapshot)
  const sharedInput = snapshot.shared
  const presence: ReportInputPresence = {
    propertyValue: hasText(sharedInput.propertyValueText),
    capital: hasText(sharedInput.capitalText),
    income: hasText(sharedInput.incomeText),
    loanAmount: hasText(sharedInput.mortgageSumText),
    realtorPercent: hasText(sharedInput.realtorPercentText),
    lawyerPercent: hasText(sharedInput.lawyerPercentText),
    appraiserFee: hasText(sharedInput.appraiserFeeText),
    renovations: hasText(sharedInput.renovationAmountText),
    otherMonthly: sharedInput.otherExpenses.some((expense) => hasText(expense.monthlyText)),
    oneTimeExpenses: sharedInput.otherExpenses.some((expense) => hasText(expense.oneTimeText)),
  }
  const scenarios = snapshot.scenarios.map((scenario, index) => {
    const tracks = comparisonScenarioTracks(snapshot, index)
    const result = computeScenario(tracks, inputs)
    return scenarioReportOf(
      index + 1,
      scenario.label,
      result,
      tracks,
      scenario.approvalDateText ?? '',
      now,
    )
  })

  const priced = scenarios.filter(
    (scenario) => !scenario.result.isEmpty && !scenario.result.error && scenario.result.monthlySchedule.length > 0,
  )
  const cashFlow: ReportCashFlowRow[] = []
  if (priced.length >= 2) {
    const baseline = priced[0]
    const baselineSide = {
      label: baseline.label || `#${baseline.index}`,
      months: baseline.result.monthlySchedule,
      fees: feesOf(baseline.result),
    }
    for (const candidate of priced.slice(1)) {
      const comparison = compareCashFlows(baselineSide, {
        label: candidate.label || `#${candidate.index}`,
        months: candidate.result.monthlySchedule,
        fees: feesOf(candidate.result),
      })
      if (!comparison) continue
      cashFlow.push({
        baselineIndex: baseline.index,
        baselineLabel: baseline.label,
        candidateIndex: candidate.index,
        candidateLabel: candidate.label,
        horizonMonths: comparison.horizonMonths,
        horizonYears: comparison.horizonYears,
        firstPaymentDelta: comparison.firstPaymentDelta,
        interestDelta: comparison.interestDelta,
        indexationDelta: comparison.indexationDelta,
        feesDelta: comparison.feesDelta,
        balanceDelta: comparison.balanceDelta,
        netCashFlowDelta: comparison.netCashFlowDelta,
        breakEvenMonth: comparison.breakEvenMonth,
        breaksEvenImmediately: comparison.breaksEvenImmediately,
      })
    }
  }

  return {
    kind: 'comparison',
    mode: scenarios.length <= 2 ? 'duel' : 'multi',
    generatedAt: now.toISOString(),
    generatedDate: localDateOnly(now),
    label: source.label.trim(),
    options: resolved,
    assumptions: assumptionsOf(inputs.ptiThresholdPercent),
    inputs: inputsSummaryOf(
      inputs,
      scenarios[0]?.result ?? computeScenario([], inputs),
      parseAmountText(snapshot.shared.mortgageSumText),
      presence,
    ),
    scenarios,
    cashFlow,
  }
}

/** Builds a report from either snapshot source. */
export function buildReport(source: ReportSource, options: ReportOptions = {}): ReportModel {
  return source.kind === 'single'
    ? buildSingleMixReport(source, options)
    : buildComparisonReport(source, options)
}

/**
 * A stable, filesystem-safe report filename. The label contributes only ASCII
 * word characters, so a Hebrew label falls back to the report kind; the date
 * keeps successive downloads distinct.
 */
export function reportFilename(model: ReportModel): string {
  const kind = model.kind === 'single' ? 'mix' : model.mode === 'duel' ? 'compare-1on1' : 'compare-multi'
  const slug = model.label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return ['makeyev-report', kind, slug, model.generatedDate].filter(Boolean).join('-') + '.html'
}
