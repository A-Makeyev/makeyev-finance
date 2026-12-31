import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import {
  allocatePreset,
  autoFixVariableMix,
  DEFAULT_LAWYER_PERCENT,
  DEFAULT_REALTOR_PERCENT,
  DEFAULT_TERM_YEARS,
  DEFAULT_GRACE_MODE,
  defaultRateForType,
  defaultResetMonthsFor,
  normalizeGraceMode,
  normalizeGraceMonths,
  normalizeResetMonths,
  deriveLoanAmount,
  distributeEqually,
  isVariableType,
  LAWYER_MINIMUM_FEE,
  lawyerFee,
  MAX_HOME_VALUE,
  MAX_MIXES,
  MAX_OTHER_EXPENSES,
  MAX_TRACKS,
  MAX_YEARS,
  nextFreeTrackType,
  PRESETS,
  redistributeTrackAmounts,
  scaleTrackAmounts,
  splitLargestForNewTrack,
  VAT_RATE,
  type GraceMode,
  type LiveDefaultRates,
  type PresetId,
  type PropertyPurpose,
  type TrackType,
} from '@/lib/amortization'
import { DEFAULT_RATE_TRACK_TYPES, isValidDefaultRate } from '@/lib/trackDefaultRates'
import { constrainYearsText, formatAmountWithCaret, formatGroupedNumber, parseAmountText } from '@/lib/format'
import { parseDateOnly } from '@/lib/rateValidity'
import {
  computeScenario,
  sharedFeeProfileFromTexts,
  type ScenarioResult,
  type SharedBuyerInputs,
} from '@/features/compare/computeScenario'
import { createInitialTracks, syncTermYearsFromTracks, type TrackState } from '@/stores/calculatorStore'

/**
 * Comparison feature state - Option A (separate store), confirmed with the
 * user. The existing single-scenario calculator store is untouched; this
 * store holds N scenarios plus its own copy of the shared buyer inputs,
 * seeded once from the main calculator when the user arrives from there
 * (confirmed decision: own copy, no live sync).
 *
 * Every scenario's numbers are recomputed with the same pure functions the
 * main calculator uses (via computeScenario.ts) - no duplicated math.
 */

/**
 * One comparison scenario: a labeled track mix (and its term) evaluated against
 * the shared borrower inputs. The loan itself is NOT per scenario - one shared
 * סכום המשכנתא prices every column, so the comparison varies the MIX.
 */
export interface ComparisonScenario {
  id: string
  /** User-editable, e.g. "תמהיל שמרני". */
  label: string
  tracks: TrackState[]
  termYears: number
  /** Last chosen preset mix: highlights its button and keeps re-allocation exact. */
  activePreset: PresetId | null
  /**
   * אישור עקרוני approval date as a date-only 'YYYY-MM-DD', or '' when not
   * entered. Each mix is its own offer, so each carries its own date: the rate
   * quoted in a pre-approval holds for a fixed window (see
   * `src/lib/rateValidity.ts`), and offers compared side by side rarely share
   * one. Session input: never persisted, never part of the math.
   */
  approvalDateText: string
}

/** One repeatable shared expense row: a recurring monthly amount plus an
    optional one-time amount. Unlike the calculator's rows these carry no
    name/description - the compare page keeps just the two amounts. */
export interface SharedExpense {
  id: string
  monthlyText: string
  oneTimeText: string
}

/** The shared, entered-once buyer/property profile (own copy, seeded once). */
export interface ComparisonSharedInputs {
  propertyValueText: string
  capitalText: string
  incomeText: string
  purpose: PropertyPurpose
  /**
   * סכום המשכנתא - the loan, entered once and priced into every scenario
   * (calculator parity). With a property value set it mirrors property -
   * capital and locks; without one it defines the loan every mix is filled
   * and scaled from.
   */
  mortgageSumText: string
  /** Loan memory for the sum-field mirror when the property is cleared. */
  derivedLoanMemory: number
  /**
   * Transaction costs (calculator parity): realtor/lawyer as percent text
   * (blank falls back to the market norm, like the calculator), appraiser as
   * a flat ₪ fee, and the planned renovation budget. All are one-time costs;
   * renovations also eat into the capital the loan derives from.
   */
  realtorPercentText: string
  lawyerPercentText: string
  /** The ₪-inclusive mirror of the realtor/lawyer percents (calculator
      parity): the percent stays canonical, the ₪ side converts back into it.
      Both derive at recompute time, so these hold the mirrored display text. */
  realtorAmountText: string
  lawyerAmountText: string
  appraiserFeeText: string
  /** Statutory opening fee (פתיחת תיק) as entered text; 0 waives it. */
  renovationAmountText: string
  /** Repeatable expense rows (calculator parity): the monthly amounts fold
      into the payment-to-income check, the one-time amounts join the upfront
      cash total. Sums derive at recompute time - no cached copies. */
  otherExpenses: SharedExpense[]
  ptiThresholdPercent: number
}

/**
 * One track as stored in a comparison snapshot. Only the user-entered fields
 * are kept: ids and the live-only editing internals are re-created on load, so
 * a saved comparison can never carry a stale editing session.
 */
export interface ComparisonSnapshotTrack {
  type: TrackType
  amountText: string
  yearsText: string
  yearsOverridden: boolean
  rateText: string
  resetMonths: number
  graceMonths: number
  graceMode: GraceMode
  marginText: string
  method: TrackState['method']
}

/** One mix inside a saved comparison, including its own label and date. */
export interface ComparisonSnapshotScenario {
  label: string
  termYears: number
  activePreset: PresetId | null
  /** Optional so a snapshot stored before a date was entered is still valid. */
  approvalDateText?: string
  tracks: ComparisonSnapshotTrack[]
}

/**
 * The versioned input snapshot stored for a saved comparison.
 *
 * Deliberately contains only inputs: no computed results, no derived fee
 * mirrors, no ids. Opening a saved comparison recalculates every figure from
 * the shared engine, so a snapshot can never disagree with the calculator's
 * math. The version field lets a future migration detect an older shape.
 */
export interface ComparisonSnapshot {
  version: 1
  shared: {
    propertyValueText: string
    capitalText: string
    incomeText: string
    purpose: PropertyPurpose
    mortgageSumText: string
    realtorPercentText: string
    lawyerPercentText: string
    appraiserFeeText: string
    renovationAmountText: string
    otherExpenses: Array<{ monthlyText: string; oneTimeText: string }>
    ptiThresholdPercent: number
  }
  scenarios: ComparisonSnapshotScenario[]
}

/**
 * Derived fee-field UX (calculator parity): the market-norm hints shown on a
 * cleared pair, whether the ₪ mirrors have a basis to render against, and the
 * lawyer-floor flag the note under the pair explains.
 */
export interface ComparisonFeeHints {
  amountsVisible: boolean
  realtorPercentHint: string | null
  lawyerPercentHint: string | null
  realtorAmountHint: string | null
  lawyerAmountHint: string | null
  lawyerFloorApplied: boolean
}

export interface ComparisonState {
  scenarios: ComparisonScenario[]
  shared: ComparisonSharedInputs
  results: ScenarioResult[]
  fee: ComparisonFeeHints
  /** Live Bank of Israel prime anchor, or null before it arrives/hydrates. */
  primeRate: number | null
  /** Live non-prime default rates from the BOI workbooks; empty before arrival. */
  trackDefaultRates: LiveDefaultRates
  /** Serialized snapshot at the last save/load/reset; drives dirty tracking. */
  comparisonBaseline: string
  /** The saved comparison currently open, or null for unsaved work. */
  loadedComparisonId: string | null
  loadedComparisonLabel: string | null
  /** Set by the unsaved dialog's Save so the save control can open its dialog. */
  saveComparisonRequested: boolean
}

export interface ComparisonActions {
  setLabel(id: string, label: string): void
  /** אישור עקרוני date for one mix; date-only 'YYYY-MM-DD' or '' to clear. */
  setScenarioApprovalDate(id: string, raw: string): void
  setPropertyValue(raw: string, caret: number | null): { text: string; caret: number | null }
  setCapital(raw: string, caret: number | null): { text: string; caret: number | null }
  setIncome(raw: string, caret: number | null): { text: string; caret: number | null }
  /** Blur commits - the calculator's setPropertyBlur/setCapitalBlur/setIncomeBlur. */
  commitPropertyValueBlur(): void
  commitCapitalBlur(): void
  commitIncomeBlur(): void
  setPurpose(purpose: PropertyPurpose): void
  updateRealtorPercent(raw: string): string
  updateLawyerPercent(raw: string): string
  updateRealtorAmount(
    raw: string,
    caret: number | null,
  ): { text: string; caret: number | null }
  updateLawyerAmount(
    raw: string,
    caret: number | null,
  ): { text: string; caret: number | null }
  updateAppraiserFee(
    raw: string,
    caret: number | null,
  ): { text: string; caret: number | null }
  updateRenovationAmount(
    raw: string,
    caret: number | null,
  ): { text: string; caret: number | null }
  addSharedExpense(): void
  updateSharedExpenseMonthly(
    id: string,
    raw: string,
    caret: number | null,
  ): { text: string; caret: number | null }
  updateSharedExpenseOneTime(
    id: string,
    raw: string,
    caret: number | null,
  ): { text: string; caret: number | null }
  removeSharedExpense(id: string): void
  addScenario(): void
  duplicateScenario(id: string): void
  removeScenario(id: string): void
  addTrack(scenarioId: string): void
  removeTrack(scenarioId: string, trackId: string): void
  updateTrackAmount(
    scenarioId: string,
    trackId: string,
    raw: string,
    caret: number | null,
  ): { text: string; caret: number | null }
  commitTrackAmountBlur(scenarioId: string, trackId: string): void
  updateTrackRate(scenarioId: string, trackId: string, raw: string): void
  commitTrackRateBlur(scenarioId: string, trackId: string): void
  changeTrackType(scenarioId: string, trackId: string, type: TrackState['type']): void
  changeTrackResetMonths(scenarioId: string, trackId: string, resetMonths: number): void
  changeTrackGraceMonths(scenarioId: string, trackId: string, graceMonths: number): void
  changeTrackGraceMode(scenarioId: string, trackId: string, graceMode: GraceMode): void
  changeTrackMethod(scenarioId: string, trackId: string, method: TrackState['method']): void
  setScenarioTermYears(scenarioId: string, years: number): void
  updateTrackYears(scenarioId: string, trackId: string, raw: string): void
  commitTrackYearsBlur(scenarioId: string, trackId: string): void
  setMortgageSum(raw: string, caret: number | null): { text: string; caret: number | null }
  /**
   * One-click repair of a scenario's error state: trims an over-cap variable
   * mix back under the Bank of Israel 2/3 ceiling (the calculator's own
   * autofix rule, topped back up to the shared loan on the fixed side), and
   * normalises invalid terms/amounts against the shared loan.
   */
  fixScenario(scenarioId: string): void
  loadScenarioPreset(scenarioId: string, presetId: PresetId): void
  /** Replaces the whole comparison with a saved snapshot and re-baselines it. */
  loadSavedComparison(snapshot: ComparisonSnapshot, id?: string, label?: string): void
  /** Records the current comparison as saved, clearing the unsaved state. */
  markComparisonSaved(id?: string, label?: string): void
  /** Asks the save control to open its naming dialog (the unsaved dialog's Save). */
  requestSaveComparison(): void
  clearSaveComparisonRequest(): void
  /** Restores the last saved/loaded state, abandoning unsaved edits. */
  discardComparisonChanges(): void
  reset(): void
  /** Seeds/updates auto-rated prime tracks from the live BOI prime anchor. */
  applyPrimeRate(rate: number | null): void
  /** Seeds/updates auto-rated non-prime tracks from the live BOI defaults. */
  applyTrackDefaultRates(rates: LiveDefaultRates | null): void
}

export type ComparisonStore = ComparisonState & ComparisonActions

let nextScenarioId = 1
let nextTrackId = 1
let nextExpenseId = 1

function makeExpenseId(): string {
  return `cexpense-${nextExpenseId++}`
}

/** A blank shared expense row - the calculator opens with one as well. */
function blankExpense(): SharedExpense {
  return { id: makeExpenseId(), monthlyText: '', oneTimeText: '' }
}

function makeScenarioId(): string {
  return `scenario-${nextScenarioId++}`
}

function makeTrackId(): string {
  return `ctrack-${nextTrackId++}`
}

/**
 * A blank scenario's opening track: no amount, the given term, and the track
 * type's default rate. The rate IS seeded - a blank rate would price a 0% loan
 * the moment an amount is typed, which is a wrong number rather than a missing
 * one (same rule as commitTrackRateBlur). Everything else is the user's to
 * enter.
 */
function blankTrack(
  termYears: number,
  type: TrackType = 'fixed',
  primeRate: number | null = null,
  liveDefaultRates: LiveDefaultRates | null = null,
): TrackState {
  return {
    id: makeTrackId(),
    type,
    amountText: '',
    yearsText: String(termYears),
    yearsOverridden: false,
    rateText: String(defaultRateFor(type, primeRate, liveDefaultRates)),
    resetMonths: defaultResetMonthsFor(type),
    graceMonths: 0,
    graceMode: DEFAULT_GRACE_MODE,
    method: 'spitzer',
    isAutoRate: true,
    loanShareMemory: null,
  }
}

/**
 * The opening pair: scenario 1 (תמהיל 1) starts with the calculator's own
 * opening data - the ₪1,000,000 recommended mix (basket4) at the default term,
 * via the very same createInitialTracks the main calculator uses, so the
 * comparison's first column matches what a user sees on the calculator before
 * touching anything. Scenario 2 opens blank: it is the alternative the user
 * builds by hand (or by duplicating scenario 1).
 */
function createInitialScenarios(
  calculatorApprovalDate = '',
  primeRate: number | null = null,
  liveDefaultRates: LiveDefaultRates | null = null,
): ComparisonScenario[] {
  return [
    {
      id: makeScenarioId(),
      label: '',
      tracks: createInitialTracks(primeRate, liveDefaultRates),
      termYears: DEFAULT_TERM_YEARS,
      activePreset: 'basket4',
      // The calculator's אישור עקרוני date travels with the mix it belongs to.
      approvalDateText: calculatorApprovalDate,
    },
    {
      id: makeScenarioId(),
      label: '',
      tracks: [blankTrack(DEFAULT_TERM_YEARS, 'fixed', primeRate, liveDefaultRates)],
      termYears: DEFAULT_TERM_YEARS,
      activePreset: null,
      approvalDateText: '',
    },
  ]
}

function defaultSharedInputs(): ComparisonSharedInputs {
  return {
    propertyValueText: '',
    capitalText: '',
    incomeText: '',
    purpose: 'first',
    // The sum starts exactly like the calculator's: ₪1,000,000, the opening
    // mix's total (the calculator's startingAmountText prefill).
    mortgageSumText: '1,000,000',
    derivedLoanMemory: 0,
    // Blank is deliberate: the fee profile resolves to the market norm
    // (2% realtor / 0.5% lawyer) only when the fields look untouched, and a
    // blank field reads as "not entered" rather than a typed 0.
    realtorPercentText: '',
    lawyerPercentText: '',
    realtorAmountText: '',
    lawyerAmountText: '',
    appraiserFeeText: '',
    renovationAmountText: '',
    otherExpenses: [blankExpense()],
    ptiThresholdPercent: 33,
  }
}

/** A resting fee-hints block (no basis, cleared pair). recompute refines it. */
function defaultFeeHints(): ComparisonFeeHints {
  return {
    amountsVisible: false,
    realtorPercentHint: String(DEFAULT_REALTOR_PERCENT),
    lawyerPercentHint: String(DEFAULT_LAWYER_PERCENT),
    realtorAmountHint: null,
    lawyerAmountHint: null,
    lawyerFloorApplied: false,
  }
}

function toComputeInputs(shared: ComparisonSharedInputs): SharedBuyerInputs {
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
    // Sums derive from the rows at recompute time, so an edited row can
    // never leave a stale total behind.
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

/** Re-runs every scenario's numbers against the (possibly changed) shared inputs. */
function recompute(s: ComparisonState): void {
  s.scenarios.forEach(syncTermYearsFromTracks)
  syncFeeDialogue(s)
  s.results = s.scenarios.map((scenario) =>
    computeScenario(scenario.tracks, toComputeInputs(s.shared)),
  )
}

function findTrack(
  s: ComparisonState,
  scenarioId: string,
  trackId: string,
): TrackState | undefined {
  return s.scenarios
    .find((entry) => entry.id === scenarioId)
    ?.tracks.find((track) => track.id === trackId)
}

/** Default rate per track type, sharing the calculator's defaults and live rates. */
function defaultRateFor(
  type: TrackState['type'],
  primeRate: number | null,
  liveDefaultRates: LiveDefaultRates | null = null,
): number {
  return defaultRateForType(type, primeRate, liveDefaultRates)
}

/** Display text for a track amount: grouped whole shekels, blank for zero. */
function displayAmountText(amount: number): string {
  return amount > 0 ? Math.round(amount).toLocaleString('en-US') : ''
}

/** Sum of formatted amount texts as grouped shekels, blank when the sum is 0. */
function sumAmountsText(texts: string[]): string {
  const sum = texts.reduce((total, text) => total + parseAmountText(text), 0)
  return sum > 0 ? formatGroupedNumber(sum) : ''
}

/**
 * Capital left for the loan after renovations AND one-time expenses eat into
 * it (calculator parity): both are paid from savings, so the down-payment
 * equity - and the loan derived from it - shrinks. Monthly expenses do not.
 */
function capitalForLoan(s: ComparisonState): number {
  const oneTime = s.shared.otherExpenses.reduce(
    (sum, expense) => sum + parseAmountText(expense.oneTimeText),
    0,
  )
  return Math.max(
    0,
    parseAmountText(s.shared.capitalText) -
      parseAmountText(s.shared.renovationAmountText) -
      oneTime,
  )
}

/**
 * The loan every scenario is priced from, exactly like the calculator's
 * getLoanAmount: with a property value it is property - capital (and the sum
 * input follows and locks); without one the typed shared sum defines it.
 * Sharing it is the point of the page - the scenarios vary the MIX, not the
 * amount borrowed - and it is why the sum never mirrors back from one
 * scenario's tracks (whichever one would win is arbitrary).
 */
function loanAmount(s: ComparisonState): number {
  return deriveLoanAmount(
    parseAmountText(s.shared.propertyValueText),
    parseAmountText(s.shared.mortgageSumText),
    capitalForLoan(s),
  )
}

/** Percent text ('', '2', '2.5') to a non-negative finite number. */
function parsePercentText(text: string): number {
  const value = Number(text.replace(',', '.'))
  return Number.isFinite(value) && value > 0 ? value : 0
}

/** Cleared realtor percent rests on the market norm (calculator parity). */
function effectiveRealtorPercent(s: ComparisonState): number {
  const text = s.shared.realtorPercentText.trim()
  return text === '' ? DEFAULT_REALTOR_PERCENT : parsePercentText(text)
}

/** Cleared lawyer percent rests on the market norm (calculator parity). */
function effectiveLawyerPercent(s: ComparisonState): number {
  const text = s.shared.lawyerPercentText.trim()
  return text === '' ? DEFAULT_LAWYER_PERCENT : parsePercentText(text)
}

/**
 * Fee basis for the percent <-> ₪ conversion (calculator parity): the property
 * value, or the shared loan + post-cost capital when no property is entered.
 * One shared basis keeps the pair consistent across scenarios - the fees
 * describe the buyer, not the mix.
 */
function feeBasisOf(s: ComparisonState): number {
  const property = parseAmountText(s.shared.propertyValueText)
  if (property > 0) return property
  return loanAmount(s) + capitalForLoan(s)
}

/**
 * Percent text derived from an entered ₪ amount. Kept precise (2 decimals,
 * trailing zeros trimmed) so the mirrored ₪ round-trips from the percent.
 */
function percentTextFromAmount(percent: number): string {
  if (!Number.isFinite(percent) || percent <= 0) return ''
  return String(Number(percent.toFixed(2)))
}

/**
 * Keep the fee pair and its hints in step (calculator parity): the percent is
 * canonical, the ₪ mirror re-derives from it, and a cleared pair shows the
 * market norm as a hint instead of refilling. Also records whether the pair
 * has a basis to render the ₪ mirror against and whether the lawyer floor won.
 */
function syncFeeDialogue(s: ComparisonState): void {
  const realtorCleared = s.shared.realtorPercentText.trim() === ''
  const lawyerCleared = s.shared.lawyerPercentText.trim() === ''
  const basis = feeBasisOf(s)
  s.fee.amountsVisible = basis > 0
  s.fee.realtorPercentHint = realtorCleared ? String(DEFAULT_REALTOR_PERCENT) : null
  s.fee.lawyerPercentHint = lawyerCleared ? String(DEFAULT_LAWYER_PERCENT) : null
  if (basis > 0) {
    const realtorPreVat = (effectiveRealtorPercent(s) / 100) * basis
    const lawyerPercent = effectiveLawyerPercent(s)
    const lawyerPreVat = lawyerFee(basis, lawyerPercent)
    const realtorWithVat =
      realtorPreVat > 0 ? formatGroupedNumber(Math.round(realtorPreVat * (1 + VAT_RATE))) : ''
    const lawyerWithVat =
      lawyerPreVat > 0 ? formatGroupedNumber(Math.round(lawyerPreVat * (1 + VAT_RATE))) : ''
    s.fee.lawyerFloorApplied =
      !lawyerCleared &&
      lawyerPreVat > 0 &&
      (lawyerPercent / 100) * basis < LAWYER_MINIMUM_FEE - 1e-6
    // A typed percent rewrites its ₪ mirror; a cleared pair stays blank so the
    // hint shows (and the field never refills under the user).
    s.shared.realtorAmountText = realtorCleared ? '' : realtorWithVat
    s.shared.lawyerAmountText = lawyerCleared ? '' : lawyerWithVat
    s.fee.realtorAmountHint = realtorCleared ? realtorWithVat || null : null
    s.fee.lawyerAmountHint = lawyerCleared ? lawyerWithVat || null : null
  } else {
    s.shared.realtorAmountText = ''
    s.shared.lawyerAmountText = ''
    s.fee.realtorAmountHint = null
    s.fee.lawyerAmountHint = null
    s.fee.lawyerFloorApplied = false
  }
}

/** Pure scaleTrackAmounts applied to one scenario's tracks. */
function scaleScenarioTracks(s: ComparisonState, scenario: ComparisonScenario): void {
  const currentAmounts = scenario.tracks.map((track) => parseAmountText(track.amountText))
  const previousMemory = scenario.tracks.map((track) => track.loanShareMemory)
  const result = scaleTrackAmounts(currentAmounts, previousMemory, loanAmount(s))
  if (!result) return
  scenario.tracks.forEach((track, index) => {
    track.amountText = displayAmountText(result.amounts[index])
    track.loanShareMemory = result.shareMemory[index]
  })
}

/** Legacy snapTracksToLoan: proportional scale, or an equal split at zero. */
function snapScenarioTracksToLoan(s: ComparisonState, scenario: ComparisonScenario): void {
  const total = scenario.tracks.reduce((sum, track) => sum + parseAmountText(track.amountText), 0)
  if (total) {
    scaleScenarioTracks(s, scenario)
  } else {
    const amounts = distributeEqually(loanAmount(s), scenario.tracks.length)
    if (!amounts.length) return
    scenario.tracks.forEach((track, index) => {
      track.amountText = displayAmountText(amounts[index])
    })
  }
}

/**
 * True when the tracks still hold the active preset's OWN allocation, at
 * whatever scale - nobody has edited the mix by hand. Re-allocating such a
 * lineup from the preset at a new loan is exact (calculator parity).
 */
function amountsMirrorPreset(
  scenario: ComparisonScenario,
  primeRate: number | null = null,
  liveDefaultRates: LiveDefaultRates | null = null,
): boolean {
  if (!scenario.activePreset) return false
  const amounts = scenario.tracks.map((track) => parseAmountText(track.amountText))
  const total = amounts.reduce((sum, amount) => sum + amount, 0)
  const allocated = allocatePreset(scenario.activePreset, total, primeRate, liveDefaultRates)
  return (
    allocated.length === amounts.length &&
    allocated.every((track, index) => track.amount === amounts[index])
  )
}

/**
 * Fill/scale the tracks from the loan-defining inputs - a direct port of the
 * calculator's fillTracksFromLoanInput: a preset lineup re-allocates exactly,
 * a hand-built mix scales proportionally, an all-zero mix splits equally.
 */
function fillScenarioTracksFromLoanInput(s: ComparisonState, scenario: ComparisonScenario): void {
  const loan = loanAmount(s)
  const amounts = scenario.tracks.map((track) => parseAmountText(track.amountText))
  const preset = scenario.activePreset ? PRESETS[scenario.activePreset] : null
  const lineupMatches =
    preset !== null &&
    preset.length === scenario.tracks.length &&
    preset.every((definition, index) => definition.type === scenario.tracks[index].type)
  if (
    loan > 0 &&
    lineupMatches &&
    (amounts.some((amount) => amount === 0) ||
      amountsMirrorPreset(scenario, s.primeRate, s.trackDefaultRates))
  ) {
    const allocated = allocatePreset(
      scenario.activePreset!,
      loan,
      s.primeRate,
      s.trackDefaultRates,
    )
    scenario.tracks.forEach((track, index) => {
      track.amountText = displayAmountText(allocated[index].amount)
    })
    return
  }
  snapScenarioTracksToLoan(s, scenario)
}

/**
 * The shared sum field follows property - capital while a property is set, and
 * restores the (loan + capital) figure when the property is cleared - the
 * calculator's syncStartingFromProperty, hoisted to the one shared loan.
 */
function syncMortgageSumFromProperty(s: ComparisonState): void {
  const property = parseAmountText(s.shared.propertyValueText)
  if (property > 0) {
    const loan = loanAmount(s)
    s.shared.derivedLoanMemory = loan
    s.shared.mortgageSumText = loan > 0 ? formatGroupedNumber(loan) : ''
  } else if (s.shared.derivedLoanMemory > 0) {
    const gross = Math.round(s.shared.derivedLoanMemory + capitalForLoan(s))
    s.shared.mortgageSumText = gross > 0 ? formatGroupedNumber(gross) : ''
    s.shared.derivedLoanMemory = 0
  }
}

/**
 * The persisted input snapshot of the current comparison. Ids, derived fee
 * mirrors and results are deliberately excluded, so only real user input is
 * compared or stored.
 */
export function serializeComparisonSnapshot(
  state: Pick<ComparisonState, 'shared' | 'scenarios'>,
): ComparisonSnapshot {
  return {
    version: 1,
    shared: {
      propertyValueText: state.shared.propertyValueText,
      capitalText: state.shared.capitalText,
      incomeText: state.shared.incomeText,
      purpose: state.shared.purpose,
      mortgageSumText: state.shared.mortgageSumText,
      realtorPercentText: state.shared.realtorPercentText,
      lawyerPercentText: state.shared.lawyerPercentText,
      appraiserFeeText: state.shared.appraiserFeeText,
      renovationAmountText: state.shared.renovationAmountText,
      otherExpenses: state.shared.otherExpenses.map((expense) => ({
        monthlyText: expense.monthlyText,
        oneTimeText: expense.oneTimeText,
      })),
      ptiThresholdPercent: state.shared.ptiThresholdPercent,
    },
    scenarios: state.scenarios.map((scenario) => ({
      label: scenario.label,
      termYears: scenario.termYears,
      activePreset: scenario.activePreset,
      approvalDateText: scenario.approvalDateText,
      tracks: scenario.tracks.map((track) => ({
        type: track.type,
        amountText: track.amountText,
        yearsText: track.yearsText,
        yearsOverridden: track.yearsOverridden ?? false,
        rateText: track.rateText,
        resetMonths: track.resetMonths,
        graceMonths: track.graceMonths,
        graceMode: track.graceMode,
        marginText: track.marginText ?? '',
        method: track.method,
      })),
    })),
  }
}

/** Stable serialization used by the dirty check and the saved baseline. */
function comparisonBaselineOf(state: Pick<ComparisonState, 'shared' | 'scenarios'>): string {
  return JSON.stringify(serializeComparisonSnapshot(state))
}

/** True when the comparison differs from its last save/load/reset baseline. */
export function isComparisonDirty(
  state: Pick<ComparisonState, 'comparisonBaseline' | 'shared' | 'scenarios'>,
): boolean {
  return state.comparisonBaseline !== comparisonBaselineOf(state)
}

/**
 * Replaces the live comparison with a stored snapshot. Every derived field is
 * rebuilt by recompute(), so the loaded numbers always come from the current
 * shared engine rather than anything cached in the saved document.
 */
function applyComparisonSnapshot(s: ComparisonState, snapshot: ComparisonSnapshot): void {
  s.shared = {
    propertyValueText: snapshot.shared.propertyValueText,
    capitalText: snapshot.shared.capitalText,
    incomeText: snapshot.shared.incomeText,
    purpose: snapshot.shared.purpose,
    mortgageSumText: snapshot.shared.mortgageSumText,
    realtorPercentText: snapshot.shared.realtorPercentText,
    lawyerPercentText: snapshot.shared.lawyerPercentText,
    realtorAmountText: '',
    lawyerAmountText: '',
    appraiserFeeText: snapshot.shared.appraiserFeeText,
    renovationAmountText: snapshot.shared.renovationAmountText,
    otherExpenses: snapshot.shared.otherExpenses
      .slice(0, MAX_OTHER_EXPENSES)
      .map((expense) => ({
        id: makeExpenseId(),
        monthlyText: expense.monthlyText,
        oneTimeText: expense.oneTimeText,
      })),
    ptiThresholdPercent: snapshot.shared.ptiThresholdPercent,
    derivedLoanMemory: 0,
  }
  s.scenarios = snapshot.scenarios.slice(0, MAX_MIXES).map((scenario) => {
    const termYears = Math.min(MAX_YEARS, Math.max(1, Math.round(scenario.termYears)))
    return {
      id: makeScenarioId(),
      label: scenario.label,
      termYears,
      activePreset: scenario.activePreset,
      approvalDateText:
        parseDateOnly(scenario.approvalDateText ?? '') === null
          ? ''
          : (scenario.approvalDateText ?? '').trim(),
      tracks: scenario.tracks.slice(0, MAX_TRACKS).map((track) => ({
        id: makeTrackId(),
        type: track.type,
        amountText: track.amountText,
        yearsText: track.yearsText,
        yearsOverridden:
          track.yearsOverridden ?? (Number(track.yearsText) !== termYears),
        rateText: track.rateText,
        resetMonths: normalizeResetMonths(track.type, track.resetMonths ?? 0),
        graceMonths: normalizeGraceMonths(
          track.graceMonths ?? 0,
          (Number(track.yearsText) || 0) * 12,
        ),
        graceMode: normalizeGraceMode(track.graceMode),
        marginText: track.marginText ?? '',
        method: track.method,
        isAutoRate: Boolean(track.rateText.trim()),
        loanShareMemory: null,
      })),
    }
  })
  recompute(s)
}

/**
 * A shared loan-input edit (the sum / property / capital): re-derive the sum's
 * mirror and re-fill every scenario's mix at the new loan.
 */
function applySharedLoanInput(s: ComparisonState): void {
  syncMortgageSumFromProperty(s)
  s.scenarios.forEach((scenario) => fillScenarioTracksFromLoanInput(s, scenario))
}

export const useComparisonStore = create<ComparisonStore>()(
  immer((set) => ({
    scenarios: createInitialScenarios(),
    shared: defaultSharedInputs(),
    results: [],
    fee: defaultFeeHints(),
    primeRate: null,
    trackDefaultRates: {},
    comparisonBaseline: '',
    loadedComparisonId: null,
    loadedComparisonLabel: null,
    saveComparisonRequested: false,

    setLabel: (id, label) => {
      set((s) => {
        const scenario = s.scenarios.find((entry) => entry.id === id)
        if (scenario) scenario.label = label
      })
    },

    setScenarioApprovalDate: (id, raw) => {
      set((s) => {
        const scenario = s.scenarios.find((entry) => entry.id === id)
        if (!scenario) return
        // A malformed value clears rather than storing junk the chip would
        // silently swallow. No recompute: the date never feeds the math.
        scenario.approvalDateText = parseDateOnly(raw) === null ? '' : raw.trim()
      })
    },

    setPropertyValue: (raw, caret) => {
      const formatted = formatAmountWithCaret(raw, caret)
      // Same home-price cap as the main calculator: one clamp at the input.
      const cappedText =
        parseAmountText(formatted.text) > MAX_HOME_VALUE
          ? formatAmountWithCaret(String(MAX_HOME_VALUE), null).text
          : formatted.text
      const cappedCaret =
        formatted.caret === null ? null : Math.min(formatted.caret, cappedText.length)
      set((s) => {
        s.shared.propertyValueText = cappedText
        // Calculator parity: the property re-derives the loan - the shared sum
        // field follows (property - capital) and every scenario's mix fills or
        // scales with it.
        applySharedLoanInput(s)
        recompute(s)
      })
      return { text: cappedText, caret: cappedCaret }
    },

    setCapital: (raw, caret) => {
      const formatted = formatAmountWithCaret(raw, caret)
      set((s) => {
        s.shared.capitalText = formatted.text
        // Calculator parity: the capital re-derives the shared loan.
        applySharedLoanInput(s)
        recompute(s)
      })
      return formatted
    },

    setIncome: (raw, caret) => {
      const formatted = formatAmountWithCaret(raw, caret)
      set((s) => {
        s.shared.incomeText = formatted.text
        recompute(s)
      })
      return formatted
    },

    // Blur commits format the typed text one last time (calculator parity:
    // setPropertyBlur/setCapitalBlur/setIncomeBlur). No recompute - the
    // parse value is unchanged, only the grouping is finalized.
    commitPropertyValueBlur: () => {
      set((s) => {
        s.shared.propertyValueText = formatAmountWithCaret(s.shared.propertyValueText, null).text
      })
    },

    commitCapitalBlur: () => {
      set((s) => {
        s.shared.capitalText = formatAmountWithCaret(s.shared.capitalText, null).text
      })
    },

    commitIncomeBlur: () => {
      set((s) => {
        s.shared.incomeText = formatAmountWithCaret(s.shared.incomeText, null).text
      })
    },

    setPurpose: (purpose) => {
      set((s) => {
        s.shared.purpose = purpose
        recompute(s)
      })
    },

    updateRealtorPercent: (raw) => {
      const clean = sanitizePercentInput(raw)
      set((s) => {
        s.shared.realtorPercentText = clean
        recompute(s)
      })
      return clean
    },

    updateLawyerPercent: (raw) => {
      const clean = sanitizePercentInput(raw)
      set((s) => {
        s.shared.lawyerPercentText = clean
        recompute(s)
      })
      return clean
    },

    updateRealtorAmount: (raw, caret) => {
      const formatted = formatAmountWithCaret(raw, caret)
      set((s) => {
        const basis = feeBasisOf(s)
        const value = parseAmountText(formatted.text)
        // Editing the ₪ side sets the equivalent percent (the percent stays
        // canonical); recompute then mirrors the ₪ back from it. A cleared or
        // zero field restores the market-norm hint like the property field.
        if (basis > 0) {
          s.shared.realtorPercentText =
            value > 0 ? percentTextFromAmount((value / (1 + VAT_RATE) / basis) * 100) : ''
        }
        recompute(s)
      })
      return formatted
    },

    updateLawyerAmount: (raw, caret) => {
      const formatted = formatAmountWithCaret(raw, caret)
      set((s) => {
        const basis = feeBasisOf(s)
        const value = parseAmountText(formatted.text)
        if (basis > 0) {
          s.shared.lawyerPercentText =
            value > 0 ? percentTextFromAmount((value / (1 + VAT_RATE) / basis) * 100) : ''
        }
        recompute(s)
        // Keep the typed ₪ figure when the ₪6,000 pre-VAT minimum would have
        // replaced it (calculator parity): the field shows what was typed and
        // the floor note explains that the real fee is the minimum.
        if (s.fee.lawyerFloorApplied) s.shared.lawyerAmountText = formatted.text
      })
      return formatted
    },

    updateAppraiserFee: (raw, caret) => {
      const formatted = formatAmountWithCaret(raw, caret)
      set((s) => {
        s.shared.appraiserFeeText = formatted.text
        recompute(s)
      })
      return formatted
    },

    updateRenovationAmount: (raw, caret) => {
      const formatted = formatAmountWithCaret(raw, caret)
      set((s) => {
        s.shared.renovationAmountText = formatted.text
        // Calculator parity: renovations reduce the capital the loan is
        // derived from, so the shared loan and every scenario re-fill.
        applySharedLoanInput(s)
        recompute(s)
      })
      return formatted
    },

    addSharedExpense: () => {
      set((s) => {
        if (s.shared.otherExpenses.length >= MAX_OTHER_EXPENSES) return
        s.shared.otherExpenses.push(blankExpense())
        recompute(s)
      })
    },

    updateSharedExpenseMonthly: (id, raw, caret) => {
      const formatted = formatAmountWithCaret(raw, caret)
      set((s) => {
        const expense = s.shared.otherExpenses.find((entry) => entry.id === id)
        if (expense) expense.monthlyText = formatted.text
        recompute(s)
      })
      return formatted
    },

    updateSharedExpenseOneTime: (id, raw, caret) => {
      const formatted = formatAmountWithCaret(raw, caret)
      set((s) => {
        const expense = s.shared.otherExpenses.find((entry) => entry.id === id)
        if (expense) expense.oneTimeText = formatted.text
        // Calculator parity: a one-time expense eats the down-payment equity
        // like renovations, so the shared loan and every scenario re-fill.
        applySharedLoanInput(s)
        recompute(s)
      })
      return formatted
    },

    removeSharedExpense: (id) => {
      set((s) => {
        s.shared.otherExpenses = s.shared.otherExpenses.filter((entry) => entry.id !== id)
        // Removing a row can restore equity (a one-time amount goes with it),
        // so re-derive the shared loan like an edit does.
        applySharedLoanInput(s)
        recompute(s)
      })
    },

    addScenario: () => {
      set((s) => {
        if (s.scenarios.length >= MAX_MIXES) return
        s.scenarios.push({
          id: makeScenarioId(),
          label: '',
          // Start empty: the user builds the alternative mix by hand (or
          // duplicates an existing scenario instead).
          tracks: [blankTrack(DEFAULT_TERM_YEARS, 'fixed', s.primeRate, s.trackDefaultRates)],
          termYears: DEFAULT_TERM_YEARS,
          activePreset: null,
          approvalDateText: '',
        })
        recompute(s)
      })
    },

    duplicateScenario: (id) => {
      set((s) => {
        if (s.scenarios.length >= MAX_MIXES) return
        const index = s.scenarios.findIndex((entry) => entry.id === id)
        if (index < 0) return
        const source = s.scenarios[index]
        // Deep copy with fresh ids so editing one copy never touches the other.
        s.scenarios.splice(index + 1, 0, {
          id: makeScenarioId(),
          label: source.label,
          tracks: source.tracks.map((track) => ({ ...track, id: makeTrackId() })),
          termYears: source.termYears,
          activePreset: source.activePreset,
          // The copy is the same offer, so it starts on the same date.
          approvalDateText: source.approvalDateText,
        })
        recompute(s)
      })
    },

    removeScenario: (id) => {
      set((s) => {
        if (s.scenarios.length <= 2) return
        s.scenarios = s.scenarios.filter((entry) => entry.id !== id)
        recompute(s)
      })
    },

    addTrack: (scenarioId) => {
      set((s) => {
        const scenario = s.scenarios.find((entry) => entry.id === scenarioId)
        if (!scenario || scenario.tracks.length >= MAX_TRACKS) return
        // Prefer a type the scenario does not already hold; repeats are fine.
        const freeType = nextFreeTrackType(scenario.tracks.map((track) => track.type)) ?? 'fixed'
        const track = blankTrack(scenario.termYears, freeType, s.primeRate, s.trackDefaultRates)
        scenario.tracks.push(track)
        // Calculator parity: a blank new track is funded by moving half of the
        // largest existing track's amount over, keeping the loan total constant.
        if (!track.amountText.trim()) {
          const amounts = splitLargestForNewTrack(
            scenario.tracks.slice(0, -1).map((existing) => parseAmountText(existing.amountText)),
          )
          if (amounts) {
            scenario.tracks.forEach((existing, index) => {
              existing.amountText = displayAmountText(amounts[index])
            })
          }
          // ...and the shared loan from the תמהילים section funds whatever the
          // split above could not: a scenario with no amounts at all gets the
          // loan split equally across its tracks (last one absorbs the
          // remainder), and a mix whose total drifted off the shared loan is
          // snapped back onto it. A mix that already totals the loan is left
          // exactly as the split left it.
          const loan = loanAmount(s)
          if (loan > 0) {
            const total = scenario.tracks.reduce(
              (sum, entry) => sum + parseAmountText(entry.amountText),
              0,
            )
            if (total === 0) {
              const shares = distributeEqually(loan, scenario.tracks.length)
              scenario.tracks.forEach((entry, index) => {
                entry.amountText = displayAmountText(shares[index])
              })
            } else if (total !== loan) {
              snapScenarioTracksToLoan(s, scenario)
            }
          }
        }
        recompute(s)
      })
    },

    removeTrack: (scenarioId, trackId) => {
      set((s) => {
        const scenario = s.scenarios.find((entry) => entry.id === scenarioId)
        if (!scenario || scenario.tracks.length <= 1) return
        scenario.tracks = scenario.tracks.filter((track) => track.id !== trackId)
        recompute(s)
      })
    },

    updateTrackAmount: (scenarioId, trackId, raw, caret) => {
      const formatted = formatAmountWithCaret(raw, caret)
      set((s) => {
        const scenario = s.scenarios.find((entry) => entry.id === scenarioId)
        if (!scenario) return
        const index = scenario.tracks.findIndex((track) => track.id === trackId)
        if (index < 0) return
        const track = scenario.tracks[index]
        // The shared loan pins the mix (one loan for all - the scenarios vary
        // only the mix): editing one track rebalances its siblings in the SAME
        // scenario so that scenario still totals the loan. A single-track
        // scenario has nothing to rebalance against and keeps the typed amount.
        const updated = redistributeTrackAmounts(
          parseAmountText(formatted.text),
          scenario.tracks
            .filter((_, i) => i !== index)
            .map((other) => parseAmountText(other.amountText)),
          loanAmount(s),
        )
        if (updated) {
          let otherIndex = 0
          scenario.tracks.forEach((other, i) => {
            if (i === index) return
            other.amountText = displayAmountText(updated[otherIndex++])
          })
        }
        track.amountText = formatted.text
        track.loanShareMemory = null
        recompute(s)
      })
      return formatted
    },

    commitTrackAmountBlur: (scenarioId, trackId) => {
      set((s) => {
        const scenario = s.scenarios.find((entry) => entry.id === scenarioId)
        if (!scenario) return
        const track = findTrack(s, scenarioId, trackId)
        if (!track) return
        const hadAmounts = scenario.tracks.some((entry) => parseAmountText(entry.amountText) > 0)
        track.amountText = formatAmountWithCaret(track.amountText, null).text
        // Calculator parity: the blur snap reconciles the mix to the shared
        // loan. A scenario nobody has entered anything into is left blank -
        // merely focusing and leaving an empty amount field must not conjure a
        // mix out of the loan.
        if (hadAmounts && loanAmount(s) > 0) {
          snapScenarioTracksToLoan(s, scenario)
        }
        recompute(s)
      })
    },

    updateTrackRate: (scenarioId, trackId, raw) => {
      set((s) => {
        const track = findTrack(s, scenarioId, trackId)
        if (!track) return
        track.rateText = raw
        track.isAutoRate = false
        recompute(s)
      })
    },

    commitTrackRateBlur: (scenarioId, trackId) => {
      set((s) => {
        const track = findTrack(s, scenarioId, trackId)
        if (!track) return
        // A cleared rate would silently compute at 0% - reseed the type's
        // default (mirrors the main calculator's commitTrackRateBlur).
        if (!track.rateText.trim()) {
          track.rateText = String(
            defaultRateFor(track.type, s.primeRate, s.trackDefaultRates),
          )
          track.isAutoRate = true
        }
        recompute(s)
      })
    },

    changeTrackType: (scenarioId, trackId, type) => {
      set((s) => {
        const track = findTrack(s, scenarioId, trackId)
        if (!track) return
        track.type = type
        track.resetMonths = defaultResetMonthsFor(type)
        // Reseed the default rate unless the user typed a custom one (same
        // rule as the main calculator's applyTrackTypeLogic).
        if (track.rateText.trim() && !track.isAutoRate) {
          recompute(s)
          return
        }
        track.rateText = String(defaultRateFor(type, s.primeRate, s.trackDefaultRates))
        track.isAutoRate = true
        recompute(s)
      })
    },

    changeTrackResetMonths: (scenarioId, trackId, resetMonths) => {
      set((s) => {
        const track = findTrack(s, scenarioId, trackId)
        if (!track) return
        track.resetMonths = normalizeResetMonths(track.type, resetMonths)
        recompute(s)
      })
    },

    changeTrackGraceMonths: (scenarioId, trackId, graceMonths) => {
      set((s) => {
        const track = findTrack(s, scenarioId, trackId)
        if (!track) return
        track.graceMonths = normalizeGraceMonths(
          graceMonths,
          (Number(track.yearsText) || 0) * 12,
        )
        recompute(s)
      })
    },

    changeTrackGraceMode: (scenarioId, trackId, graceMode) => {
      set((s) => {
        const track = findTrack(s, scenarioId, trackId)
        if (!track) return
        track.graceMode = normalizeGraceMode(graceMode)
        recompute(s)
      })
    },

    changeTrackMethod: (scenarioId, trackId, method) => {
      set((s) => {
        const track = findTrack(s, scenarioId, trackId)
        if (!track) return
        track.method = method
        recompute(s)
      })
    },

    setScenarioTermYears: (scenarioId, years) => {
      set((s) => {
        const scenario = s.scenarios.find((entry) => entry.id === scenarioId)
        if (!scenario || !Number.isFinite(years)) return
        years = Math.min(MAX_YEARS, Math.max(1, Math.round(years)))
        scenario.termYears = years
        scenario.tracks.forEach((track) => {
          track.yearsOverridden = false
          track.yearsText = String(years)
          track.graceMonths = normalizeGraceMonths(track.graceMonths, years * 12)
        })
        recompute(s)
      })
    },

    updateTrackYears: (scenarioId, trackId, raw) => {
      set((s) => {
        const track = findTrack(s, scenarioId, trackId)
        if (!track) return
        track.yearsText = constrainYearsText(raw, MAX_YEARS)
        track.yearsOverridden = true
      })
    },

    commitTrackYearsBlur: (scenarioId, trackId) => {
      set((s) => {
        const track = findTrack(s, scenarioId, trackId)
        if (!track) return
        track.yearsText = constrainYearsText(track.yearsText, MAX_YEARS) || '1'
        track.graceMonths = normalizeGraceMonths(track.graceMonths, Number(track.yearsText) * 12)
        recompute(s)
      })
    },

    setMortgageSum: (raw, caret) => {
      const formatted = formatAmountWithCaret(raw, caret)
      set((s) => {
        s.shared.mortgageSumText = formatted.text
        // One loan for all: a typed sum fills/scales EVERY scenario's mix
        // (preset lineups re-allocate exactly, hand-built mixes scale, zeros
        // split) so the columns stay directly comparable.
        s.scenarios.forEach((scenario) => fillScenarioTracksFromLoanInput(s, scenario))
        recompute(s)
      })
      return formatted
    },

    fixScenario: (scenarioId) => {
      set((s) => {
        const index = s.scenarios.findIndex((entry) => entry.id === scenarioId)
        if (index < 0) return
        const scenario = s.scenarios[index]
        const error = s.results[index]?.error
        if (!error) return
        const loan = loanAmount(s)

        if (error === 'variableCap') {
          const fix = autoFixVariableMix(
            scenario.tracks.map((track) => ({
              amount: parseAmountText(track.amountText),
              isVariable: isVariableType(track.type),
            })),
          )
          if (fix.convertedToFixedIndex !== null) {
            const converted = scenario.tracks[fix.convertedToFixedIndex]
            converted.type = 'fixed'
            converted.resetMonths = 0
            // Same rule as changeTrackType: keep a custom rate, reseed an auto one.
            if (!converted.rateText.trim() || converted.isAutoRate) {
              converted.rateText = String(
                defaultRateFor('fixed', s.primeRate, s.trackDefaultRates),
              )
              converted.isAutoRate = true
            }
          }
          scenario.tracks.forEach((track, trackIndex) => {
            track.amountText = displayAmountText(Math.max(0, fix.amounts[trackIndex]))
          })
          // The trim takes the excess off the variable side. On this page the
          // shared loan is the invariant every column is compared at, so the
          // excess returns to the fixed side instead of leaving the loan.
          if (loan > 0) {
            const total = scenario.tracks.reduce(
              (sum, track) => sum + parseAmountText(track.amountText),
              0,
            )
            const shortfall = loan - total
            if (shortfall > 0) {
              const fundedFixed = scenario.tracks.filter(
                (track) => !isVariableType(track.type) && parseAmountText(track.amountText) > 0,
              )
              if (fundedFixed.length > 0) {
                const target = fundedFixed[fundedFixed.length - 1]
                target.amountText = displayAmountText(
                  parseAmountText(target.amountText) + shortfall,
                )
              } else {
                // No fixed track carries money: split the shortfall across the
                // fixed tracks (autoFixVariableMix always leaves at least one).
                const fixedTracks = scenario.tracks.filter(
                  (track) => !isVariableType(track.type),
                )
                const shares = distributeEqually(shortfall, fixedTracks.length)
                fixedTracks.forEach((track, fixedIndex) => {
                  track.amountText = displayAmountText(shares[fixedIndex])
                })
              }
            }
          }
          // The repaired mix no longer matches the preset that seeded it.
          scenario.activePreset = null
        } else {
          // 'positive': every track needs a 1..30 year term and a positive
          // amount. Clamp the term, drop zero amounts, then fund whatever is
          // left from the shared loan (the same rule the add-track uses).
          const years = Math.min(
            MAX_YEARS,
            Math.max(1, Math.round(scenario.termYears) || DEFAULT_TERM_YEARS),
          )
          scenario.termYears = years
          scenario.tracks.forEach((track) => {
            const trackYears = Number(track.yearsText)
            if (!Number.isFinite(trackYears) || trackYears < 1 || trackYears > MAX_YEARS) {
              track.yearsText = String(years)
            }
            if (parseAmountText(track.amountText) <= 0) track.amountText = ''
          })
          scenario.activePreset = null
          if (loan > 0) fillScenarioTracksFromLoanInput(s, scenario)
        }
        recompute(s)
      })
    },

    loadScenarioPreset: (scenarioId, presetId) => {
      set((s) => {
        const scenario = s.scenarios.find((entry) => entry.id === scenarioId)
        if (!scenario || !PRESETS[presetId]) return
        // Calculator parity (loadPreset): allocate at the shared loan, or at
        // the tracks' current total when no loan is derivable. With the shared
        // sum set, picking a mix on a blank scenario prices it right away -
        // the loan is the one typed once for the whole page.
        const existingTotal = scenario.tracks.reduce(
          (sum, track) => sum + parseAmountText(track.amountText),
          0,
        )
        const startingAmount = loanAmount(s) || existingTotal
        const allocated = allocatePreset(
          presetId,
          startingAmount,
          s.primeRate,
          s.trackDefaultRates,
        )
        scenario.tracks = allocated.map((entry) => ({
          id: makeTrackId(),
          type: entry.type,
          amountText: displayAmountText(entry.amount),
          yearsText: String(scenario.termYears),
          yearsOverridden: false,
          rateText: String(entry.rate),
          resetMonths: defaultResetMonthsFor(entry.type),
          graceMonths: 0,
          graceMode: DEFAULT_GRACE_MODE,
          method: 'spitzer',
          isAutoRate: true,
          loanShareMemory: null,
        }))
        scenario.activePreset = presetId
        recompute(s)
      })
    },

    loadSavedComparison: (snapshot, id, label) => {
      set((s) => {
        applyComparisonSnapshot(s, snapshot)
        s.comparisonBaseline = comparisonBaselineOf(s)
        s.loadedComparisonId = id ?? null
        s.loadedComparisonLabel = id ? (label ?? null) : null
        s.saveComparisonRequested = false
      })
    },

    markComparisonSaved: (id, label) => {
      set((s) => {
        s.comparisonBaseline = comparisonBaselineOf(s)
        if (id) s.loadedComparisonId = id
        if (label) s.loadedComparisonLabel = label
      })
    },

    requestSaveComparison: () => {
      set((s) => {
        s.saveComparisonRequested = true
      })
    },

    clearSaveComparisonRequest: () => {
      set((s) => {
        s.saveComparisonRequested = false
      })
    },

    discardComparisonChanges: () => {
      set((s) => {
        if (!s.comparisonBaseline) return
        let snapshot: ComparisonSnapshot
        try {
          snapshot = JSON.parse(s.comparisonBaseline) as ComparisonSnapshot
        } catch {
          return
        }
        const id = s.loadedComparisonId
        const label = s.loadedComparisonLabel
        applyComparisonSnapshot(s, snapshot)
        s.comparisonBaseline = comparisonBaselineOf(s)
        s.loadedComparisonId = id
        s.loadedComparisonLabel = label
        s.saveComparisonRequested = false
      })
    },

    reset: () => {
      set((s) => {
        s.scenarios = createInitialScenarios('', s.primeRate, s.trackDefaultRates)
        s.shared = defaultSharedInputs()
        s.loadedComparisonId = null
        s.loadedComparisonLabel = null
        s.saveComparisonRequested = false
        s.comparisonBaseline = comparisonBaselineOf(s)
        recompute(s)
      })
    },

    applyPrimeRate: (rate) => {
      set((s) => {
        if (rate === null) return
        const wasDirty = isComparisonDirty(s)
        s.primeRate = rate
        let changed = false
        s.scenarios.forEach((scenario) => {
          scenario.tracks.forEach((track) => {
            if (track.type !== 'prime') return
            if (!track.rateText.trim() || track.isAutoRate) {
              track.rateText = String(rate)
              track.isAutoRate = true
              changed = true
            }
          })
        })
        if (!changed) return
        recompute(s)
        if (!wasDirty) s.comparisonBaseline = comparisonBaselineOf(s)
      })
    },

    applyTrackDefaultRates: (rates) => {
      set((s) => {
        if (!rates) return
        const next: LiveDefaultRates = {}
        for (const type of DEFAULT_RATE_TRACK_TYPES) {
          const value = rates[type]
          if (isValidDefaultRate(value)) next[type] = value
        }
        if (Object.keys(next).length === 0) return
        s.trackDefaultRates = next
        const wasDirty = isComparisonDirty(s)
        let changed = false
        s.scenarios.forEach((scenario) => {
          scenario.tracks.forEach((track) => {
            if (track.type === 'prime') return
            if (track.rateText.trim() && !track.isAutoRate) return
            const text = String(defaultRateFor(track.type, s.primeRate, next))
            if (track.rateText === text) return
            track.rateText = text
            track.isAutoRate = true
            changed = true
          })
        })
        if (!changed) return
        recompute(s)
        if (!wasDirty) s.comparisonBaseline = comparisonBaselineOf(s)
      })
    },
  })),
)

// Populate the initial results so the very first render has numbers.
useComparisonStore.setState((s) => {
  recompute(s)
  s.comparisonBaseline = comparisonBaselineOf(s)
})

/**
 * Seeds the comparison store ONCE from the main calculator's current state:
 * shared buyer inputs (property/capital/income/purpose/fees) and scenario 1
 * from the calculator's track mix; scenario 2 starts blank (the alternative
 * column is the user's to define). Called on
 * navigation from the calculator; entering /compare directly keeps whatever
 * state the comparison already holds.
 */
export function seedFromCalculator(calculator: {
  propertyValueText: string
  capitalText: string
  incomeText: string
  purpose: PropertyPurpose
  realtorPercentText: string
  lawyerPercentText: string
  realtorAmountText: string
  lawyerAmountText: string
  appraiserFeeText: string
  renovationAmountText: string
  otherExpenses: Array<{ label: string; amountText: string; oneTimeAmountText: string }>
  ptiThresholdPercent: number
  termYears: number
  mortgageSumText: string
  activePreset: PresetId | null
  tracks: TrackState[]
  /** אישור עקרוני date for the seeded mix; omitted = no date entered. */
  approvalDateText?: string
}): void {
  useComparisonStore.setState((state) => {
    state.shared = {
      propertyValueText: calculator.propertyValueText,
      capitalText: calculator.capitalText,
      incomeText: calculator.incomeText,
      purpose: calculator.purpose,
      realtorPercentText: calculator.realtorPercentText,
      lawyerPercentText: calculator.lawyerPercentText,
      realtorAmountText: calculator.realtorAmountText,
      lawyerAmountText: calculator.lawyerAmountText,
      appraiserFeeText: calculator.appraiserFeeText,
      renovationAmountText: calculator.renovationAmountText,
      // This page keeps exactly ONE expense row (no add/remove), so the
      // calculator's rows collapse into a single pair by summing their monthly
      // and one-time amounts (the compare pair drops the calculator's name).
      otherExpenses: [
        {
          id: makeExpenseId(),
          monthlyText: sumAmountsText(calculator.otherExpenses.map((e) => e.amountText)),
          oneTimeText: sumAmountsText(calculator.otherExpenses.map((e) => e.oneTimeAmountText)),
        },
      ],
      ptiThresholdPercent: calculator.ptiThresholdPercent,
      // The calculator's sum travels as the ONE shared loan (parity): the mix
      // the user arrived with is scenario 1, and scenario 2 is an alternative
      // mix of the same loan, not an alternative loan.
      mortgageSumText: calculator.mortgageSumText,
      derivedLoanMemory: 0,
    }
    state.scenarios = [
      {
        id: makeScenarioId(),
        label: '',
        tracks: calculator.tracks.map((track) => ({ ...track, id: makeTrackId() })),
        termYears: calculator.termYears,
        activePreset: calculator.activePreset,
        approvalDateText: calculator.approvalDateText ?? '',
      },
      {
        id: makeScenarioId(),
        label: '',
        // Scenario 2 starts blank: scenario 1 already carries the mix the user
        // arrived with, so the alternative column is theirs to build.
        tracks: [
          blankTrack(
            calculator.termYears,
            'fixed',
            state.primeRate,
            state.trackDefaultRates,
          ),
        ],
        termYears: calculator.termYears,
        activePreset: null,
        approvalDateText: '',
      },
    ]
    recompute(state)
    state.comparisonBaseline = comparisonBaselineOf(state)
  })
}

/** Percent input: digits and a single decimal separator, max 2 decimals. */
function sanitizePercentInput(raw: string): string {
  const cleaned = raw
    .replace(/[^0-9.,]/g, '')
    .replace(',', '.')
    .replace(/(\.\d\d)\d+/, '$1')
  const firstDot = cleaned.indexOf('.')
  if (firstDot === -1) return cleaned
  return cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '')
}
