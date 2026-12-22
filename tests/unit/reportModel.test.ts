import { beforeEach, describe, expect, it } from 'vitest'
import {
  buildComparisonReport,
  buildSingleMixReport,
  reportFilename,
  reportRateValidity,
  type ComparisonReportSource,
  type SingleMixReportSource,
} from '@/features/reports/reportModel'
import { compareCashFlows } from '@/features/compare/cashflow'
import {
  serializeSavableTracks,
  serializeScenario,
  useCalculatorStore,
  type SavedMixScenario,
  type SavedTrackInput,
} from '@/stores/calculatorStore'
import { serializeComparisonSnapshot, useComparisonStore, type ComparisonSnapshot } from '@/stores/comparisonStore'

/**
 * Report reconciliation tests.
 *
 * The hand-checked case is a single 100,000 loan at 5% nominal over 10 years
 * (Spitzer, no grace): the monthly rate is 0.05/12 and the annuity payment is
 * 1060.655..., total paid 127,278.62, total interest 27,278.62. Everything the
 * report prints must agree with that and with the stores the UI reads.
 */

const NOW = new Date(2026, 0, 22, 12, 0, 0)

const fixedTrack: SavedTrackInput = {
  type: 'fixed',
  amountText: '100,000',
  yearsText: '10',
  yearsOverridden: false,
  rateText: '5',
  resetMonths: 0,
  graceMonths: 0,
  graceMode: 'interestOnly',
  marginText: '',
  method: 'spitzer',
}

const baseScenario: SavedMixScenario = {
  startingAmountText: '100,000',
  propertyValueText: '500,000',
  capitalText: '400,000',
  incomeText: '20,000',
  purpose: 'first',
  realtorPercentText: '',
  lawyerPercentText: '',
  appraiserFeeText: '',
  renovationAmountText: '',
  otherExpenses: [{ label: 'Car', amountText: '1,200', oneTimeAmountText: '5,000' }],
  ptiThresholdPercent: 33,
  approvalDateText: '2026-01-01',
}

function singleSource(overrides: Partial<SingleMixReportSource> = {}): SingleMixReportSource {
  return {
    kind: 'single',
    label: 'First home',
    tracks: [fixedTrack],
    scenario: baseScenario,
    ...overrides,
  }
}

function comparisonSnapshot(scenarioCount: number): ComparisonSnapshot {
  const shared: ComparisonSnapshot['shared'] = {
    propertyValueText: '2,000,000',
    capitalText: '600,000',
    incomeText: '30,000',
    purpose: 'first',
    mortgageSumText: '1,400,000',
    realtorPercentText: '',
    lawyerPercentText: '',
    appraiserFeeText: '',
    renovationAmountText: '',
    otherExpenses: [{ monthlyText: '1,500', oneTimeText: '20,000' }],
    ptiThresholdPercent: 33,
  }
  const mixes = [
    {
      label: 'Fixed only',
      termYears: 25,
      activePreset: null,
      approvalDateText: '2026-01-01',
      tracks: [
        {
          type: 'fixed' as const,
          amountText: '1,400,000',
          yearsText: '25',
          yearsOverridden: false,
          rateText: '4.5',
          resetMonths: 0,
          graceMonths: 0,
          graceMode: 'interestOnly' as const,
          marginText: '',
          method: 'spitzer' as const,
        },
      ],
    },
    {
      label: 'Prime + fixed',
      termYears: 25,
      activePreset: null,
      approvalDateText: '2026-01-01',
      tracks: [
        {
          type: 'prime' as const,
          amountText: '700,000',
          yearsText: '25',
          yearsOverridden: false,
          rateText: '5.75',
          resetMonths: 0,
          graceMonths: 0,
          graceMode: 'interestOnly' as const,
          marginText: '',
          method: 'spitzer' as const,
        },
        {
          type: 'fixed' as const,
          amountText: '700,000',
          yearsText: '20',
          yearsOverridden: true,
          rateText: '4.25',
          resetMonths: 0,
          graceMonths: 0,
          graceMode: 'interestOnly' as const,
          marginText: '',
          method: 'spitzer' as const,
        },
      ],
    },
    {
      label: 'Indexed mix',
      termYears: 20,
      activePreset: null,
      approvalDateText: '',
      tracks: [
        {
          type: 'fixedIndexed' as const,
          amountText: '1,400,000',
          yearsText: '20',
          yearsOverridden: false,
          rateText: '3',
          resetMonths: 0,
          graceMonths: 0,
          graceMode: 'interestOnly' as const,
          marginText: '',
          method: 'equalPrincipal' as const,
        },
      ],
    },
  ]
  return { version: 1, shared, scenarios: mixes.slice(0, scenarioCount) }
}

beforeEach(() => {
  useCalculatorStore.getState().reset()
  useComparisonStore.getState().reset()
})

describe('single-mix report', () => {
  it('matches the hand-checked annuity figures and schedule sums', () => {
    const report = buildSingleMixReport(singleSource(), { now: NOW })
    const result = report.scenario.result

    expect(result.totals.firstPayment).toBeCloseTo(1060.6552, 3)
    expect(result.totals.totalPaid).toBeCloseTo(127278.6183, 2)
    expect(result.totals.totalInterest).toBeCloseTo(27278.6183, 2)
    expect(result.overpayPercent).toBeCloseTo(27.2786, 3)
    expect(result.weightedAvgInterestRate).toBe(5)

    // Track rows reconcile with the mix totals.
    expect(report.scenario.tracks).toHaveLength(1)
    const track = report.scenario.tracks[0]
    expect(track.firstPayment).toBeCloseTo(result.totals.firstPayment, 6)
    expect(track.totalPaid).toBeCloseTo(result.totals.totalPaid, 6)
    expect(track.totalInterest).toBeCloseTo(result.totals.totalInterest, 6)

    // Yearly schedule sums to the same totals and closes the loan.
    const schedule = report.scenario.schedule
    expect(schedule).toHaveLength(10)
    expect(schedule[0].year).toBe(1)
    expect(schedule[9].year).toBe(10)
    expect(schedule.reduce((sum, row) => sum + row.paid, 0)).toBeCloseTo(result.totals.totalPaid, 4)
    expect(schedule.reduce((sum, row) => sum + row.interest, 0)).toBeCloseTo(
      result.totals.totalInterest,
      4,
    )
    expect(schedule[9].closing).toBeCloseTo(0, 4)

    // Monthly schedule has 120 rows, matches the yearly rows and closes at 0.
    const monthly = report.scenario.monthlySchedule
    expect(monthly).toHaveLength(120)
    expect(monthly.reduce((sum, row) => sum + row.paid, 0)).toBeCloseTo(result.totals.totalPaid, 4)
    expect(monthly.reduce((sum, row) => sum + row.interest, 0)).toBeCloseTo(
      result.totals.totalInterest,
      4,
    )
    expect(monthly[119].closing).toBeCloseTo(0, 4)
    const firstYearPaid = monthly.slice(0, 12).reduce((sum, row) => sum + row.paid, 0)
    expect(firstYearPaid).toBeCloseTo(schedule[0].paid, 4)
    expect(monthly[0].paid).toBeCloseTo(result.totals.firstPayment, 6)
  })

  it('reconciles with the calculator store after loading the same saved mix', () => {
    useCalculatorStore
      .getState()
      .loadSavedMix([fixedTrack], 10, baseScenario, 'mix-1', 'First home')
    const state = useCalculatorStore.getState()
    const report = buildSingleMixReport(
      {
        kind: 'single',
        label: 'First home',
        tracks: serializeSavableTracks(state.tracks),
        scenario: serializeScenario(state),
      },
      { now: NOW },
    )

    expect(report.scenario.result.totals.firstPayment).toBeCloseTo(
      state.snapshot.totals.firstPayment,
      6,
    )
    expect(report.scenario.result.totals.totalPaid).toBeCloseTo(state.snapshot.totals.totalPaid, 6)
    expect(report.scenario.result.totals.totalInterest).toBeCloseTo(
      state.snapshot.totals.totalInterest,
      6,
    )
    expect(report.scenario.result.totals.totalIndexation).toBeCloseTo(
      state.snapshot.totals.totalIndexation,
      6,
    )
    expect(report.scenario.result.loanAmount).toBeCloseTo(
      state.snapshot.trackPaybacks.reduce((sum, entry) => sum + entry.amount, 0),
      6,
    )
    expect(report.scenario.schedule.map((row) => row.year)).toEqual(
      state.snapshot.scheduleRows.map((row) => row.year),
    )
    report.scenario.schedule.forEach((row, index) => {
      expect(row.paid).toBeCloseTo(state.snapshot.scheduleRows[index].paid, 6)
      expect(row.interest).toBeCloseTo(state.snapshot.scheduleRows[index].interest, 6)
      expect(row.closing).toBeCloseTo(state.snapshot.scheduleRows[index].closing, 6)
    })
  })

  it('derives advisor metrics from the same result and monthly rows', () => {
    const report = buildSingleMixReport(singleSource(), { now: NOW })
    const result = report.scenario.result
    const metrics = report.scenario.advisorMetrics
    expect(metrics.weightedAvgInterestRate).toBe(result.weightedAvgInterestRate)
    expect(metrics.overpayPercent).toBe(result.overpayPercent)
    expect(metrics.avgPaybackRatio).toBe(result.avgPaybackRatio)
    expect(metrics.variableSharePercent).toBe(result.variableSharePercent)
    expect(metrics.paymentPer100k).toBeCloseTo(result.totals.firstPayment, 6)
    expect(metrics.peakPaymentYear).toBe(1)
    expect(metrics.peakMonthlyPayment).toBeCloseTo(result.totals.firstPayment, 6)
    expect(metrics.recommendedIncome).toBe(result.recommendedIncome)
    expect(metrics.balanceAfter5Years).toBeCloseTo(
      report.scenario.schedule.find((row) => row.year === 5)!.closing,
      6,
    )
    expect(metrics.totalInterest).toBe(result.totals.totalInterest)
  })

  it('reports explicit issue and expiry dates with the 24-day rule', () => {
    const expiring = reportRateValidity('2026-01-01', NOW)
    expect(expiring).toEqual({
      issueDate: '2026-01-01',
      expiryDate: '2026-01-25',
      status: 'expiring',
      daysRemaining: 3,
    })
    const expired = reportRateValidity('2026-01-01', new Date(2026, 0, 26, 12))
    expect(expired?.status).toBe('expired')
    expect(expired?.expiryDate).toBe('2026-01-25')
    expect(reportRateValidity('2026-02-30', NOW)).toBeNull()
    expect(reportRateValidity('', NOW)).toBeNull()

    const report = buildSingleMixReport(singleSource(), { now: NOW })
    expect(report.scenario.rateValidity?.issueDate).toBe('2026-01-01')
    expect(report.scenario.rateValidity?.expiryDate).toBe('2026-01-25')
  })

  it('resolves module defaults and produces a safe filename', () => {
    const report = buildSingleMixReport(singleSource({ label: 'First Home!' }), { now: NOW })
    expect(report.options).toEqual({
      includeYearlySchedule: true,
      includeMonthlySchedule: false,
      includeAdvisorMetrics: false,
    })
    expect(reportFilename(report)).toBe('makeyev-report-mix-first-home-2026-01-22.html')

    const hebrew = buildSingleMixReport(singleSource({ label: 'תמהיל ראשון' }), { now: NOW })
    expect(reportFilename(hebrew)).toBe('makeyev-report-mix-2026-01-22.html')
  })

  it('keeps empty/invalid inputs safe rather than producing NaN figures', () => {
    const empty = buildSingleMixReport(
      {
        kind: 'single',
        label: '',
        tracks: [],
        scenario: { ...baseScenario, propertyValueText: '', capitalText: '', incomeText: '' },
      },
      { now: NOW },
    )
    expect(empty.scenario.result.isEmpty).toBe(true)
    expect(empty.scenario.result.totals.totalPaid).toBe(0)
    expect(Number.isFinite(empty.scenario.advisorMetrics.paymentPer100k)).toBe(true)
    expect(empty.scenario.advisorMetrics.peakPaymentYear).toBe(0)

    const overCap = buildSingleMixReport(
      singleSource({
        tracks: [
          { ...fixedTrack, type: 'prime', amountText: '1,000', rateText: '5.75' },
          { ...fixedTrack, type: 'fixed', amountText: '400', rateText: '4.5' },
        ],
      }),
      { now: NOW },
    )
    expect(overCap.scenario.result.error).toBe('variableCap')
  })
})

describe('comparison report', () => {
  it('reconciles every scenario with the comparison store results', () => {
    const snapshot = comparisonSnapshot(2)
    useComparisonStore.getState().loadSavedComparison(snapshot, 'cmp-1', 'Two offers')
    const state = useComparisonStore.getState()
    const source: ComparisonReportSource = {
      kind: 'comparison',
      label: 'Two offers',
      snapshot: serializeComparisonSnapshot({ shared: state.shared, scenarios: state.scenarios }),
    }
    const report = buildComparisonReport(source, { now: NOW, includeAdvisorMetrics: true })

    expect(report.mode).toBe('duel')
    expect(report.scenarios).toHaveLength(2)
    state.results.forEach((result, index) => {
      const scenario = report.scenarios[index]
      expect(scenario.result.isEmpty).toBe(result.isEmpty)
      expect(scenario.result.error).toBe(result.error)
      expect(scenario.result.totals.firstPayment).toBeCloseTo(result.totals.firstPayment, 6)
      expect(scenario.result.totals.totalPaid).toBeCloseTo(result.totals.totalPaid, 6)
      expect(scenario.result.totals.totalInterest).toBeCloseTo(result.totals.totalInterest, 6)
      expect(scenario.result.totals.totalIndexation).toBeCloseTo(
        result.totals.totalIndexation,
        6,
      )
      expect(scenario.result.overpayPercent).toBeCloseTo(result.overpayPercent, 6)
      expect(scenario.result.weightedAvgInterestRate).toBeCloseTo(
        result.weightedAvgInterestRate,
        6,
      )
      expect(scenario.result.loanAmount).toBeCloseTo(result.loanAmount, 6)
      expect(scenario.schedule).toEqual(result.schedule)
      expect(scenario.tracks.reduce((sum, track) => sum + track.amount, 0)).toBeCloseTo(
        result.loanAmount,
        6,
      )
      // The store pages show their own fresh result, and the report's own
      // per-track totals sum to the same scenario totals.
      expect(
        scenario.tracks.reduce((sum, track) => sum + track.totalInterest, 0),
      ).toBeCloseTo(result.totals.totalInterest, 4)
    })

    // Cash-flow figures match the shared helper the compare page uses.
    const priced = state.results.filter(
      (result) => !result.isEmpty && !result.error && result.monthlySchedule.length > 0,
    )
    const feesOf = (result: (typeof state.results)[number]) =>
      (result.closingCosts?.total ?? 0) + (result.transactionCosts?.total ?? 0)
    const expected = compareCashFlows(
      { label: 'Fixed only', months: priced[0].monthlySchedule, fees: feesOf(priced[0]) },
      { label: 'Prime + fixed', months: priced[1].monthlySchedule, fees: feesOf(priced[1]) },
    )
    expect(report.cashFlow).toHaveLength(1)
    expect(report.cashFlow[0].netCashFlowDelta).toBeCloseTo(expected!.netCashFlowDelta, 6)
    expect(report.cashFlow[0].balanceDelta).toBeCloseTo(expected!.balanceDelta, 6)
    expect(report.cashFlow[0].breakEvenMonth).toBe(expected!.breakEvenMonth)
    expect(report.cashFlow[0].horizonMonths).toBe(expected!.horizonMonths)
  })

  it('switches to the multi-mix report for three scenarios and keeps per-scenario validity', () => {
    const snapshot = comparisonSnapshot(3)
    const report = buildComparisonReport(
      { kind: 'comparison', label: 'Three offers', snapshot },
      { now: NOW },
    )
    expect(report.mode).toBe('multi')
    expect(report.scenarios).toHaveLength(3)
    expect(report.scenarios[0].rateValidity).toMatchObject({
      issueDate: '2026-01-01',
      expiryDate: '2026-01-25',
      status: 'expiring',
    })
    expect(report.scenarios[2].rateValidity).toBeNull()
    expect(report.cashFlow).toHaveLength(2)
    expect(reportFilename(report)).toBe('makeyev-report-compare-multi-three-offers-2026-01-22.html')

    const duel = buildComparisonReport(
      { kind: 'comparison', label: 'Two offers', snapshot: comparisonSnapshot(2) },
      { now: NOW },
    )
    expect(duel.mode).toBe('duel')
    expect(reportFilename(duel)).toBe('makeyev-report-compare-1on1-two-offers-2026-01-22.html')
  })

  it('includes an indexed equal-principal scenario without breaking schedule or metrics', () => {
    const snapshot = comparisonSnapshot(3)
    const report = buildComparisonReport(
      { kind: 'comparison', label: 'Three offers', snapshot },
      { now: NOW, includeAdvisorMetrics: true },
    )
    const indexed = report.scenarios[2]
    expect(indexed.result.totals.totalIndexation).toBeGreaterThan(0)
    expect(indexed.tracks[0].method).toBe('equalPrincipal')
    expect(indexed.advisorMetrics.peakPaymentYear).toBeGreaterThanOrEqual(1)
    expect(indexed.advisorMetrics.peakPaymentYear).toBeLessThanOrEqual(20)
    expect(indexed.advisorMetrics.peakMonthlyPayment).toBeCloseTo(
      Math.max(...indexed.monthlySchedule.map((row) => row.paid)),
      6,
    )
    expect(indexed.schedule[indexed.schedule.length - 1].closing).toBeCloseTo(0, 4)
    expect(
      indexed.schedule.reduce((sum, row) => sum + row.paid, 0),
    ).toBeCloseTo(indexed.result.totals.totalPaid, 4)
  })
})
