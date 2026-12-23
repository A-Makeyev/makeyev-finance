import { describe, expect, it } from 'vitest'
import {
  buildPayoffPriority,
  buildRentalAnalysis,
  buildTermAlternatives,
  compareRepaymentMethods,
  explainTrack,
  type AnalysisTrack,
} from '@/lib/mixAnalysis'
import { computeTrackResult } from '@/lib/amortization'
import { prepaymentFeeRows, type PrepaymentProjectionTrack } from '@/lib/prepaymentProjection'
import { emptyGoalProfile } from '@/lib/mortgageGoals'

function track(overrides: Partial<AnalysisTrack> = {}): AnalysisTrack {
  return {
    amount: 12000,
    type: 'fixed',
    years: 1,
    annualRatePercent: 12,
    method: 'spitzer',
    resetMonths: 0,
    graceMonths: 0,
    graceMode: 'interestOnly',
    ...overrides,
  }
}

function projectionTrack(
  id: string,
  input: AnalysisTrack,
): PrepaymentProjectionTrack {
  const result = computeTrackResult({
    principal: input.amount,
    years: input.years,
    annualRatePercent: input.annualRatePercent,
    type: input.type,
    method: input.method,
    annualInflation: 0.02,
    resetMonths: input.resetMonths,
    graceMonths: input.graceMonths,
    graceMode: input.graceMode,
  })
  if (!result) throw new Error('test track is invalid')
  return {
    id,
    type: input.type,
    resetMonths: input.resetMonths,
    monthlyRows: result.monthlyRows,
    annualRatePercent: input.annualRatePercent,
    isIndexed: result.isIndexed,
    method: input.method,
  }
}

describe('explainTrack', () => {
  it('reports the engine figures for a 12,000 loan at 12% over one year', () => {
    const explanation = explainTrack(track())
    expect(explanation).not.toBeNull()
    if (!explanation) return
    expect(explanation.firstPayment).toBeCloseTo(1066.1855, 3)
    expect(explanation.highestPayment).toBeCloseTo(1066.1855, 3)
    expect(explanation.totalPaid).toBeCloseTo(12794.2256, 2)
    expect(explanation.totalInterest).toBeCloseTo(794.2256, 2)
    expect(explanation.totalIndexation).toBe(0)
    expect(explanation.paybackRatio).toBeCloseTo(12794.2256 / 12000, 5)
    expect(explanation.paymentTrajectory).toBe('level')
    expect(explanation.factors).toEqual([])
  })

  it('marks equal principal as a decreasing payment and a factor', () => {
    const explanation = explainTrack(track({ method: 'equalPrincipal' }))
    expect(explanation).not.toBeNull()
    if (!explanation) return
    expect(explanation.firstPayment).toBe(1120)
    expect(explanation.totalInterest).toBe(780)
    expect(explanation.paymentTrajectory).toBe('decreasing')
    expect(explanation.factors).toContain('equalPrincipal')
  })

  it('flags a CPI-indexed track as growing and indexation-bearing', () => {
    const input = track({
      amount: 100000,
      type: 'fixedIndexed',
      years: 10,
      annualRatePercent: 3,
    })
    const explanation = explainTrack(input)
    expect(explanation).not.toBeNull()
    if (!explanation) return
    expect(explanation.isIndexed).toBe(true)
    expect(explanation.totalIndexation).toBeGreaterThan(0)
    expect(explanation.highestPayment).toBeGreaterThan(explanation.firstPayment)
    expect(explanation.paymentTrajectory).toBe('increasing')
    expect(explanation.factors).toContain('cpiIndexed')

    const engine = computeTrackResult({
      principal: input.amount,
      years: input.years,
      annualRatePercent: input.annualRatePercent,
      type: input.type,
      method: input.method,
      resetMonths: input.resetMonths,
      graceMonths: input.graceMonths,
      graceMode: input.graceMode,
    })
    expect(explanation.firstPayment).toBe(engine?.firstPayment)
    expect(explanation.totalPaid).toBe(engine?.totalPaid)
  })

  it('flags a variable track with a reset cadence and full-deferral grace', () => {
    const explanation = explainTrack(
      track({
        type: 'variable5y',
        years: 10,
        annualRatePercent: 4,
        resetMonths: 24,
        graceMonths: 6,
        graceMode: 'fullDeferral',
      }),
    )
    expect(explanation).not.toBeNull()
    if (!explanation) return
    expect(explanation.isVariable).toBe(true)
    expect(explanation.factors).toContain('variableRate')
    expect(explanation.factors).toContain('rateReset')
    expect(explanation.factors).toContain('graceFullDeferral')
    expect(explanation.capitalizedInterest).toBeGreaterThan(0)
  })

  it('reports the normalized reset cadence and capped grace the engine applied', () => {
    const fixed = explainTrack(track({ resetMonths: 24, graceMonths: -6 }))
    expect(fixed).not.toBeNull()
    if (!fixed) return
    expect(fixed.resetMonths).toBe(0)
    expect(fixed.graceMonths).toBe(0)
    expect(fixed.factors).not.toContain('rateReset')
    expect(fixed.factors).not.toContain('graceInterestOnly')

    const variable = explainTrack(
      track({
        type: 'variable5y',
        years: 2,
        annualRatePercent: 4,
        resetMonths: 17,
        graceMonths: 18,
        graceMode: 'fullDeferral',
      }),
    )
    expect(variable).not.toBeNull()
    if (!variable) return
    expect(variable.resetMonths).toBe(60)
    expect(variable.graceMonths).toBe(18)
    expect(variable.factors).toContain('rateReset')
    expect(variable.factors).toContain('graceFullDeferral')

    const capped = explainTrack(
      track({ years: 1, graceMonths: 24, graceMode: 'interestOnly' }),
    )
    expect(capped).not.toBeNull()
    if (!capped) return
    expect(capped.graceMonths).toBe(12)
    expect(capped.factors).toContain('graceInterestOnly')
  })

  it('returns null for an invalid track instead of guessing', () => {
    expect(explainTrack(track({ amount: 0 }))).toBeNull()
    expect(explainTrack(track({ years: 0 }))).toBeNull()
  })
})

describe('compareRepaymentMethods', () => {
  it('compares Spitzer and equal principal on 12,000 at 12% over one year', () => {
    const comparison = compareRepaymentMethods(track())
    expect(comparison).not.toBeNull()
    if (!comparison) return
    expect(comparison.spitzer.firstPayment).toBeCloseTo(1066.1855, 3)
    expect(comparison.equalPrincipal.firstPayment).toBe(1120)
    expect(comparison.spitzer.totalPaid).toBeCloseTo(12794.2256, 2)
    expect(comparison.equalPrincipal.totalPaid).toBe(12780)
    expect(comparison.spitzer.totalInterest).toBeCloseTo(794.2256, 2)
    expect(comparison.equalPrincipal.totalInterest).toBe(780)
    expect(comparison.firstPaymentDifference).toBeCloseTo(-53.8145, 3)
    expect(comparison.totalPaidDifference).toBeCloseTo(14.2256, 2)
    expect(comparison.totalInterestDifference).toBeCloseTo(14.2256, 2)
  })

  it('keeps the typical fixed-assumption trade-off on 100,000 at 4.8% over 30 years', () => {
    const comparison = compareRepaymentMethods(
      track({ amount: 100000, years: 30, annualRatePercent: 4.8 }),
    )
    expect(comparison).not.toBeNull()
    if (!comparison) return
    expect(comparison.spitzer.firstPayment).toBeCloseTo(524.6654, 3)
    expect(comparison.equalPrincipal.firstPayment).toBeCloseTo(677.7778, 3)
    expect(comparison.equalPrincipal.totalInterest).toBeCloseTo(72200, 2)
    // Equal principal starts higher but pays less interest at a fixed rate.
    expect(comparison.equalPrincipal.firstPayment).toBeGreaterThan(comparison.spitzer.firstPayment)
    expect(comparison.equalPrincipal.totalInterest).toBeLessThan(comparison.spitzer.totalInterest)
  })

  it('returns null when the inputs are invalid', () => {
    expect(compareRepaymentMethods(track({ amount: -1 }))).toBeNull()
  })
})

describe('buildTermAlternatives', () => {
  const large = track({ amount: 100000, years: 30, annualRatePercent: 4.8 })

  it('finds the shortest term whose payment is within the limit', () => {
    const alternatives = buildTermAlternatives([large], 30, 1000)
    expect(alternatives.reason).toBe('ready')
    expect(alternatives.lowerPayment?.termYears).toBe(30)
    expect(alternatives.lowerPayment?.firstPayment).toBeCloseTo(524.6654, 3)
    expect(alternatives.shorterAffordable?.termYears).toBe(11)
    expect(alternatives.shorterAffordable?.firstPayment).toBeCloseTo(976.574, 2)
    expect(alternatives.shorterAffordable?.firstPayment).toBeLessThanOrEqual(1000)
  })

  it('uses a limit just above the 11-year payment and rejects the 10-year one', () => {
    const at977 = buildTermAlternatives([large], 30, 977)
    expect(at977.reason).toBe('ready')
    expect(at977.shorterAffordable?.termYears).toBe(11)

    // 10 years pays 1,050.91: a 1,050 limit still lands on 11 years, 1,051 on 10.
    const at1050 = buildTermAlternatives([large], 30, 1050)
    expect(at1050.reason).toBe('ready')
    expect(at1050.shorterAffordable?.termYears).toBe(11)

    const at1051 = buildTermAlternatives([large], 30, 1051)
    expect(at1051.reason).toBe('ready')
    expect(at1051.shorterAffordable?.termYears).toBe(10)
    expect(at1051.shorterAffordable?.firstPayment).toBeCloseTo(1050.9062, 3)
  })

  it('reports a missing payment limit without inventing a shorter term', () => {
    const alternatives = buildTermAlternatives([large], 30, null)
    expect(alternatives.reason).toBe('noPaymentLimit')
    expect(alternatives.lowerPayment?.firstPayment).toBeCloseTo(524.6654, 3)
    expect(alternatives.shorterAffordable).toBeNull()
  })

  it('honours a zero payment limit instead of treating it as missing', () => {
    const alternatives = buildTermAlternatives([large], 30, 0)
    expect(alternatives.reason).toBe('noAffordableTerm')
    expect(alternatives.paymentLimit).toBe(0)
    expect(alternatives.shorterAffordable).toBeNull()
  })

  it('reports no affordable term when the limit is below the current payment', () => {
    const alternatives = buildTermAlternatives([large], 30, 500)
    expect(alternatives.reason).toBe('noAffordableTerm')
    expect(alternatives.shorterAffordable).toBeNull()
  })

  it('sums the loans of the mix for the shorter option', () => {
    const half = track({ amount: 50000, years: 30, annualRatePercent: 4.8 })
    const alternatives = buildTermAlternatives([half, half], 30, 1000)
    expect(alternatives.reason).toBe('ready')
    expect(alternatives.shorterAffordable?.termYears).toBe(11)
    expect(alternatives.shorterAffordable?.firstPayment).toBeCloseTo(976.574, 2)
  })

  it('reports noTracks for an empty or invalid mix', () => {
    expect(buildTermAlternatives([], 30, 1000).reason).toBe('noTracks')
    expect(buildTermAlternatives([track({ amount: 0 })], 30, 1000).reason).toBe('noTracks')
  })
})

describe('buildRentalAnalysis', () => {
  const rental = {
    monthlyRentText: '6,000',
    vacancyPercentText: '5',
    monthlyExpensesText: '400',
    monthlyInsuranceText: '150',
    otherMonthlyCostsText: '200',
  }
  const variableTrack = track({ type: 'variable5y', years: 1, annualRatePercent: 0 })

  it('builds the base case and the three stated downside shocks', () => {
    const analysis = buildRentalAnalysis({ tracks: [variableTrack], rental })
    expect(analysis.basePayment).toBe(1000)
    expect(analysis.stressedPayment).toBeCloseTo(1005.42, 2)
    expect(analysis.rateBumpPercent).toBe(1)
    expect(analysis.vacancyIncreasePoints).toBe(10)
    expect(analysis.rentDropPercent).toBe(10)

    const byId = Object.fromEntries(analysis.scenarios.map((entry) => [entry.id, entry]))

    expect(byId.base.grossRent).toBe(6000)
    expect(byId.base.vacancyAllowance).toBe(300)
    expect(byId.base.effectiveRent).toBe(5700)
    expect(byId.base.declaredMonthlyCosts).toBe(750)
    expect(byId.base.netBeforeMortgage).toBe(4950)
    expect(byId.base.netAfterMortgage).toBe(3950)
    expect(byId.base.rentCoverageRatio).toBe(5.7)

    // Rent down 10%: 5,400 - 270 vacancy - 750 costs - 1,000 payment.
    expect(byId.rentDown.grossRent).toBe(5400)
    expect(byId.rentDown.vacancyAllowance).toBe(270)
    expect(byId.rentDown.effectiveRent).toBe(5130)
    expect(byId.rentDown.netAfterMortgage).toBe(3380)

    // Vacancy 5% + 10 points = 15%: 6,000 - 900 - 750 - 1,000.
    expect(byId.vacancyUp.vacancyPercent).toBe(15)
    expect(byId.vacancyUp.vacancyAllowance).toBe(900)
    expect(byId.vacancyUp.effectiveRent).toBe(5100)
    expect(byId.vacancyUp.netAfterMortgage).toBe(3350)

    // Payment up by the +1 point rate bump on the variable track.
    expect(byId.paymentUp.monthlyPayment).toBe(1005.42)
    expect(byId.paymentUp.netAfterMortgage).toBe(3944.58)

    // Combined: rent 5,400, vacancy 15%, payment 1,005.42.
    expect(byId.combined.grossRent).toBe(5400)
    expect(byId.combined.vacancyAllowance).toBe(810)
    expect(byId.combined.effectiveRent).toBe(4590)
    expect(byId.combined.netBeforeMortgage).toBe(3840)
    expect(byId.combined.netAfterMortgage).toBe(2834.58)
    expect(byId.combined.rentCoverageRatio).toBeCloseTo(4.5653, 4)
  })

  it('leaves figures null when rent or vacancy is missing', () => {
    const noRent = buildRentalAnalysis({
      tracks: [variableTrack],
      rental: { ...rental, monthlyRentText: '' },
    })
    expect(noRent.scenarios.every((entry) => entry.effectiveRent === null)).toBe(true)
    expect(noRent.missing).toContain('rent')

    const noVacancy = buildRentalAnalysis({
      tracks: [variableTrack],
      rental: { ...rental, vacancyPercentText: '' },
    })
    const byId = Object.fromEntries(noVacancy.scenarios.map((entry) => [entry.id, entry]))
    expect(noVacancy.missing).toContain('vacancy')
    expect(byId.base.effectiveRent).toBe(6000)
    expect(byId.vacancyUp.vacancyPercent).toBeNull()
    expect(byId.vacancyUp.effectiveRent).toBeNull()
    expect(byId.combined.effectiveRent).toBeNull()
  })

  it('reports a missing payment and leaves payment-dependent figures null', () => {
    const analysis = buildRentalAnalysis({
      tracks: [],
      rental,
    })
    expect(analysis.basePayment).toBeNull()
    expect(analysis.stressedPayment).toBeNull()
    expect(analysis.missing).toContain('payment')
    expect(analysis.scenarios[0].netAfterMortgage).toBeNull()
    expect(analysis.debtTrajectory).toEqual([])
  })

  it('builds the closing debt trajectory year by year', () => {
    const twoYear = track({ amount: 12000, years: 2, annualRatePercent: 0 })
    const analysis = buildRentalAnalysis({
      tracks: [twoYear],
      rental: { ...emptyGoalProfile().rental, monthlyRentText: '1,000' },
    })
    expect(analysis.debtTrajectory).toEqual([
      { year: 1, closingBalance: 6000 },
      { year: 2, closingBalance: 0 },
    ])
  })
})

describe('buildPayoffPriority', () => {
  const fixedInput = track({ amount: 12000, years: 1, annualRatePercent: 12 })

  it('lists balance, verified fee, avoided cost and liquidity for one track', () => {
    const projection = projectionTrack('fixed-0', fixedInput)
    const feeRows = prepaymentFeeRows([projection], 6, {
      marketRateFor: () => 6,
      annualInflation: 0.02,
    })
    expect(feeRows).toHaveLength(1)
    const priority = buildPayoffPriority(feeRows, [projection], 6, 3)
    expect(priority.rows).toHaveLength(1)
    const row = priority.rows[0]
    const remaining = projection.monthlyRows.slice(6)
    const expectedInterest = remaining.reduce((sum, entry) => sum + entry.interest, 0)
    const expectedHorizon = remaining
      .slice(0, 3)
      .reduce((sum, entry) => sum + entry.interest + entry.indexation, 0)

    expect(row.balance).toBeCloseTo(projection.monthlyRows[5].closing, 2)
    expect(row.fee).toBeCloseTo(feeRows[0].breakdown.fee, 2)
    expect(row.remainingInterest).toBeCloseTo(expectedInterest, 2)
    expect(row.remainingIndexation).toBe(0)
    expect(row.avoidedCost).toBeCloseTo(expectedInterest, 2)
    expect(row.horizonInterestIndexation).toBeCloseTo(expectedHorizon, 2)
    expect(row.nextPayment).toBeCloseTo(projection.monthlyRows[6].paid, 2)
    expect(row.cashNeeded).toBeCloseTo(row.balance + row.fee, 2)
    expect(row.rank).toBe(1)
    expect(priority.totalFee).toBeCloseTo(row.fee, 2)
    expect(priority.totalCashNeeded).toBeCloseTo(row.cashNeeded, 2)
  })

  it('ranks an exempt track first and caps the horizon at the remaining term', () => {
    const fixed = projectionTrack('fixed-0', fixedInput)
    const prime = projectionTrack(
      'prime-0',
      track({ amount: 12000, years: 1, annualRatePercent: 12, type: 'prime' }),
    )
    const feeRows = prepaymentFeeRows([fixed, prime], 6, {
      marketRateFor: () => 6,
      annualInflation: 0.02,
    })
    const priority = buildPayoffPriority(feeRows, [fixed, prime], 6, 24)
    expect(priority.order[0]).toBe('prime-0')
    const byId = Object.fromEntries(priority.rows.map((row) => [row.id, row]))
    expect(byId['prime-0'].exempt).toBe(true)
    expect(byId['prime-0'].fee).toBe(0)
    expect(byId['prime-0'].rank).toBe(1)
    expect(byId['fixed-0'].rank).toBe(2)
    // A 24-month horizon covers only the 6 remaining months.
    expect(byId['fixed-0'].horizonInterestIndexation).toBeCloseTo(
      byId['fixed-0'].avoidedCost,
      2,
    )
  })

  it('returns empty results for no fee rows', () => {
    const priority = buildPayoffPriority([], [], 6)
    expect(priority.rows).toEqual([])
    expect(priority.totalFee).toBe(0)
    expect(priority.totalCashNeeded).toBe(0)
  })
})
