import { beforeEach, describe, expect, it } from 'vitest'
import {
  computeScenario,
  sharedFeeProfileFromTexts,
  sharedInputSuggestions,
  type SharedBuyerInputs,
} from '@/features/compare/computeScenario'
import {
  DEFAULT_TERM_YEARS,
  MAX_OTHER_EXPENSES,
  computeTrackResult,
  defaultResetMonthsFor,
  type PropertyPurpose,
} from '@/lib/amortization'
import { parseAmountText } from '@/lib/format'
import { isComparisonDirty, useComparisonStore, seedFromCalculator } from '@/stores/comparisonStore'
import type { TrackState } from '@/stores/calculatorStore'

/**
 * Comparison layer tests. The math is NOT re-derived here: every figure is
 * checked against the pure amortization.ts functions (the same source the
 * main calculator uses) plus hand-checked golden annuity values.
 */

function track(overrides: Partial<TrackState> = {}): TrackState {
  const type = overrides.type ?? 'fixed'
  return {
    id: 't1',
    type,
    amountText: '1,000,000',
    yearsText: '15',
    rateText: '4.5',
    resetMonths: defaultResetMonthsFor(type),
    graceMonths: 0,
    graceMode: 'interestOnly',
    method: 'spitzer',
    isAutoRate: true,
    loanShareMemory: null,
    ...overrides,
  }
}

const baseInputs: SharedBuyerInputs = {
  propertyValueText: '1,200,000',
  capitalText: '200,000',
  incomeText: '',
  purpose: 'first',
  realtorPercent: 2,
  lawyerPercent: 0.5,
  appraiserFee: 0,
  renovations: 0,
  otherMonthly: 0,
  oneTimeExpenses: 0,
  ptiThresholdPercent: 33,
}

describe('computeScenario - golden values', () => {
  it('computes a single 15y fixed track (annuity: 1,000,000 @ 4.5%)', () => {
    // A = P·r/(1-(1+r)^-n); r=0.045/12, n=180 → 7,649.96/month.
    const result = computeScenario([track()], baseInputs)
    expect(result.isEmpty).toBe(false)
    expect(result.error).toBeNull()
    expect(Math.round(result.totals.firstPayment)).toBe(7_650)
    // The schedule recomputes the payment monthly on the remaining balance,
    // so the total lands a hair under 180 × A (1,376,992.6 → 1,376,988).
    expect(Math.round(result.totals.totalPaid)).toBe(1_376_988)
    expect(Math.round(result.totals.totalInterest)).toBe(376_988)
    expect(result.loanAmount).toBe(1_000_000)
    // Interest / loan ≈ 37.70% overpay.
    expect(result.overpayPercent).toBeCloseTo(37.6993, 2)
    // Single 4.5% track: weighted == plain average == 4.5.
    expect(result.weightedAvgInterestRate).toBeCloseTo(4.5, 6)
    expect(result.avgInterestRate).toBeCloseTo(4.5, 6)
    expect(result.maxTermYears).toBe(15)
    expect(result.summaryTypes).toEqual(['fixed'])
    expect(result.variableSharePercent).toBe(0)
  })

  it('matches the main calculator path for a two-track mix', () => {
    // 400k prime @ 5.75% + 600k fixed @ 4.5%, both 15y. Compared against the
    // raw pure functions directly (a lone prime track would trip the 2/3
    // variable cap in computeScenario's error gate).
    const primeTrack = track({ type: 'prime', amountText: '400,000', rateText: '5.75' })
    const fixedTrack = track({ amountText: '600,000' })
    const result = computeScenario([primeTrack, fixedTrack], baseInputs)
    expect(result.loanAmount).toBe(1_000_000)
    // Weighted average rate: (400·5.75 + 600·4.5)/1000 = 5.0.
    expect(result.weightedAvgInterestRate).toBeCloseTo(5.0, 6)
    // Variable share = 40%.
    expect(result.variableSharePercent).toBeCloseTo(40, 6)
    // The totals must equal the sum of the individually computed tracks.
    const primeResult = computeTrackResult({
      principal: 400_000,
      years: 15,
      annualRatePercent: 5.75,
      type: 'prime',
      method: 'spitzer',
    })!
    const fixedResult = computeTrackResult({
      principal: 600_000,
      years: 15,
      annualRatePercent: 4.5,
      type: 'fixed',
      method: 'spitzer',
    })!
    expect(result.totals.firstPayment).toBeCloseTo(
      primeResult.firstPayment + fixedResult.firstPayment,
      4,
    )
    expect(result.totals.totalPaid).toBeCloseTo(primeResult.totalPaid + fixedResult.totalPaid, 2)
    expect(result.totals.totalInterest).toBeCloseTo(
      primeResult.totalInterest + fixedResult.totalInterest,
      2,
    )
  })

  it('prices the average payment and the recommended net income for a two-track mix', () => {
    const primeTrack = track({ type: 'prime', amountText: '400,000', rateText: '5.75' })
    const fixedTrack = track({ amountText: '600,000' })
    const result = computeScenario([primeTrack, fixedTrack], baseInputs)
    // Total paid 1,424,088.01 over 180 months → average 7,911.60/month
    // (golden hand-checked: sum of the two tracks' totalPaid / 180).
    expect(result.avgMonthlyPayment).toBeCloseTo(7_911.6001, 3)
    // Recommended net income at the 33% ceiling: ceil(7911.60/0.33/500)·500.
    expect(result.recommendedIncome).toBe(24_000)
  })

  it('bases the recommended income on the average payment, not the first payment', () => {
    // A mixed-term mix separates the two: 500k fixed 30y + 500k variable 5y has
    // a first payment of 11,854.94 but an average of 4,087.01 (golden). The two
    // tracks must carry different types (one per type in a mix), so the second
    // is a non-indexed variable track at the same rate - identical amortization.
    const result = computeScenario(
      [
        track({ amountText: '500,000', yearsText: '30' }),
        track({ type: 'variable', amountText: '500,000', yearsText: '5', rateText: '4.5' }),
      ],
      baseInputs,
    )
    expect(result.totals.firstPayment).toBeCloseTo(11_854.9362, 3)
    expect(result.avgMonthlyPayment).toBeCloseTo(4_087.0115, 3)
    // The advice follows the average: ceil(4087.01/0.33/500)·500 = 12,500 -
    // a first-payment basis would have said 18,000.
    expect(result.recommendedIncome).toBe(12_500)
  })

})

describe('computeScenario - chart series', () => {
  it('builds monthly-payment, cumulative, and balance series from the schedule', () => {
    const result = computeScenario([track()], baseInputs)
    const single = computeTrackResult({
      principal: 1_000_000,
      years: 15,
      annualRatePercent: 4.5,
      type: 'fixed',
      method: 'spitzer',
    })!
    // One point per year of the term, years 1..15.
    expect(result.paymentTrend.map((point) => point.year)).toEqual(
      Array.from({ length: 15 }, (_, index) => index + 1),
    )
    expect(result.cumulativePayments).toHaveLength(15)
    expect(result.balanceTrend).toHaveLength(15)
    // Monthly payment per year = that year's annual paid / 12. For a spitzer
    // (level-payment) track the yearly average equals the first payment.
    expect(result.paymentTrend[0].payment).toBeCloseTo(single.yearlyRows[0].paid / 12, 6)
    expect(result.paymentTrend[0].payment).toBeCloseTo(result.totals.firstPayment, 2)
    // Cumulative payments reach the scenario's total paid at the final year.
    expect(result.cumulativePayments[14].cumulativePayment).toBeCloseTo(result.totals.totalPaid, 4)
    // Remaining balance mirrors the schedule's closing balance and pays off.
    expect(result.balanceTrend[0].balance).toBeCloseTo(single.yearlyRows[0].closing, 4)
    expect(result.balanceTrend[14].balance).toBeCloseTo(0, 4)
    // The debt only ever falls.
    for (let i = 1; i < result.balanceTrend.length; i += 1) {
      expect(result.balanceTrend[i].balance).toBeLessThan(result.balanceTrend[i - 1].balance)
    }
  })

  it('carries the per-track schedules the prepayment chart projects', () => {
    const result = computeScenario([track()], baseInputs)
    expect(result.prepaymentTracks).toHaveLength(1)
    expect(result.prepaymentTracks[0]).toMatchObject({
      id: 'fixed-0',
      type: 'fixed',
      annualRatePercent: 4.5,
      isIndexed: false,
      method: 'spitzer',
    })
    const monthly = result.prepaymentTracks[0].monthlyRows
    expect(monthly).toHaveLength(180)
    // Month 12 closes exactly where the yearly table's first row does.
    expect(monthly[11].closing).toBeCloseTo(result.schedule[0].closing, 6)
  })

  it('carries a 2+2 cadence into the forecast and fee projection', () => {
    const result = computeScenario(
      [
        track({ amountText: '500,000' }),
        track({ type: 'variable', amountText: '500,000', resetMonths: 24 }),
      ],
      baseInputs,
    )
    expect(result.error).toBeNull()
    // 15 years, reset every 24 months: months 25, 49, ... 169 -> odd years.
    expect(result.forecast.resetYears).toEqual([3, 5, 7, 9, 11, 13, 15])
    expect(result.prepaymentTracks[1].resetMonths).toBe(24)
  })

  it('builds the rate scenarios the calculator would draw for the same mix', () => {
    // A half-fixed, half-five-year mix: the variable half carries the reset.
    const result = computeScenario(
      [
        track({ amountText: '500,000' }),
        track({ type: 'variable5y', amountText: '500,000' }),
      ],
      baseInputs,
    )
    expect(result.error).toBeNull()
    expect(result.forecast.hasResetTracks).toBe(true)
    // A 15-year five-year track resets at months 61 and 121: years 6 and 11.
    expect(result.forecast.resetYears).toEqual([6, 11])
    expect(result.forecast.scenarios.map((scenario) => scenario.id)).toEqual([
      'base',
      'up',
      'down',
    ])
    const [base, up, down] = result.forecast.scenarios
    // The base path starts at the mix's own first payment and runs the term.
    expect(base.points[0].payment).toBeCloseTo(result.totals.firstPayment, 6)
    expect(base.points).toHaveLength(result.schedule.length)
    // Before the first reset all three paths are the same payment.
    expect(up.points[0].payment).toBeCloseTo(base.points[0].payment, 6)
    expect(down.points[0].payment).toBeCloseTo(base.points[0].payment, 6)
    // From the reset year on, +1pp pays more and -1pp pays less.
    expect(up.points[5].payment).toBeGreaterThan(base.points[5].payment)
    expect(down.points[5].payment).toBeLessThan(base.points[5].payment)
    // The paths do not swap back as the balance shrinks.
    expect(up.points[10].payment).toBeGreaterThan(up.points[5].payment)
  })

  it('a scenario with nothing priced carries no rate scenarios', () => {
    expect(computeScenario([], baseInputs).forecast).toEqual({
      scenarios: [],
      resetYears: [],
      hasIndexation: false,
      hasResetTracks: false,
    })
    // A fixed-only mix has no contractual reset, so the section stays out.
    expect(computeScenario([track()], baseInputs).forecast.hasResetTracks).toBe(false)
  })

  it('builds the yearly schedule rows the table and charts read', () => {
    const result = computeScenario([track()], baseInputs)
    expect(result.schedule).toHaveLength(15)
    // Each row reconciles: principal + interest = the year's paid.
    for (const row of result.schedule) {
      expect(row.principal + row.interest).toBeCloseTo(row.paid, 6)
    }
    // The first year's principal reduces the opening balance by exactly that
    // principal (opening = the loan), and the loan is clear by the last year.
    expect(result.schedule[0].closing).toBeCloseTo(result.loanAmount - result.schedule[0].principal, 4)
    expect(result.schedule[14].closing).toBeCloseTo(0, 4)
  })

  it('lists one slice per distinct type and ranks them largest first', () => {
    // One track per type in a mix, so each type is its own slice.
    const variable = track({ id: 'a', type: 'variable', amountText: '200,000', rateText: '4.3' })
    const prime = track({ id: 'b', type: 'prime', amountText: '300,000', rateText: '5.75' })
    const fixed = track({ id: 'c', amountText: '500,000' })
    const result = computeScenario([variable, prime, fixed], baseInputs)
    expect(result.mixShares).toEqual([
      { type: 'fixed', amount: 500_000, percent: 50 },
      { type: 'prime', amount: 300_000, percent: 30 },
      { type: 'variable', amount: 200_000, percent: 20 },
    ])
    expect(result.mixShares.reduce((sum, share) => sum + share.percent, 0)).toBeCloseTo(100, 6)
  })

  it('shows equal-principal payments falling where spitzer stays level', () => {
    const spitzer = computeScenario([track({ method: 'spitzer' })], baseInputs)
    const equal = computeScenario([track({ method: 'equalPrincipal' })], baseInputs)
    // Spitzer holds the monthly payment flat over the term (level annuity).
    expect(spitzer.paymentTrend[0].payment).toBeCloseTo(spitzer.paymentTrend[14].payment, 2)
    // Equal principal repays a fixed principal slice, so the interest part
    // shrinks and the last year's average payment falls below the first.
    expect(equal.paymentTrend[14].payment).toBeLessThan(equal.paymentTrend[0].payment)
    // Same principal: equal principal opens higher (bigger first payment) but
    // amortizes faster, so its total interest is lower.
    expect(equal.totals.firstPayment).toBeGreaterThan(spitzer.totals.firstPayment)
    expect(equal.totals.totalInterest).toBeLessThan(spitzer.totals.totalInterest)
  })
})

describe('computeScenario - errors and caps', () => {
  it('flags an invalid term (0 years) with no numbers', () => {
    const result = computeScenario([track({ yearsText: '0' })], baseInputs)
    expect(result.error).toBe('positive')
    expect(result.totals.firstPayment).toBe(0)
  })

  it('flags a non-positive amount', () => {
    const result = computeScenario([track({ amountText: '-5' })], baseInputs)
    // '-5' parses to a negative principal → computeTrackResult null → error.
    expect(result.error).toBe('positive')
  })

  it('flags the variable cap above 2/3', () => {
    const result = computeScenario(
      [
        track({ type: 'prime', amountText: '700,000', rateText: '5.75' }),
        track({ amountText: '300,000' }),
      ],
      baseInputs,
    )
    expect(result.error).toBe('variableCap')
  })

  it('prices two tracks of the same type as two separate slices', () => {
    // Two prime tracks (real offers carry these) are priced, not rejected.
    const result = computeScenario(
      [
        track({ id: 'a', type: 'prime', amountText: '300,000', rateText: '5.75' }),
        track({ id: 'b', type: 'prime', amountText: '200,000', rateText: '5.75' }),
        track({ id: 'c', amountText: '500,000' }),
      ],
      baseInputs,
    )
    expect(result.error).toBeNull()
    expect(result.totals.firstPayment).toBeGreaterThan(0)
    expect(result.loanAmount).toBe(1_000_000)
    expect(result.mixShares).toHaveLength(3)
    expect(result.mixShares.filter((share) => share.type === 'prime')).toHaveLength(2)
  })

  it('reports LTV violation above the purpose limit', () => {
    // Loan 1,000,000 on a 1,200,000 property = 83.3% > 75%.
    const result = computeScenario([track()], baseInputs)
    expect(result.ltv).not.toBeNull()
    expect(result.ltv!.limit).toBe(75)
    expect(result.ltv!.percent).toBeCloseTo(83.333, 1)
    expect(result.ltv!.maxLoan).toBe(900_000)
  })

  it('reports DTI above the 50% rule', () => {
    const result = computeScenario([track()], { ...baseInputs, incomeText: '10,000' })
    // 7,650 / 10,000 > 50% → minimum income ceil(7650·2/500)·500 = 15,500.
    expect(result.dti).not.toBeNull()
    expect(result.dti!.minIncome).toBe(15_500)
  })

  it('reports PTI above the adjustable 33% ceiling', () => {
    const result = computeScenario([track()], { ...baseInputs, incomeText: '20,000' })
    // First payment 7,650 + other 0 = 7,650; 33% of 20,000 = 6,600 → over.
    // minIncome = ceil(7650 / 0.33 / 500) · 500 = 23,500.
    expect(result.pti).not.toBeNull()
    expect(result.pti!.minIncome).toBe(23_500)
  })

  it('shows an empty scenario with regulatory context but zero numbers', () => {
    const result = computeScenario([track({ amountText: '' })], baseInputs)
    expect(result.isEmpty).toBe(true)
    expect(result.totals.firstPayment).toBe(0)
    // With property 1.2M and capital 200k the financing ratio is fine: no LTV.
    expect(result.ltv).toBeNull()
    expect(result.suggestedCapital).not.toBeNull()
    expect(result.upfrontTotal).not.toBeNull()
  })
})

describe('computeScenario - shared inputs', () => {
  it('renovations eat into the capital before deriving the loan', () => {
    // Property 1.2M, capital 200k, renovations 50k → capital-for-loan 150k.
    // Loan 1,050,000 + capital 150,000 = 1,200,000 effective value → 87.5%.
    const result = computeScenario([track({ amountText: '1,050,000' })], {
      ...baseInputs,
      renovations: 50_000,
    })
    expect(result.ltv!.percent).toBeCloseTo(87.5, 4)
  })

  it('prices the fee profile from typed and cleared fields', () => {
    const profile = sharedFeeProfileFromTexts({
      realtorPercentText: '',
      lawyerPercentText: '',
      appraiserFeeText: '',
    })
    // Cleared fields fall back to the market norms.
    expect(profile.realtorPercent).toBe(2)
    expect(profile.lawyerPercent).toBe(0.5)
    expect(profile.appraiserFee).toBe(0)

    const typed = sharedFeeProfileFromTexts({
      realtorPercentText: '1.5',
      lawyerPercentText: '0.3',
      appraiserFeeText: '2,500',
    })
    expect(typed.realtorPercent).toBe(1.5)
    expect(typed.lawyerPercent).toBe(0.3)
    expect(typed.appraiserFee).toBe(2_500)
  })

  it('upfront total = suggested capital + purchase tax + fees', () => {
    // Property 1.2M first home: purchase tax = 0 (under the exemption).
    // Suggested capital = 25% of 1.2M = 300,000.
    // Realtor 2% = 24,000 → 28,320 VAT; lawyer 0.5% of 1.2M = 6,000 = floor
    // → 7,080 VAT. Upfront = 300,000 + 28,320 + 7,080.
    const result = computeScenario([track()], baseInputs)
    expect(result.upfrontTotal).toBe(300_000 + 28_320 + 7_080)
  })
})

describe('comparisonStore', () => {
  beforeEach(() => {
    useComparisonStore.setState({ primeRate: null, trackDefaultRates: {} })
    useComparisonStore.getState().reset()
  })

  it('opens with the calculator default mix in scenario 1 and a blank scenario 2', () => {
    const state = useComparisonStore.getState()
    expect(state.scenarios).toHaveLength(2)
    expect(state.results).toHaveLength(2)
    // Scenario 1 (תמהיל 1): the same ₪1,000,000 תמהיל מומלץ (basket4) the
    // calculator opens with, via the same createInitialTracks. Golden values
    // hand-checked: 400k prime @ 4.75 (fallback anchor before live data) +
    // 340k fixed @ 4.78 + 260k indexed @ 3.26 (BOI 2026-11 defaults), 15y
    // annuity → first payment ₪7,589.43.
    const mix = state.scenarios[0]
    expect(mix.termYears).toBe(DEFAULT_TERM_YEARS)
    // The shared sum opens like the calculator's: ₪1,000,000, the mix total -
    // one loan every scenario is priced at.
    expect(state.shared.mortgageSumText).toBe('1,000,000')
    expect(mix.activePreset).toBe('basket4')
    expect(mix.tracks.map((t) => t.type)).toEqual(['prime', 'fixed', 'variableIndexed5y'])
    expect(mix.tracks.map((t) => t.amountText)).toEqual(['400,000', '340,000', '260,000'])
    expect(mix.tracks.map((t) => t.rateText)).toEqual(['4.75', '4.78', '3.26'])
    expect(state.results[0].isEmpty).toBe(false)
    expect(state.results[0].error).toBeNull()
    expect(state.results[0].loanAmount).toBe(1_000_000)
    expect(Math.round(state.results[0].totals.firstPayment)).toBe(7_589)
    // Scenario 2 stays the blank alternative the user defines: a single track
    // with no amount and the type's default rate, so a typed amount never
    // prices a 0% loan (the blank-rate trap the blur guard closes too).
    const alt = state.scenarios[1]
    expect(alt.termYears).toBe(DEFAULT_TERM_YEARS)
    expect(alt.tracks).toHaveLength(1)
    expect(alt.tracks[0].amountText).toBe('')
    expect(alt.tracks[0].rateText).toBe('4.78')
    expect(alt.tracks[0].yearsText).toBe(String(DEFAULT_TERM_YEARS))
    // The blank column reads as empty, not as a ₪0 mortgage.
    expect(state.results[1].isEmpty).toBe(true)
    expect(state.results[1].totals.firstPayment).toBe(0)
    expect(state.results[1].loanAmount).toBe(0)
  })

  it('recomputes all scenarios when a shared input changes', () => {
    useComparisonStore.getState().reset()
    // The opening mix borrows ₪1,000,000 in scenario 1. Setting a property
    // (with no capital) re-derives the loan to the full price - the tracks
    // scale up with it (calculator parity), so the LTV sits at 100%.
    useComparisonStore.getState().setPropertyValue('2,000,000', null)
    const scaled = useComparisonStore.getState()
    expect(scaled.results[0].loanAmount).toBe(2_000_000)
    expect(scaled.shared.mortgageSumText).toBe('2,000,000')
    expect(scaled.results[0].ltv).not.toBeNull()
    expect(scaled.results[0].ltv!.percentRounded).toBe(100)
    // Capital 1M brings the loan back to 1M on the 2M property = 50%.
    useComparisonStore.getState().setCapital('1,000,000', null)
    const financed = useComparisonStore.getState()
    expect(financed.results[0].loanAmount).toBe(1_000_000)
    expect(financed.shared.mortgageSumText).toBe('1,000,000')
    expect(financed.results[0].ltv).toBeNull()
    // Drop the capital back to 200k: the loan jumps to 1M again (the tracks
    // re-allocate with it), then the property drops to 1.2M.
    useComparisonStore.getState().setCapital('200,000', null)
    useComparisonStore.getState().setPropertyValue('1,200,000', null)
    const after = useComparisonStore.getState().results[0].ltv
    // 1M on 1.2M = 83.3% → violation appears; the shared edit repriced it.
    expect(after).not.toBeNull()
    expect(after!.effectiveValue).toBe(1_200_000)
  })

  it('duplicates a scenario with independent track ids', () => {
    const store = useComparisonStore.getState()
    const firstId = store.scenarios[0].id
    // The opening mix already carries three tracks - a real deep-copy workout.
    store.duplicateScenario(firstId)
    const state = useComparisonStore.getState()
    expect(state.scenarios).toHaveLength(3)
    const original = state.scenarios[0]
    const copy = state.scenarios[1]
    expect(copy.tracks).toHaveLength(original.tracks.length)
    for (let index = 0; index < original.tracks.length; index++) {
      expect(copy.tracks[index].id).not.toBe(original.tracks[index].id)
      expect(copy.tracks[index].amountText).toBe(original.tracks[index].amountText)
    }
    // Editing the copy never touches the original.
    useComparisonStore.getState().updateTrackAmount(copy.id, copy.tracks[0].id, '300,000', null)
    const after = useComparisonStore.getState()
    expect(after.scenarios[1].tracks[0].amountText).toBe('300,000')
    expect(after.scenarios[0].tracks[0].amountText).toBe('400,000')
  })

  it('enforces the 2..3 scenario window and the 1..6 track window', () => {
    const store = useComparisonStore.getState()
    store.addScenario()
    expect(useComparisonStore.getState().scenarios).toHaveLength(3)
    store.addScenario()
    expect(useComparisonStore.getState().scenarios).toHaveLength(3)
    store.duplicateScenario(useComparisonStore.getState().scenarios[0].id)
    expect(useComparisonStore.getState().scenarios).toHaveLength(3)

    store.removeScenario(useComparisonStore.getState().scenarios[0].id)
    expect(useComparisonStore.getState().scenarios).toHaveLength(2)
    store.removeScenario(useComparisonStore.getState().scenarios[0].id)
    expect(useComparisonStore.getState().scenarios).toHaveLength(2)

    // The track window is exercised on scenario 2 (opens with one track);
    // scenario 1 already sits at the 6-track max with the default mix.
    const blank = useComparisonStore.getState().scenarios[1]
    for (let index = 0; index < 5; index++) {
      useComparisonStore.getState().addTrack(blank.id)
    }
    expect(useComparisonStore.getState().scenarios[1].tracks).toHaveLength(6)
    useComparisonStore.getState().addTrack(blank.id)
    expect(useComparisonStore.getState().scenarios[1].tracks).toHaveLength(6)
    useComparisonStore.getState().removeTrack(blank.id, blank.tracks[0].id)
    expect(useComparisonStore.getState().scenarios[1].tracks).toHaveLength(5)
  })

  it('a new track in a blank scenario is funded from the shared loan', () => {
    // Scenario 2 opens with one blank track and the shared sum is ₪1,000,000;
    // adding a track fills both halves of the loan instead of leaving a blank
    // 0-size track next to a 0-size one.
    const store = useComparisonStore.getState()
    const blank = store.scenarios[1]
    expect(blank.tracks[0].amountText).toBe('')
    store.addTrack(blank.id)
    const state = useComparisonStore.getState()
    expect(state.scenarios[1].tracks.map((entry) => entry.amountText)).toEqual([
      '500,000',
      '500,000',
    ])
    expect(state.results[1].loanAmount).toBe(1_000_000)
    expect(state.results[1].isEmpty).toBe(false)
    // The new track takes a type the mix does not hold (free of duplicates):
    // the blank track is 'fixed', so the new one is 'prime'.
    expect(state.scenarios[1].tracks[1].type).toBe('prime')
    expect(state.scenarios[1].tracks[1].rateText).toBe('4.75')
  })

  it('the split keeps the mix exactly on the shared loan (odd shekel in the last track)', () => {
    const store = useComparisonStore.getState()
    const blank = store.scenarios[1]
    store.setMortgageSum('1,000,001', null)
    // A typed sum already fills the scenario's single track with the loan.
    expect(useComparisonStore.getState().scenarios[1].tracks[0].amountText).toBe('1,000,001')
    useComparisonStore.getState().addTrack(blank.id)
    const state = useComparisonStore.getState()
    const amounts = state.scenarios[1].tracks.map((entry) => parseAmountText(entry.amountText))
    expect(amounts.reduce((sum, amount) => sum + amount, 0)).toBe(1_000_001)
    expect(amounts).toEqual([500_000, 500_001])
    expect(state.results[1].loanAmount).toBe(1_000_001)
  })

  it('adding a track to a preset mix splits the largest amount and keeps the loan total', () => {
    const store = useComparisonStore.getState()
    const scenario = store.scenarios[1]
    store.loadScenarioPreset(scenario.id, 'basket2')
    // תמהיל 2 allocates the ₪1,000,000 loan in half: 500k + 500k.
    expect(useComparisonStore.getState().scenarios[1].tracks.map((entry) => entry.amountText)).toEqual([
      '500,000',
      '500,000',
    ])
    useComparisonStore.getState().addTrack(scenario.id)
    const state = useComparisonStore.getState()
    // Half of the largest 500k moves to the new track; the total stays the loan.
    expect(state.scenarios[1].tracks.map((entry) => entry.amountText)).toEqual([
      '250,000',
      '500,000',
      '250,000',
    ])
    expect(state.results[1].loanAmount).toBe(1_000_000)
  })

  it('auto-fix trims a variable-cap breach and keeps the mix on the shared loan', () => {
    const store = useComparisonStore.getState()
    const scenario = store.scenarios[1]
    store.loadScenarioPreset(scenario.id, 'basket2')
    // 500k fixed + 500k prime, then shrink the fixed half: the prime side is
    // rebalanced to 800k, i.e. 80% variable - over the ⅔ cap.
    const fixedTrack = useComparisonStore.getState().scenarios[1].tracks[0]
    useComparisonStore
      .getState()
      .updateTrackAmount(scenario.id, fixedTrack.id, '200,000', null)
    const broken = useComparisonStore.getState()
    expect(broken.results[1].error).toBe('variableCap')
    expect(broken.scenarios[1].tracks.map((entry) => entry.amountText)).toEqual([
      '200,000',
      '800,000',
    ])

    broken.fixScenario(broken.scenarios[1].id)
    const fixed = useComparisonStore.getState()
    expect(fixed.results[1].error).toBeNull()
    // The variable side is trimmed to 400k (2× the 200k fixed side) and the
    // trimmed 400k returns to the fixed track, so the shared ₪1M loan stays.
    expect(fixed.scenarios[1].tracks.map((entry) => entry.amountText)).toEqual([
      '600,000',
      '400,000',
    ])
    expect(fixed.results[1].loanAmount).toBe(1_000_000)
    expect(fixed.results[1].variableSharePercent).toBeCloseTo(40, 6)
  })

  it('auto-fix converts one track to fixed when the whole mix is variable', () => {
    const store = useComparisonStore.getState()
    const scenario = store.scenarios[1]
    store.loadScenarioPreset(scenario.id, 'basket2')
    const fixedTrack = useComparisonStore.getState().scenarios[1].tracks[0]
    // A distinct variable type makes the mix 100% variable and trips the
    // Bank of Israel 2/3 cap.
    useComparisonStore.getState().changeTrackType(scenario.id, fixedTrack.id, 'variable5y')
    expect(useComparisonStore.getState().results[1].error).toBe('variableCap')

    useComparisonStore.getState().fixScenario(scenario.id)
    const fixed = useComparisonStore.getState()
    expect(fixed.results[1].error).toBeNull()
    // The last track holding money anchors the fixed share.
    expect(fixed.scenarios[1].tracks.map((entry) => entry.type)).toEqual(['variable5y', 'fixed'])
    expect(fixed.scenarios[1].tracks.map((entry) => entry.amountText)).toEqual([
      '500,000',
      '500,000',
    ])
    expect(fixed.results[1].loanAmount).toBe(1_000_000)
  })

  it('auto-fix rebuilds a zero-amount scenario from the shared loan', () => {
    const store = useComparisonStore.getState()
    const scenario = store.scenarios[1]
    // A typed "0" counts as an entered track, so pricing it fails as positive.
    useComparisonStore.getState().updateTrackAmount(scenario.id, scenario.tracks[0].id, '0', null)
    expect(useComparisonStore.getState().results[1].error).toBe('positive')

    useComparisonStore.getState().fixScenario(scenario.id)
    const fixed = useComparisonStore.getState()
    expect(fixed.results[1].error).toBeNull()
    expect(fixed.scenarios[1].tracks[0].amountText).toBe('1,000,000')
    expect(fixed.results[1].loanAmount).toBe(1_000_000)
  })

  it('recomputes a scenario when its tracks change', () => {
    const store = useComparisonStore.getState()
    // Scenario 2's single blank track: a clean one-track repricing (scenario 1
    // is the opening mix, whose variable cap a big single edit would trip).
    const scenario = store.scenarios[1]
    useComparisonStore
      .getState()
      .updateTrackAmount(scenario.id, scenario.tracks[0].id, '1,000,000', null)
    const before = useComparisonStore.getState().results[1].totals.firstPayment
    expect(before).toBeGreaterThan(0)
    useComparisonStore
      .getState()
      .updateTrackAmount(scenario.id, scenario.tracks[0].id, '200,000', null)
    const after = useComparisonStore.getState().results[1].totals.firstPayment
    expect(after).toBeLessThan(before)
  })

  it('formats shared inputs on blur (calculator parity)', () => {
    useComparisonStore.getState().reset()
    useComparisonStore.getState().setPropertyValue('1200000', null)
    useComparisonStore.getState().commitPropertyValueBlur()
    useComparisonStore.getState().setCapital('300000', null)
    useComparisonStore.getState().commitCapitalBlur()
    useComparisonStore.getState().setIncome('21500', null)
    useComparisonStore.getState().commitIncomeBlur()
    const shared = useComparisonStore.getState().shared
    expect(shared.propertyValueText).toBe('1,200,000')
    expect(shared.capitalText).toBe('300,000')
    expect(shared.incomeText).toBe('21,500')
  })

  it('reseeds a cleared rate on blur to the type default (4.75 fallback for prime)', () => {
    const store = useComparisonStore.getState()
    const scenario = store.scenarios[0]
    const trackId = store.scenarios[0].tracks[0].id
    useComparisonStore.getState().changeTrackType(scenario.id, trackId, 'prime')
    useComparisonStore.getState().updateTrackRate(scenario.id, trackId, '')
    useComparisonStore.getState().commitTrackRateBlur(scenario.id, trackId)
    const track = useComparisonStore.getState().scenarios[0].tracks.find((t) => t.id === trackId)!
    expect(track.rateText).toBe('4.75')
  })

  it('term slider drives every track term in the scenario', () => {
    const store = useComparisonStore.getState()
    const scenario = store.scenarios[0]
    useComparisonStore.getState().setScenarioTermYears(scenario.id, 25)
    const after = useComparisonStore.getState()
    after.scenarios[0].tracks.forEach((track) => {
      expect(track.yearsText).toBe('25')
    })
    expect(after.results[0].maxTermYears).toBe(25)
  })

  it('seedFromCalculator copies the shared inputs and the calculator mix into scenario 1', () => {
    seedFromCalculator({
      propertyValueText: '1,500,000',
      capitalText: '300,000',
      incomeText: '25,000',
      purpose: 'upgrade',
      realtorPercentText: '',
      lawyerPercentText: '',
      realtorAmountText: '',
      lawyerAmountText: '',
      appraiserFeeText: '',
      renovationAmountText: '',
      otherExpenses: [{ label: 'רכב', amountText: '1,500', oneTimeAmountText: '0' }],
      ptiThresholdPercent: 33,
      termYears: 20,
      mortgageSumText: '800,000',
      activePreset: null,
      // A realistic mix: a lone prime track would trip the 2/3 variable cap,
      // exactly as it does in the main calculator (parity below). In the real
      // calculator the slider keeps every track's years in sync with
      // termYears, so the seeded track carries 20 here too.
      tracks: [track({ amountText: '800,000', yearsText: '20' })],
    })
    const state = useComparisonStore.getState()
    expect(state.shared.propertyValueText).toBe('1,500,000')
    expect(state.shared.purpose).toBe('upgrade')
    // The fee profile arrives as editable text (blank falls back to the norm).
    expect(state.shared.realtorPercentText).toBe('')
    expect(state.shared.appraiserFeeText).toBe('')
    // The page keeps exactly ONE expense row, so the calculator's rows collapse
    // into a single pair by summing the monthly and one-time amounts (the name
    // field is dropped). A zero one-time sum reads as blank, not "0".
    expect(state.shared.otherExpenses).toHaveLength(1)
    expect(state.shared.otherExpenses[0].monthlyText).toBe('1,500')
    expect(state.shared.otherExpenses[0].oneTimeText).toBe('')
    expect(state.scenarios).toHaveLength(2)
    expect(state.scenarios[0].tracks[0].amountText).toBe('800,000')
    expect(state.scenarios[0].termYears).toBe(20)
    // The calculator's sum travels as the one shared loan (parity) - both
    // columns are this amount, so the comparison varies the mix, not the loan.
    expect(state.shared.mortgageSumText).toBe('800,000')
    // Scenario 2 is a blank alternative with fresh ids: the mix the user arrived
    // with is scenario 1, the comparison column is theirs to define.
    expect(state.scenarios[1].tracks).toHaveLength(1)
    expect(state.scenarios[1].tracks[0].id).not.toBe(state.scenarios[0].tracks[0].id)
    expect(state.scenarios[1].tracks[0].amountText).toBe('')
    expect(state.scenarios[1].termYears).toBe(20)
    expect(state.results[1].isEmpty).toBe(true)
    // Results were recomputed against the seeded inputs.
    expect(state.results[0].loanAmount).toBe(800_000)
    expect(state.results[0].maxTermYears).toBe(20)
  })

  it('picking a mix on a blank scenario prices it at the shared loan', () => {
    // Scenario 2 opens blank (one empty fixed track). Picking a preset prices
    // it right away at the ONE shared sum - no per-scenario loan to type.
    const store = useComparisonStore.getState()
    const scenario = store.scenarios[1]
    useComparisonStore.getState().loadScenarioPreset(scenario.id, 'basket4')
    const after = useComparisonStore.getState()
    const filled = after.scenarios[1].tracks
    // Recommended mix 40/34/26 of the shared 1,000,000, hand-checked golden
    // split (the same figures scenario 1 opens with).
    expect(filled.map((track) => track.amountText)).toEqual(['400,000', '340,000', '260,000'])
    // Types and default rates land too (prime takes the fallback live rate).
    expect(filled.map((track) => track.type)).toEqual(['prime', 'fixed', 'variableIndexed5y'])
    expect(filled.map((track) => track.rateText)).toEqual(['4.75', '4.78', '3.26'])
    expect(after.results[1].loanAmount).toBe(1_000_000)
    expect(Math.round(after.results[1].totals.firstPayment)).toBe(7_589)

    // One loan for all: re-typing the sum re-allocates EVERY scenario's mix
    // (both hold the basket4 lineup, so both re-allocate exactly).
    useComparisonStore.getState().setMortgageSum('2,000,000', null)
    const scaled = useComparisonStore.getState()
    expect(scaled.shared.mortgageSumText).toBe('2,000,000')
    for (const index of [0, 1]) {
      expect(scaled.scenarios[index].tracks.map((track) => track.amountText)).toEqual([
        '800,000',
        '680,000',
        '520,000',
      ])
    }
    expect(scaled.results[1].loanAmount).toBe(2_000_000)
  })

  it('editing a track rebalances the others so the mix still totals the loan', () => {
    const store = useComparisonStore.getState()
    const scenario = store.scenarios[1]
    // A hand-built two-track mix in the blank scenario. A single track has
    // nothing to rebalance against, so 120k is kept as typed; adding one
    // splits it (calculator parity: half of the largest → 60k + 60k).
    useComparisonStore.getState().updateTrackAmount(scenario.id, scenario.tracks[0].id, '120,000', null)
    useComparisonStore.getState().addTrack(scenario.id)
    const state2 = useComparisonStore.getState()
    const second = state2.scenarios[1].tracks[1]
    useComparisonStore.getState().updateTrackAmount(state2.scenarios[1].id, second.id, '80,000', null)
    const after = useComparisonStore.getState()
    // The edited track keeps 80,000 and the sibling absorbs the rest of the
    // shared 1,000,000 loan (the calculator's own rebalance rule).
    expect(after.scenarios[1].tracks.map((track) => track.amountText)).toEqual([
      '920,000',
      '80,000',
    ])
    // The sum is an input, not a mirror of one scenario's tracks.
    expect(after.shared.mortgageSumText).toBe('1,000,000')
    expect(after.results[1].loanAmount).toBe(1_000_000)
  })

  it('property value drives the sum field and locks the loan (calculator parity)', () => {
    const store = useComparisonStore.getState()
    const scenario = store.scenarios[1]
    // Give scenario 2 the recommended preset, then set a property + capital.
    useComparisonStore.getState().loadScenarioPreset(scenario.id, 'basket4')
    useComparisonStore.getState().setPropertyValue('1,200,000', null)
    useComparisonStore.getState().setCapital('200,000', null)
    const after = useComparisonStore.getState()
    // Loan = 1,200,000 - 200,000 = 1,000,000, mirrored into the shared sum.
    expect(after.shared.mortgageSumText).toBe('1,000,000')
    expect(after.scenarios[1].tracks.map((track) => track.amountText)).toEqual([
      '400,000',
      '340,000',
      '260,000',
    ])
    // Clearing the property restores loan + capital into the sum field.
    useComparisonStore.getState().setPropertyValue('', null)
    const cleared = useComparisonStore.getState()
    expect(cleared.shared.mortgageSumText).toBe('1,200,000')
    // Tracks keep their last allocation while the property is gone.
    expect(cleared.scenarios[1].tracks.map((track) => track.amountText)).toEqual([
      '400,000',
      '340,000',
      '260,000',
    ])
  })

  it('editing one track rebalances the others live against the shared loan', () => {
    // Property 1.2M, capital 200k pins the shared loan at 1,000,000 (the
    // opening preset mix 400/340/260). Editing track 1 to 500k must pull the
    // others down proportionally (340:260 held) so the mix stays the loan.
    useComparisonStore.getState().setPropertyValue('1,200,000', null)
    useComparisonStore.getState().setCapital('200,000', null)
    const store = useComparisonStore.getState()
    const scenario = store.scenarios[0]
    useComparisonStore
      .getState()
      .updateTrackAmount(scenario.id, scenario.tracks[0].id, '500,000', null)
    const after = useComparisonStore.getState()
    const amounts = after.scenarios[0].tracks.map((track) => parseAmountText(track.amountText))
    const total = amounts.reduce((sum, amount) => sum + amount, 0)
    // The tracks always sum to the pinned loan after live rebalancing.
    expect(total).toBe(1_000_000)
    expect(amounts[0]).toBe(500_000)
    // Others keep their proportions of the remaining 500k: 340:260 → 212.5+...
    expect(amounts[1]).toBe(Math.round((500_000 * 340_000) / 600_000))
    expect(amounts[2]).toBe(1_000_000 - 500_000 - amounts[1])
  })

  it('track amount blur snaps the mix back to the pinned shared loan', () => {
    useComparisonStore.getState().setPropertyValue('1,200,000', null)
    useComparisonStore.getState().setCapital('200,000', null)
    const store = useComparisonStore.getState()
    const scenario = store.scenarios[0]
    // Overshoot the loan with one track edit (others may sit at 0 mid-edit).
    useComparisonStore
      .getState()
      .updateTrackAmount(scenario.id, scenario.tracks[0].id, '2,000,000', null)
    useComparisonStore.getState().commitTrackAmountBlur(scenario.id, scenario.tracks[0].id)
    const after = useComparisonStore.getState()
    const amounts = after.scenarios[0].tracks.map((track) => parseAmountText(track.amountText))
    const total = amounts.reduce((sum, amount) => sum + amount, 0)
    // The blur snap scales the (kept) proportions back to the 1,000,000 loan.
    expect(total).toBe(1_000_000)
  })

  it('loadScenarioPreset on a priced scenario re-allocates at the current loan', () => {
    const store = useComparisonStore.getState()
    const scenario = store.scenarios[0]
    // Scenario 1 opens with basket4 at 1,000,000; switching to basket2 gives
    // the fixed/prime halves at the same total.
    useComparisonStore.getState().loadScenarioPreset(scenario.id, 'basket2')
    const after = useComparisonStore.getState()
    expect(after.scenarios[0].tracks.map((track) => track.type)).toEqual(['fixed', 'prime'])
    expect(after.scenarios[0].tracks.map((track) => track.amountText)).toEqual(['500,000', '500,000'])
    expect(after.scenarios[0].activePreset).toBe('basket2')
    expect(after.results[0].loanAmount).toBe(1_000_000)
  })

  it('shared fee inputs reprice the PTI check and the upfront total', () => {
    // Scenario 1's opening mix: first payment 7,507.82. Income 20,000 →
    // over the 33% ceiling; minIncome ceil(7507.82/0.33/500)·500 = 23,000.
    useComparisonStore.getState().setIncome('20,000', null)
    const pti = useComparisonStore.getState().results[0].pti
    expect(pti).not.toBeNull()
    expect(pti!.minIncome).toBe(23_000)
    // The check grades the mortgage payment alone: at the reported minimum
    // the warning clears.
    useComparisonStore.getState().setIncome('23,000', null)
    expect(useComparisonStore.getState().results[0].pti).toBeNull()

    // Transaction costs join the upfront total: property 1.2M, capital 200k →
    // suggested 300,000 + default fees 35,400 (2% realtor VAT + 0.5% lawyer
    // VAT). A typed 3% realtor replaces the default: 42,480 + 7,080.
    useComparisonStore.getState().setIncome('', null)
    useComparisonStore.getState().setPropertyValue('1,200,000', null)
    useComparisonStore.getState().setCapital('200,000', null)
    expect(useComparisonStore.getState().results[0].upfrontTotal).toBe(300_000 + 28_320 + 7_080)
    useComparisonStore.getState().updateRealtorPercent('3')
    expect(useComparisonStore.getState().results[0].upfrontTotal).toBe(300_000 + 42_480 + 7_080)
  })

  it('realtor percent and ₪ amount stay in step (calculator parity)', () => {
    useComparisonStore.getState().setPropertyValue('1,200,000', null)
    useComparisonStore.getState().setCapital('200,000', null)
    // A typed ₪ realtor fee converts to the equivalent percent (canonical) and
    // the ₪ mirror re-derives from it: 30,000 / 1.18 / 1,200,000 = 2.12%.
    useComparisonStore.getState().updateRealtorAmount('30,000', null)
    let state = useComparisonStore.getState()
    expect(state.shared.realtorPercentText).toBe('2.12')
    expect(state.shared.realtorAmountText).toBe('30,019')
    // The ₪ half renders whenever there is a fee basis.
    expect(state.fee.amountsVisible).toBe(true)

    // Clearing the percent blanks its ₪ mirror and advertises the market norm
    // (2% of 1.2M, VAT-inclusive = 28,320) as hints instead of refilling.
    useComparisonStore.getState().updateRealtorPercent('')
    state = useComparisonStore.getState()
    expect(state.shared.realtorAmountText).toBe('')
    expect(state.fee.realtorPercentHint).toBe('2')
    expect(state.fee.realtorAmountHint).toBe('28,320')
  })

  it('lawyer floor flags and keeps a typed ₪ amount below the minimum', () => {
    useComparisonStore.getState().setPropertyValue('1,000,000', null)
    useComparisonStore.getState().setCapital('0', null)
    // A typed ₪3,000 (under the ₪6,000 pre-VAT floor) converts to 0.25%, which
    // the floor then overrides - so it's flagged and the typed text stays shown
    // while the percent mirrors the converted 0.25%.
    useComparisonStore.getState().updateLawyerAmount('3,000', null)
    const state = useComparisonStore.getState()
    expect(state.shared.lawyerPercentText).toBe('0.25')
    expect(state.shared.lawyerAmountText).toBe('3,000')
    expect(state.fee.lawyerFloorApplied).toBe(true)
  })

  it('renovations reduce the capital the shared loan derives from', () => {
    useComparisonStore.getState().setPropertyValue('1,200,000', null)
    useComparisonStore.getState().setCapital('300,000', null)
    // Without renovations: loan = 1,200,000 - 300,000 = 900,000.
    expect(useComparisonStore.getState().results[0].loanAmount).toBe(900_000)
    // Renovations eat into the capital: effective 200,000 → loan 1,000,000.
    useComparisonStore.getState().updateRenovationAmount('100,000', null)
    expect(useComparisonStore.getState().results[0].loanAmount).toBe(1_000_000)
  })

  it('one-time expenses eat the shared equity like renovations, flipping the LTV', () => {
    useComparisonStore.getState().setPropertyValue('1,200,000', null)
    useComparisonStore.getState().setCapital('300,000', null)
    // 25% equity: loan 900,000, exactly the 75% first-home limit.
    expect(useComparisonStore.getState().shared.mortgageSumText).toBe('900,000')
    expect(useComparisonStore.getState().results[0].ltv).toBeNull()

    // A 123,333 one-time cost draws from the same savings: equity 176,667,
    // loan 1,023,333 → financing 85.3%, over the 75% limit, and equity 15%.
    const id = useComparisonStore.getState().shared.otherExpenses[0].id
    useComparisonStore.getState().updateSharedExpenseOneTime(id, '123,333', null)
    const after = useComparisonStore.getState()
    expect(after.shared.mortgageSumText).toBe('1,023,333')
    expect(after.results[0].ltv?.percentRounded).toBe(85)
    expect(after.results[0].capitalAssessment?.percent).toBe(15)

    // Removing the row restores the 25% equity and the 900,000 loan.
    useComparisonStore.getState().removeSharedExpense(id)
    expect(useComparisonStore.getState().shared.mortgageSumText).toBe('900,000')
    expect(useComparisonStore.getState().results[0].ltv).toBeNull()
  })

  it('monthly expenses fold into the PTI check; one-time expenses into the upfront total', () => {
    useComparisonStore.getState().setPropertyValue('1,200,000', null)
    useComparisonStore.getState().setCapital('200,000', null)
    const expenseId = useComparisonStore.getState().shared.otherExpenses[0].id

    // Opening mix first payment 7,589.43; at ₪23,000 income the mortgage alone
    // sits just under the 33% ceiling, so the check clears.
    useComparisonStore.getState().setIncome('23,000', null)
    expect(useComparisonStore.getState().results[0].pti).toBeNull()
    // A ₪2,000 monthly liability raises the graded payment: the ceiling income
    // becomes ceil((7,589.43 + 2,000)/0.33/500)·500 = 29,500, and the same
    // income now warns.
    useComparisonStore.getState().updateSharedExpenseMonthly(expenseId, '2,000', null)
    const pti = useComparisonStore.getState().results[0].pti
    expect(pti).not.toBeNull()
    expect(pti!.minIncome).toBe(29_500)

    // One-time expenses join the upfront total (suggested capital 300,000 +
    // default fees 28,320 + 7,080) without touching the payment.
    expect(useComparisonStore.getState().results[0].upfrontTotal).toBe(300_000 + 28_320 + 7_080)
    useComparisonStore.getState().updateSharedExpenseOneTime(expenseId, '5,000', null)
    expect(useComparisonStore.getState().results[0].upfrontTotal).toBe(
      300_000 + 28_320 + 7_080 + 5_000,
    )
  })

  it('adds, caps and removes expense rows', () => {
    const store = useComparisonStore.getState()
    // The opening state carries one blank row.
    expect(store.shared.otherExpenses).toHaveLength(1)
    store.addSharedExpense()
    store.addSharedExpense()
    expect(useComparisonStore.getState().shared.otherExpenses).toHaveLength(MAX_OTHER_EXPENSES)
    // The cap holds: a fourth add is ignored.
    useComparisonStore.getState().addSharedExpense()
    expect(useComparisonStore.getState().shared.otherExpenses).toHaveLength(MAX_OTHER_EXPENSES)
    const firstId = useComparisonStore.getState().shared.otherExpenses[0].id
    useComparisonStore.getState().removeSharedExpense(firstId)
    const after = useComparisonStore.getState().shared.otherExpenses
    expect(after).toHaveLength(MAX_OTHER_EXPENSES - 1)
    expect(after.some((expense) => expense.id === firstId)).toBe(false)
  })

  it('prices auto prime tracks from the live anchor without marking a clean comparison dirty', () => {
    // Opening mix: 400k prime @ 4.75 fallback + 340k fixed @ 4.78 + 260k indexed @ 3.26.
    const before = useComparisonStore.getState().results[0].totals.firstPayment
    expect(Math.round(before)).toBe(7_589)
    useComparisonStore.getState().applyPrimeRate(6)
    const after = useComparisonStore.getState()
    expect(after.primeRate).toBe(6)
    expect(after.scenarios[0].tracks[0].rateText).toBe('6')
    expect(after.scenarios[0].tracks[0].isAutoRate).toBe(true)
    // Golden: 400k prime @ 6 + 340k fixed @ 4.78 + 260k indexed @ 3.26, 15y.
    expect(Math.round(after.results[0].totals.firstPayment)).toBe(7_854)
    expect(isComparisonDirty(after)).toBe(false)
  })

  it('never overwrites a manual prime rate but still seeds new tracks from the live one', () => {
    const store = useComparisonStore.getState()
    const scenarioId = store.scenarios[0].id
    const primeId = store.scenarios[0].tracks[0].id
    store.updateTrackRate(scenarioId, primeId, '7.2')
    store.commitTrackRateBlur(scenarioId, primeId)
    store.applyPrimeRate(5.25)
    const state = useComparisonStore.getState()
    expect(state.scenarios[0].tracks[0].rateText).toBe('7.2')
    expect(state.scenarios[0].tracks[0].isAutoRate).toBe(false)
    // Reset keeps the live anchor: scenario 1 and a preset picked after reset
    // both seed their prime tracks at 5.25.
    state.reset()
    const reset = useComparisonStore.getState()
    expect(reset.primeRate).toBe(5.25)
    expect(reset.scenarios[0].tracks[0].rateText).toBe('5.25')
    expect(reset.scenarios[1].tracks[0].rateText).toBe('4.78')
    reset.loadScenarioPreset(reset.scenarios[1].id, 'basket2')
    expect(useComparisonStore.getState().scenarios[1].tracks[1].rateText).toBe('5.25')
  })

  it('seedFromCalculator surfaces the variable-cap error for a lone prime mix (parity)', () => {
    seedFromCalculator({
      propertyValueText: '',
      capitalText: '',
      incomeText: '',
      purpose: 'first',
      realtorPercentText: '',
      lawyerPercentText: '',
      realtorAmountText: '',
      lawyerAmountText: '',
      appraiserFeeText: '',
      renovationAmountText: '',
      otherExpenses: [],
      ptiThresholdPercent: 33,
      termYears: 15,
      mortgageSumText: '800,000',
      activePreset: null,
      tracks: [track({ type: 'prime', amountText: '800,000', rateText: '5.75' })],
    })
    const state = useComparisonStore.getState()
    expect(state.results[0].error).toBe('variableCap')
    expect(state.results[0].totals.firstPayment).toBe(0)
  })
})

describe('sharedInputSuggestions (calculator-parity hints)', () => {
  /** The hint basis mirrors the page's shared buyer block. */
  const hintInputs = {
    propertyValueText: '',
    capitalText: '',
    incomeText: '',
    purpose: 'first' as PropertyPurpose,
    renovations: 0,
    oneTimeExpenses: 0,
    otherMonthly: 0,
    ptiThresholdPercent: 33,
  }

  const blankBuyer: SharedBuyerInputs = {
    ...baseInputs,
    propertyValueText: '',
    capitalText: '',
    incomeText: '',
  }

  it('hints the financing value, required equity and ceiling income for the opening mix', () => {
    // A single ₪1M fixed track @ 4.5% / 15y (first payment 7,649.96).
    const result = computeScenario([track()], blankBuyer)
    const suggestions = sharedInputSuggestions([result], hintInputs)
    // שווי הנכס: the smallest value financing ₪1M at the 75% first-home limit
    // (1,333,333.33, above the ₪100k-equity floor), rounded up to ₪500.
    expect(suggestions.propertyValue).toBe(1_333_500)
    // הון עצמי: 25% of the effective value (loan + capital = ₪1M), ₪500 step.
    expect(suggestions.capital).toBe(250_000)
    // הכנסה נטו: the income whose 33% allowance covers the 7,649.96 payment
    // (7,649.96 / 0.33 = 23,181.7 → ceil to the ₪500 step).
    expect(suggestions.income).toBe(23_500)
  })

  it('lifts the income hint by the shared monthly expenses', () => {
    const result = computeScenario([track()], blankBuyer)
    // Mortgage alone: 7,649.96 / 0.33 = 23,181.7 → 23,500.
    expect(sharedInputSuggestions([result], hintInputs).income).toBe(23_500)
    // A ₪1,500 monthly liability: (7,649.96 + 1,500) / 0.33 = 27,727.2 → 28,000.
    const withExpenses = sharedInputSuggestions([result], { ...hintInputs, otherMonthly: 1_500 })
    expect(withExpenses.income).toBe(28_000)
  })

  it('hints from the binding (largest) scenario when several are priced', () => {
    const small = computeScenario([track({ amountText: '400,000' })], blankBuyer)
    const large = computeScenario([track({ amountText: '900,000' })], blankBuyer)
    const suggestions = sharedInputSuggestions([small, large], hintInputs)
    // The 900k scenario binds both hints: a 1.2M financing floor (the 400k
    // column alone would hint 533,500).
    expect(suggestions.propertyValue).toBe(1_200_000)
    // Its 6,884.96 payment needs 21,000 at the ceiling (not 9,500).
    expect(suggestions.income).toBe(21_000)
  })

  it('follows תכלית הרכישה', () => {
    const result = computeScenario([track()], blankBuyer)
    const suggestions = sharedInputSuggestions([result], {
      ...hintInputs,
      purpose: 'investment',
    })
    // 50% financing: the ₪2M value floor dominates; the required equity is
    // 50% of the effective value.
    expect(suggestions.propertyValue).toBe(2_000_000)
    expect(suggestions.capital).toBe(500_000)
  })

  it('typed fields lose their hints; the typed property drives the capital hint', () => {
    const result = computeScenario([track()], baseInputs)
    // The hints are placeholders, so a field carrying a value has none - but
    // the typed property still drives the OTHER two fields' hints.
    const suggestions = sharedInputSuggestions([result], {
      ...hintInputs,
      propertyValueText: '1,200,000',
    })
    expect(suggestions.propertyValue).toBeNull()
    // With a property set the hint is the purpose's required share of the
    // value (25% of ₪1.2M), regardless of the loan.
    expect(suggestions.capital).toBe(300_000)
    const typedCapital = sharedInputSuggestions([result], {
      ...hintInputs,
      propertyValueText: '1,200,000',
      capitalText: '200,000',
    })
    expect(typedCapital.capital).toBeNull()
    const typedIncome = sharedInputSuggestions([result], {
      ...hintInputs,
      incomeText: '30,000',
    })
    expect(typedIncome.income).toBeNull()
  })

  it('hints nothing while nothing is priced or an error gates the numbers', () => {
    const blank = computeScenario([track({ amountText: '' })], blankBuyer)
    expect(sharedInputSuggestions([blank], hintInputs)).toEqual({
      propertyValue: null,
      capital: null,
      income: null,
    })
    // A scenario gated by the Bank of Israel 2/3 cap contributes nothing -
    // there are no figures to advise on.
    const capped = computeScenario([track({ type: 'prime', rateText: '5.75' })], blankBuyer)
    expect(capped.error).toBe('variableCap')
    expect(sharedInputSuggestions([capped], hintInputs)).toEqual({
      propertyValue: null,
      capital: null,
      income: null,
    })
  })
})
