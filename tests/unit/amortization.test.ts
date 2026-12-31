import { describe, expect, it } from 'vitest'
import {
  allocatePreset,
  assessDti,
  assessCapital,
  assessPti,
  assessLtv,
  autoFixVariableMix,
  averageInterestRate,
  averagePaybackRatio,
  buildTrackScheduleRows,
  calculateWeightedAvgInterestRate,
  combineMonthlySchedules,
  combineSchedules,
  computePurchaseTax,
  computeTrackResult,
  DEFAULT_LAWYER_PERCENT,
  DEFAULT_RATES_BY_TYPE,
  FALLBACK_PRIME_RATE,
  defaultRateForType,
  deriveLoanAmount,
  distributeEqually,
  duplicateTrackType,
  effectiveAnnualRatePercent,
  estimateClosingCosts,
  estimateTransactionCosts,
  first5yInterestShare,
  firstPaymentWithRateBump,
  nextFreeTrackType,
  paymentComposition,
  paymentPer100k,
  peakPaymentYear,
  purchaseTaxBreakdown,
  redistributeTrackAmounts,
  scaleTrackAmounts,
  splitLargestForNewTrack,
  sumTotals,
  suggestedCapital,
  suggestedMinimumIncome,
  suggestedMinimumIncomeForPayment,
  suggestedIncomeForAllowance,
  allowedMonthlyPayment,
  paymentExceedsAllowed,
  suggestedMortgagePayment,
  suggestedPropertyValue,
  totalUpfrontCash,
  variableShareExceeded,
  type CombinedMonthlyRow,
} from '@/lib/amortization'

const round2 = (value: number) => Math.round(value * 100) / 100

describe('duplicateTrackType helper / nextFreeTrackType', () => {
  it('returns null when every type is distinct', () => {
    expect(duplicateTrackType(['fixed', 'prime', 'variable'])).toBeNull()
  })

  it('returns the first repeated type', () => {
    expect(duplicateTrackType(['fixed', 'prime', 'prime'])).toBe('prime')
    expect(duplicateTrackType(['fixed', 'fixed', 'fixed'])).toBe('fixed')
  })

  it('handles the empty and single-track cases', () => {
    expect(duplicateTrackType([])).toBeNull()
    expect(duplicateTrackType(['prime'])).toBeNull()
  })

  it('picks a free type, preferring fixed then prime', () => {
    expect(nextFreeTrackType(['prime'])).toBe('fixed')
    expect(nextFreeTrackType(['fixed'])).toBe('prime')
    // A third track after fixed+prime takes the fixed-rate index type, so the
    // mix does not tip over the 2/3 variable cap.
    expect(nextFreeTrackType(['fixed', 'prime'])).toBe('fixedIndexed')
  })

  it('returns null when every type is taken', () => {
    const all = [
      'prime',
      'fixed',
      'variable5y',
      'variable',
      'fixedIndexed',
      'variableIndexed5y',
      'variableIndexed',
    ] as const
    expect(nextFreeTrackType(all)).toBeNull()
  })
})

describe('computeTrackResult - Spitzer', () => {
  it('computes the classic annuity payment (P=100k, 10%/yr, 12mo)', () => {
    const result = computeTrackResult({
      principal: 100_000,
      years: 1,
      annualRatePercent: 10,
      type: 'fixed',
      method: 'spitzer',
    })
    expect(result).not.toBeNull()
    // Annuity: P·r/(1-(1+r)^-n); r=0.10/12, n=12 → 8791.59
    expect(round2(result!.firstPayment)).toBeCloseTo(8791.59, 1)
    expect(result!.yearlyRows).toHaveLength(1)
    expect(result!.yearlyRows[0].year).toBe(1)
    // Closing balance must reach exactly 0 (never negative).
    expect(result!.yearlyRows[0].closing).toBeCloseTo(0, 6)
    expect(round2(result!.totalPaid)).toBeCloseTo(8791.5917 * 12, 0)
    expect(round2(result!.highestPayment)).toBe(round2(result!.firstPayment))
  })

  it('accepts an exact remaining-months term', () => {
    const byYears = computeTrackResult({
      principal: 100_000,
      years: 15,
      annualRatePercent: 5,
      type: 'fixed',
      method: 'spitzer',
    })!
    const byMonths = computeTrackResult({
      principal: 100_000,
      years: 15,
      termMonths: 180,
      annualRatePercent: 5,
      type: 'fixed',
      method: 'spitzer',
    })!
    expect(byMonths.monthlyRows).toHaveLength(180)
    expect(byMonths.totalPaid).toBeCloseTo(byYears.totalPaid, 6)

    // A term that is not a whole number of years is still valid in months
    // (a payoff statement's remaining-payment count).
    const odd = computeTrackResult({
      principal: 100_000,
      years: 137 / 12,
      termMonths: 137,
      annualRatePercent: 5,
      type: 'fixed',
      method: 'spitzer',
    })!
    expect(odd.monthlyRows).toHaveLength(137)
    expect(odd.yearlyRows.at(-1)?.closing).toBeCloseTo(0, 6)
  })

  it('uses the balance/remaining branch at a zero rate', () => {
    const result = computeTrackResult({
      principal: 120_000,
      years: 1,
      annualRatePercent: 0,
      type: 'fixed',
      method: 'spitzer',
    })
    expect(result!.firstPayment).toBe(10_000)
    expect(result!.totalInterest).toBe(0)
    expect(result!.totalPaid).toBeCloseTo(120_000, 6)
  })

  it('produces constant payments across a 30y term', () => {
    const result = computeTrackResult({
      principal: 1_000_000,
      years: 30,
      annualRatePercent: 4.5,
      type: 'fixed',
      method: 'spitzer',
    })
    expect(result!.yearlyRows).toHaveLength(30)
    const first = result!.firstPayment
    result!.yearlyRows.forEach((row) => {
      expect(row.closing).toBeGreaterThanOrEqual(0)
    })
    // Final row closes the loan.
    expect(result!.yearlyRows[29].closing).toBeLessThan(1)
    expect(first).toBeGreaterThan(0)
    // Sum of yearly principal equals principal.
    expect(result!.yearlyRows.reduce((sum, row) => sum + row.principal, 0)).toBeCloseTo(
      1_000_000,
      4,
    )
  })
})

describe('computeTrackResult - equal principal (קרן שווה)', () => {
  it('declining payments with exact principal split', () => {
    const result = computeTrackResult({
      principal: 120_000,
      years: 1,
      annualRatePercent: 12,
      type: 'fixed',
      method: 'equalPrincipal',
    })
    expect(result!.firstPayment).toBeCloseTo(11_200, 6) // 10000 + 1200
    expect(result!.highestPayment).toBeCloseTo(11_200, 6)
    expect(result!.totalInterest).toBeCloseTo(7800, 6) // 1200+1100+…+100
    expect(result!.totalPaid).toBeCloseTo(127_800, 6)
    expect(result!.yearlyRows[0].principal).toBeCloseTo(120_000, 6)
    expect(result!.yearlyRows[0].closing).toBeCloseTo(0, 6)
  })
})

describe('computeTrackResult - rate-reset steps', () => {
  const base = {
    principal: 100_000,
    years: 10,
    annualRatePercent: 5,
    type: 'variable5y',
    method: 'spitzer',
  } as const

  it('is byte-identical to the plain result without reset inputs', () => {
    const plain = computeTrackResult(base)
    const empty = computeTrackResult({ ...base, rateResetMonths: [], rateStepPercent: 0 })
    const zeroStep = computeTrackResult({ ...base, rateResetMonths: [61], rateStepPercent: 0 })
    expect(empty).toStrictEqual(plain)
    expect(zeroStep).toStrictEqual(plain)
  })

  it('steps a +1pp scenario at month 61 and reprices the rest', () => {
    const result = computeTrackResult({
      ...base,
      rateResetMonths: [61],
      rateStepPercent: 1,
    })!
    // First 60 months at 5%, month 61 onward at 6%.
    expect(result.firstPayment).toBeCloseTo(1060.6552, 4)
    const month60 = result.monthlyRows[59]
    const month61 = result.monthlyRows[60]
    expect(month60.closing).toBeCloseTo(56_204.8657, 4)
    // Month 61 payment = annuity on the remaining 60 months at 6%/12.
    expect(month61.paid).toBeCloseTo(1086.5975, 4)
    // One step only: month 62 carries the same payment (no indexation).
    expect(result.monthlyRows[61].paid).toBeCloseTo(month61.paid, 6)
  })

  it('floors a -1pp scenario at a 0% rate', () => {
    const result = computeTrackResult({
      principal: 100_000,
      years: 10,
      annualRatePercent: 0.5,
      type: 'variable5y',
      method: 'spitzer',
      rateResetMonths: [61],
      rateStepPercent: -1,
    })!
    // Block two runs at 0%: payment = remaining balance over 60 months and
    // the interest part is exactly zero.
    const month61 = result.monthlyRows[60]
    expect(month61.interest).toBe(0)
    expect(month61.paid).toBeCloseTo(50_624.8373 / 60, 4)
  })

  it('applies the step cumulatively at every listed reset', () => {
    const one = computeTrackResult({
      ...base,
      years: 10,
      rateResetMonths: [61],
      rateStepPercent: 1,
    })!
    const two = computeTrackResult({
      ...base,
      years: 15,
      rateResetMonths: [61, 121],
      rateStepPercent: 1,
    })!
    // In the 15-year run month 121 is priced at 7% on its own balance.
    const month120 = two.monthlyRows[119]
    const month121 = two.monthlyRows[120]
    const expected = (month120.closing * (0.07 / 12)) / (1 - Math.pow(1 + 0.07 / 12, -60))
    expect(month121.paid).toBeCloseTo(expected, 4)
    // A 10-year run has no month 121 to compare.
    expect(one.monthlyRows).toHaveLength(120)
  })

  it('keeps the principal share fixed for equal-principal tracks', () => {
    const result = computeTrackResult({
      ...base,
      method: 'equalPrincipal',
      rateResetMonths: [61],
      rateStepPercent: 1,
    })!
    const first = result.monthlyRows[0]
    const previousClosing = result.monthlyRows[59].closing
    const month61 = result.monthlyRows[60]
    expect(month61.principal).toBeCloseTo(first.principal, 6)
    expect(month61.interest).toBeCloseTo((previousClosing * 0.06) / 12, 6)
  })
})

describe('computeTrackResult - grace periods', () => {
  const base = {
    principal: 100_000,
    years: 5,
    annualRatePercent: 6,
    type: 'fixed' as const,
    method: 'spitzer' as const,
  }

  it('interest-only grace keeps principal flat and pays only interest', () => {
    const plain = computeTrackResult(base)!
    const grace = computeTrackResult({
      ...base,
      graceMonths: 12,
      graceMode: 'interestOnly',
    })!

    expect(grace.graceMonths).toBe(12)
    expect(grace.firstPayment).toBeCloseTo(500, 6)
    expect(grace.monthlyRows[0].principal).toBe(0)
    expect(grace.monthlyRows[0].interest).toBeCloseTo(500, 6)
    expect(grace.monthlyRows[11].closing).toBeCloseTo(100_000, 6)
    expect(grace.monthlyRows[12].principal).toBeGreaterThan(0)
    expect(grace.firstAmortizingPayment).toBeCloseTo(grace.monthlyRows[12].paid, 6)
    expect(grace.firstAmortizingPayment).toBeGreaterThan(grace.firstPayment)
    expect(grace.totalInterest).toBeGreaterThan(plain.totalInterest)
    expect(grace.totalCapitalizedInterest).toBe(0)
    expect(grace.monthlyRows[59].closing).toBeCloseTo(0, 2)
    expect(grace.totalPaid).toBeCloseTo(base.principal + grace.totalInterest, 2)
  })

  it('full deferral capitalizes interest into a growing balance', () => {
    const plain = computeTrackResult(base)!
    const grace = computeTrackResult({
      ...base,
      graceMonths: 12,
      graceMode: 'fullDeferral',
    })!

    expect(grace.firstPayment).toBe(0)
    expect(grace.monthlyRows[0].paid).toBe(0)
    expect(grace.monthlyRows[0].interest).toBe(0)
    expect(grace.monthlyRows[0].capitalizedInterest).toBeCloseTo(500, 6)
    expect(grace.monthlyRows[0].closing).toBeCloseTo(100_500, 6)
    expect(grace.monthlyRows[11].closing).toBeGreaterThan(100_000)
    expect(grace.monthlyRows[12].principal).toBeGreaterThan(0)
    expect(grace.firstAmortizingPayment).toBeCloseTo(grace.monthlyRows[12].paid, 6)
    expect(grace.firstAmortizingPayment).toBeGreaterThan(plain.firstPayment)
    expect(grace.totalCapitalizedInterest).toBeGreaterThan(0)
    expect(grace.totalInterest).toBeGreaterThan(plain.totalInterest)
    expect(grace.monthlyRows[59].closing).toBeCloseTo(0, 2)
    expect(grace.totalPaid).toBeCloseTo(base.principal + grace.totalInterest, 2)
  })

  it('a full-term full deferral is one maturity bullet', () => {
    const bullet = computeTrackResult({
      principal: 100_000,
      years: 2,
      annualRatePercent: 6,
      type: 'fixed',
      method: 'spitzer',
      graceMonths: 24,
      graceMode: 'fullDeferral',
    })!

    expect(bullet.firstPayment).toBe(0)
    expect(bullet.monthlyRows.slice(0, 23).every((row) => row.paid === 0)).toBe(true)
    expect(bullet.monthlyRows[23].paid).toBeCloseTo(100_000 + bullet.totalInterest, 2)
    expect(bullet.monthlyRows[23].closing).toBeCloseTo(0, 2)
    expect(bullet.firstAmortizingPayment).toBeCloseTo(bullet.monthlyRows[23].paid, 6)
    expect(bullet.highestPayment).toBeCloseTo(bullet.monthlyRows[23].paid, 6)
    expect(bullet.totalCapitalizedInterest).toBeGreaterThan(0)
  })

  it('a full-term interest-only grace leaves a principal bullet', () => {
    const bullet = computeTrackResult({
      principal: 100_000,
      years: 2,
      annualRatePercent: 6,
      type: 'fixed',
      method: 'spitzer',
      graceMonths: 24,
      graceMode: 'interestOnly',
    })!

    expect(bullet.monthlyRows[0].paid).toBeCloseTo(500, 6)
    expect(bullet.monthlyRows[0].principal).toBe(0)
    expect(bullet.monthlyRows[22].closing).toBeCloseTo(100_000, 2)
    expect(bullet.monthlyRows[23].principal).toBeCloseTo(100_000, 2)
    expect(bullet.monthlyRows[23].closing).toBeCloseTo(0, 2)
    expect(bullet.firstAmortizingPayment).toBeCloseTo(bullet.monthlyRows[23].paid, 6)
  })

  it('equal-principal grace spreads the same real principal over fewer months', () => {
    const grace = computeTrackResult({
      ...base,
      method: 'equalPrincipal',
      graceMonths: 12,
      graceMode: 'interestOnly',
    })!

    expect(grace.monthlyRows[0].principal).toBe(0)
    expect(grace.monthlyRows[11].principal).toBe(0)
    // 100,000 spread over the 48 months left after a one-year grace.
    expect(grace.monthlyRows[12].principal).toBeCloseTo(100_000 / 48, 2)
    expect(grace.monthlyRows[59].closing).toBeCloseTo(0, 2)
  })

  it('indexed grace still closes and reports CPI drift', () => {
    const grace = computeTrackResult({
      principal: 100_000,
      years: 5,
      annualRatePercent: 4,
      type: 'fixedIndexed',
      method: 'equalPrincipal',
      annualInflation: 0.02,
      graceMonths: 12,
      graceMode: 'interestOnly',
    })!

    expect(grace.monthlyRows[0].principal).toBe(0)
    expect(grace.totalIndexation).toBeGreaterThan(0)
    expect(grace.monthlyRows[59].closing).toBeCloseTo(0, 2)
    expect(grace.monthlyRows[59].principalIndexation).toBeGreaterThan(0)
  })

  it('normalizes grace to the term and treats zero as no grace', () => {
    const plain = computeTrackResult(base)!
    const zero = computeTrackResult({ ...base, graceMonths: 0 })!
    const clamped = computeTrackResult({
      ...base,
      graceMonths: 999,
      graceMode: 'fullDeferral',
    })!
    const negative = computeTrackResult({ ...base, graceMonths: -12 })!

    expect(zero.monthlyRows).toEqual(plain.monthlyRows)
    expect(zero.totalPaid).toBeCloseTo(plain.totalPaid, 6)
    expect(zero.firstAmortizingPayment).toBeCloseTo(plain.firstPayment, 6)
    expect(clamped.graceMonths).toBe(60)
    expect(negative.graceMonths).toBe(0)
  })
})

describe('computeTrackResult - CPI-indexed tracks', () => {
  it('inflates the balance month-over-month from month 2', () => {
    const inflation = 0.12
    const factor = Math.pow(1 + inflation, 1 / 12)
    const result = computeTrackResult({
      principal: 100_000,
      years: 1,
      annualRatePercent: 0,
      type: 'fixedIndexed',
      method: 'equalPrincipal',
      annualInflation: inflation,
    })
    // First payment: un-inflated principal share, zero interest.
    expect(result!.firstPayment).toBeCloseTo(100_000 / 12, 6)
    // Second payment carries one inflation factor.
    // Exact total: sum over months of P·f^(m-1)/12
    let exact = 0
    for (let month = 1; month <= 12; month++) exact += (100_000 * Math.pow(factor, month - 1)) / 12
    expect(result!.totalPaid).toBeCloseTo(exact, 6)
    // Indexed balance can exceed nominal principal due to linkage.
    expect(result!.totalPaid).toBeGreaterThan(100_000)
  })

  it('falls back to 2% inflation when none provided', () => {
    const withFallback = computeTrackResult({
      principal: 100_000,
      years: 30,
      annualRatePercent: 3,
      type: 'fixedIndexed',
      method: 'spitzer',
    })
    const explicit = computeTrackResult({
      principal: 100_000,
      years: 30,
      annualRatePercent: 3,
      type: 'fixedIndexed',
      method: 'spitzer',
      annualInflation: 0.02,
    })
    expect(withFallback!.totalPaid).toBe(explicit!.totalPaid)
    // And real CPI data changes the outcome (the live-data integration relies on this).
    const liveCpi = computeTrackResult({
      principal: 100_000,
      years: 30,
      annualRatePercent: 3,
      type: 'fixedIndexed',
      method: 'spitzer',
      annualInflation: 0.035,
    })
    expect(liveCpi!.totalPaid).not.toBe(withFallback!.totalPaid)
  })
})

describe('indexation visibility (הצמדה)', () => {
  /** 1-year, zero-rate, equal-principal indexed loan with a hand-checkable drift. */
  const indexedYear = () => {
    const inflation = 0.12
    const factor = Math.pow(1 + inflation, 1 / 12)
    return {
      factor,
      result: computeTrackResult({
        principal: 120_000,
        years: 1,
        annualRatePercent: 0,
        type: 'fixedIndexed',
        method: 'equalPrincipal',
        annualInflation: inflation,
      })!,
    }
  }

  it('a non-indexed track reports zero indexation everywhere', () => {
    const result = computeTrackResult({
      principal: 100_000,
      years: 2,
      annualRatePercent: 4.5,
      type: 'fixed',
      method: 'spitzer',
    })!
    expect(result.totalIndexation).toBe(0)
    expect(result.yearlyRows.every((row) => row.indexation === 0)).toBe(true)
    expect(result.monthlyRows.every((row) => row.indexation === 0)).toBe(true)
  })

  it('the first month carries no indexation; later months carry the drift', () => {
    const { factor, result } = indexedYear()
    // No inflation is applied before month 1.
    expect(result.monthlyRows[0].indexation).toBe(0)
    // Month 2 drift = the month-1 closing balance × (factor − 1):
    // 110,000 × (1.12^(1/12) − 1) ≈ 1043.77.
    expect(result.monthlyRows[1].indexation).toBeCloseTo(110_000 * (factor - 1), 6)
  })

  it('aggregates the monthly drift into the yearly row and the track total', () => {
    const { result } = indexedYear()
    const monthlySum = result.monthlyRows.reduce((sum, row) => sum + row.indexation, 0)
    expect(result.yearlyRows[0].indexation).toBeCloseTo(monthlySum, 6)
    expect(result.yearlyRows[0].indexation).toBeCloseTo(result.totalIndexation, 6)
    expect(result.totalIndexation).toBeGreaterThan(0)
  })

  it('each row still decomposes as paid = principal + interest', () => {
    const result = computeTrackResult({
      principal: 250_000,
      years: 4,
      annualRatePercent: 3.5,
      type: 'variableIndexed5y',
      method: 'spitzer',
      annualInflation: 0.025,
    })!
    for (const row of result.yearlyRows) {
      expect(row.paid).toBeCloseTo(row.principal + row.interest, 6)
    }
    for (const row of result.monthlyRows) {
      expect(row.paid).toBeCloseTo(row.principal + row.interest, 6)
    }
  })

  it('holds the identity sum(principal) === nominal principal + total indexation', () => {
    // Spitzer: the payment's principal part repays the nominal loan plus the
    // CPI drift, so the principal column telescopes to nominal + indexation.
    const spitzer = computeTrackResult({
      principal: 300_000,
      years: 5,
      annualRatePercent: 3,
      type: 'fixedIndexed',
      method: 'spitzer',
      annualInflation: 0.03,
    })!
    const spitzerPrincipal = spitzer.yearlyRows.reduce((sum, row) => sum + row.principal, 0)
    expect(spitzerPrincipal).toBeCloseTo(300_000 + spitzer.totalIndexation, 3)
    expect(spitzer.yearlyRows[spitzer.yearlyRows.length - 1].closing).toBeCloseTo(0, 6)

    // Equal principal closes at 0 the same way.
    const equal = computeTrackResult({
      principal: 240_000,
      years: 3,
      annualRatePercent: 2.5,
      type: 'fixedIndexed',
      method: 'equalPrincipal',
      annualInflation: 0.04,
    })!
    const equalPrincipalSum = equal.yearlyRows.reduce((sum, row) => sum + row.principal, 0)
    expect(equalPrincipalSum).toBeCloseTo(240_000 + equal.totalIndexation, 3)
    expect(equal.yearlyRows[equal.yearlyRows.length - 1].closing).toBeCloseTo(0, 6)
  })

  it('combineSchedules and sumTotals sum indexation across tracks', () => {
    const indexed = computeTrackResult({
      principal: 200_000,
      years: 3,
      annualRatePercent: 3,
      type: 'fixedIndexed',
      method: 'spitzer',
      annualInflation: 0.03,
    })!
    const plain = computeTrackResult({
      principal: 100_000,
      years: 3,
      annualRatePercent: 4,
      type: 'fixed',
      method: 'spitzer',
    })!
    const rows = combineSchedules([indexed, plain])
    const totals = sumTotals([indexed, plain])
    expect(totals.totalIndexation).toBeCloseTo(indexed.totalIndexation, 6)
    expect(plain.yearlyRows[0].indexation).toBe(0)
    expect(rows[0].indexation).toBeCloseTo(
      indexed.yearlyRows[0].indexation + plain.yearlyRows[0].indexation,
      6,
    )
    expect(sumTotals([]).totalIndexation).toBe(0)
  })

  it('carries indexation into the per-track schedule rows', () => {
    const { result } = indexedYear()
    const rows = buildTrackScheduleRows(result)
    expect(rows[0].indexation).toBeCloseTo(result.yearlyRows[0].indexation, 6)
  })

  it('sums monthly indexation across tracks in the combined monthly view', () => {
    const indexed = computeTrackResult({
      principal: 200_000,
      years: 1,
      annualRatePercent: 3,
      type: 'fixedIndexed',
      method: 'spitzer',
      annualInflation: 0.03,
    })!
    const combined = combineMonthlySchedules([indexed])
    const monthlySum = combined.reduce((sum, row) => sum + row.indexation, 0)
    expect(combined[0].indexation).toBe(0)
    expect(monthlySum).toBeCloseTo(indexed.totalIndexation, 6)
  })
})

describe('paymentComposition (chart segment split)', () => {
  it('splits a period into net principal, indexation and interest', () => {
    expect(paymentComposition({ principal: 1_000, indexation: 300, interest: 400 })).toEqual({
      netPrincipal: 700,
      indexation: 300,
      interest: 400,
    })
  })

  it('keeps a negative net principal instead of clamping it', () => {
    const split = paymentComposition({ principal: 500, indexation: 800, interest: 100 })
    expect(split).toEqual({ netPrincipal: -300, indexation: 800, interest: 100 })
    // The three components still reconcile to that period's payment.
    expect(split.netPrincipal + split.indexation + split.interest).toBe(600)
  })

  it('handles a real 30-year indexed loan whose first year is underwater', () => {
    // 1,000,000 at 3% over 30 years with 3% CPI: year one adds 27,179.65 of
    // indexation against a 21,165.10 principal payment, so net principal is
    // -6,014.55 - the case a clamp would hide.
    const result = computeTrackResult({
      principal: 1_000_000,
      years: 30,
      annualRatePercent: 3,
      type: 'fixedIndexed',
      method: 'spitzer',
      annualInflation: 0.03,
    })!
    const first = paymentComposition(result.yearlyRows[0])
    expect(first.indexation).toBeCloseTo(27_179.65, 2)
    expect(first.netPrincipal).toBeCloseTo(-6_014.55, 2)
    expect(first.netPrincipal + first.indexation + first.interest).toBeCloseTo(
      result.yearlyRows[0].paid,
      6,
    )
  })

  it('aggregates monthly components into the yearly components', () => {
    const result = computeTrackResult({
      principal: 250_000,
      years: 3,
      annualRatePercent: 3.5,
      type: 'variableIndexed5y',
      method: 'spitzer',
      annualInflation: 0.025,
    })!
    const monthly = result.monthlyRows.map(paymentComposition)
    result.yearlyRows.forEach((row, yearIndex) => {
      const year = monthly.slice(yearIndex * 12, yearIndex * 12 + 12)
      const sum = (pick: (component: ReturnType<typeof paymentComposition>) => number) =>
        year.reduce((total, component) => total + pick(component), 0)
      const component = paymentComposition(row)
      expect(component.netPrincipal).toBeCloseTo(sum((entry) => entry.netPrincipal), 6)
      expect(component.indexation).toBeCloseTo(sum((entry) => entry.indexation), 6)
      expect(component.interest).toBeCloseTo(sum((entry) => entry.interest), 6)
    })
  })

  it('reconciles every month and the lifetime totals of an indexed loan', () => {
    const result = computeTrackResult({
      principal: 300_000,
      years: 5,
      annualRatePercent: 3,
      type: 'fixedIndexed',
      method: 'spitzer',
      annualInflation: 0.03,
    })!
    for (const row of result.monthlyRows) {
      const component = paymentComposition(row)
      expect(component.netPrincipal + component.indexation + component.interest).toBeCloseTo(
        row.paid,
        6,
      )
    }
    const components = result.yearlyRows.map(paymentComposition)
    const netSum = components.reduce((sum, component) => sum + component.netPrincipal, 0)
    const principalSum = result.yearlyRows.reduce((sum, row) => sum + row.principal, 0)
    // Net principal plus the drift it was netted against is the full principal
    // column, and the three lifetime components are the lifetime payment.
    expect(netSum + result.totalIndexation).toBeCloseTo(principalSum, 3)
    expect(netSum + result.totalIndexation + result.totalInterest).toBeCloseTo(
      result.totalPaid,
      3,
    )
    // Net principal telescopes to the nominal loan; the drift was netted out
    // and then added back as its own segment.
    expect(netSum).toBeCloseTo(300_000, 3)
  })
})

describe('validation gate', () => {
  const base = {
    years: 10,
    annualRatePercent: 4,
    type: 'fixed',
    method: 'spitzer',
  } as const

  it.each([
    [{ ...base, principal: 0 }],
    [{ ...base, principal: -5 }],
    [{ ...base, principal: 1000, years: 0 }],
    [{ ...base, principal: 1000, years: 31 }],
    [{ ...base, principal: 1000, annualRatePercent: -0.1 }],
  ])('rejects %j', (input) => {
    expect(computeTrackResult(input)).toBeNull()
  })
})

describe('variable-rate ⅔ cap', () => {
  it('honours the +0.0001 tolerance like the source', () => {
    // 200k/300k = 0.666666… ≤ 2/3 + ε → allowed
    expect(variableShareExceeded(300_000, 200_000)).toBe(false)
    expect(variableShareExceeded(300_000, 210_000)).toBe(true)
  })
})

describe('autoFixVariableMix', () => {
  it('trims variable tracks to the ⅔ cap, keeping fixed amounts and shrinking the total', () => {
    const result = autoFixVariableMix([
      { amount: 60_000, isVariable: true },
      { amount: 30_000, isVariable: true },
      { amount: 30_000, isVariable: false },
    ])
    expect(result.convertedToFixedIndex).toBeNull()
    // Fixed stays 30,000; variable may hold at most 2·30,000 = 60,000, split
    // ∝ original 60:30 (last absorbs) → 40,000 + 20,000. Total drops to 90,000.
    expect(result.amounts).toEqual([40_000, 20_000, 30_000])
    expect(result.amounts.reduce((a, b) => a + b, 0)).toBe(90_000)
  })

  it('converts the last funded variable track when everything is variable', () => {
    const result = autoFixVariableMix([
      { amount: 40_000, isVariable: true },
      { amount: 40_000, isVariable: true },
      { amount: 40_000, isVariable: true },
    ])
    expect(result.convertedToFixedIndex).toBe(2)
    // Converted anchor is 40,000 → variable may keep 80,000 = exactly what
    // the two remaining tracks hold, so the amounts are unchanged.
    expect(result.amounts).toEqual([40_000, 40_000, 40_000])
  })

  it('skips an empty trailing variable track when anchoring the fixed share', () => {
    const result = autoFixVariableMix([
      { amount: 900_000, isVariable: true },
      { amount: 0, isVariable: true },
    ])
    // Converting the empty second track would anchor fixed at 0 and wipe the
    // loan; instead the funded first track converts and no cut is needed.
    expect(result.convertedToFixedIndex).toBe(0)
    expect(result.amounts).toEqual([900_000, 0])
  })

  it('cuts variable tracks against the converted anchor, shrinking the total', () => {
    const result = autoFixVariableMix([
      { amount: 900_000, isVariable: true },
      { amount: 100_000, isVariable: true },
    ])
    expect(result.convertedToFixedIndex).toBe(1)
    // Anchor (fixed) = 100,000 → variable cap = 200,000; total drops to 300,000.
    expect(result.amounts).toEqual([200_000, 100_000])
  })

  it('leaves compliant mixes untouched', () => {
    const result = autoFixVariableMix([
      { amount: 100_000, isVariable: false },
      { amount: 100_000, isVariable: true },
    ])
    expect(result.changed).toBe(false)
    expect(result.amounts).toEqual([100_000, 100_000])
  })
})

describe('loan derivation quirk (property OR starting, never both)', () => {
  it('prefers property value when present', () => {
    expect(deriveLoanAmount(900_000, 1_000_000, 100_000)).toBe(800_000)
  })
  it('falls back to starting amount otherwise', () => {
    expect(deriveLoanAmount(0, 1_000_000, 250_000)).toBe(750_000)
  })
  it('floors at zero', () => {
    expect(deriveLoanAmount(100_000, 0, 500_000)).toBe(0)
  })
})

describe('scaleTrackAmounts', () => {
  it('scales current amounts proportionally, last track absorbing rounding', () => {
    const result = scaleTrackAmounts([333, 333], [null, null], 1_000)
    expect(result).toEqual({ amounts: [500, 500], shareMemory: [null, null] })
  })

  it('stashes positive amounts into memory when the loan disappears', () => {
    const result = scaleTrackAmounts([300, 700], [null, null], 0)
    expect(result!.amounts).toEqual([0, 0])
    expect(result!.shareMemory).toEqual([300, 700])
  })

  it('restores from remembered shares', () => {
    const result = scaleTrackAmounts([0, 0], [300, 700], 1_000)
    expect(result!.amounts).toEqual([300, 700])
  })

  it('returns null when there is nothing to scale from', () => {
    expect(scaleTrackAmounts([0, 0], [null, null], 1_000)).toBeNull()
  })

  it('keeps remembered shares when the loan is 0 and amounts are already zeroed', () => {
    // Typing a property value keystroke-by-keystroke drives the loan through
    // 0 repeatedly; the remembered share must survive so tracks can be
    // restored once the loan turns positive again.
    const first = scaleTrackAmounts([945_345], [null], 0)!
    expect(first.shareMemory).toEqual([945_345])
    const second = scaleTrackAmounts([0], first.shareMemory, 0)!
    expect(second.shareMemory).toEqual([945_345])
    const restored = scaleTrackAmounts([0], second.shareMemory, 1_179_909)!
    expect(restored.amounts).toEqual([1_179_909])
  })
})

describe('redistributeTrackAmounts', () => {
  it('fills the other tracks proportionally so the sum equals the loan', () => {
    // Loan 1,544,000: editing track 1 to 386,000 leaves 1,158,000, split
    // 50/50 between two 772,000 tracks.
    expect(redistributeTrackAmounts(386_000, [772_000, 772_000], 1_544_000)).toEqual([
      579_000, 579_000,
    ])
  })

  it('keeps the proportions of the others, last track absorbing rounding', () => {
    expect(redistributeTrackAmounts(400_000, [100_000, 300_000], 1_000_000)).toEqual([
      150_000, 450_000,
    ])
    expect(redistributeTrackAmounts(1, [100_000, 100_000, 100_000], 1_000_003)).toEqual([
      333_334, 333_334, 333_334,
    ])
  })

  it('splits equally when the other tracks are all 0', () => {
    expect(redistributeTrackAmounts(500_000, [0, 0], 1_500_000)).toEqual([500_000, 500_000])
  })

  it('splits the whole loan evenly across survivors when a track is cleared', () => {
    // Clearing one of three tracks on a ₪2,000,000 loan leaves two tracks
    // that share the loan equally - the freed money is never dumped onto
    // whichever survivor was largest.
    expect(redistributeTrackAmounts(0, [1_125_000, 375_000], 2_000_000)).toEqual([
      1_000_000, 1_000_000,
    ])
    expect(redistributeTrackAmounts(0, [100_000, 100_000, 100_000], 1_000_003)).toEqual([
      333_334, 333_334, 333_335,
    ])
  })

  it('zeroes the others when the typed amount exceeds the loan', () => {
    expect(redistributeTrackAmounts(2_000_000, [772_000, 772_000], 1_544_000)).toEqual([0, 0])
  })

  it('returns null without other tracks or a loan', () => {
    expect(redistributeTrackAmounts(100_000, [], 1_000_000)).toBeNull()
    expect(redistributeTrackAmounts(100_000, [100_000], 0)).toBeNull()
  })
})

describe('splitLargestForNewTrack', () => {
  it('splits the largest amount in half for the new track, total unchanged', () => {
    // 772,000 / 2 = 386,000 exactly - the screenshot scenario. Ties split
    // from the first largest track.
    expect(splitLargestForNewTrack([772_000, 772_000])).toEqual([386_000, 772_000, 386_000])
  })

  it('splits an odd amount without losing or creating shekels', () => {
    const result = splitLargestForNewTrack([500, 772_001])!
    expect(result[2] + result[1]).toBe(772_001)
    expect(result[0]).toBe(500)
    expect(result.reduce((sum, amount) => sum + amount, 0)).toBe(772_501)
  })

  it('returns null when every existing amount is 0 (nothing to split)', () => {
    expect(splitLargestForNewTrack([0, 0])).toBeNull()
    expect(splitLargestForNewTrack([])).toBeNull()
  })
})

describe('distributeEqually', () => {
  it('floor-splits with the remainder on the last track', () => {
    expect(distributeEqually(1_000, 3)).toEqual([333, 333, 334])
  })
  it('is empty without a loan or tracks', () => {
    expect(distributeEqually(0, 3)).toEqual([])
    expect(distributeEqually(1_000, 0)).toEqual([])
  })
})

describe('preset allocation', () => {
  it('allocates shares and gives the remainder to the last preset track', () => {
    const allocated = allocatePreset('basket4', 1_000_000, null)
    expect(allocated).toHaveLength(3)
    expect(allocated[0]).toMatchObject({ type: 'prime', amount: 400_000 })
    expect(allocated[1]).toMatchObject({ type: 'fixed', amount: 340_000 })
    expect(allocated[2].amount).toBe(260_000)
    expect(allocated.reduce((sum, entry) => sum + entry.amount, 0)).toBe(1_000_000)
  })

  it('overrides prime preset rates with the live BOI rate', () => {
    const allocated = allocatePreset('basket2', 300_000, 6.05)
    expect(allocated[1].type).toBe('prime')
    expect(allocated[1].rate).toBe(6.05)
    expect(allocated[0].rate).toBe(4.78)
  })

  it('overrides non-prime preset rates with live track-type defaults', () => {
    const allocated = allocatePreset('basket4', 1_000_000, 5.1, {
      fixed: 5.25,
      variableIndexed5y: 4.05,
    })
    expect(allocated.map((entry) => entry.rate)).toEqual([5.1, 5.25, 4.05])
    // Unspecified types keep the official fallback table.
    const partial = allocatePreset('basket4', 1_000_000, null, { fixed: 5.25 })
    expect(partial.map((entry) => entry.rate)).toEqual([
      FALLBACK_PRIME_RATE,
      5.25,
      DEFAULT_RATES_BY_TYPE.variableIndexed5y,
    ])
  })

  it('numbers the mixes by track count (תמהיל 2 = two, תמהיל 3 = three)', () => {
    const two = allocatePreset('basket2', 300_000, null)
    expect(two.map((entry) => entry.type)).toEqual(['fixed', 'prime'])
    expect(two.map((entry) => entry.amount)).toEqual([150_000, 150_000])
    const three = allocatePreset('basket3', 300_000, null)
    expect(three.map((entry) => entry.type)).toEqual(['fixed', 'prime', 'variableIndexed5y'])
    expect(three.map((entry) => entry.amount)).toEqual([100_000, 100_000, 100_000])
  })

  it('seeds every track type from the current default table and live prime', () => {
    expect(FALLBACK_PRIME_RATE).toBe(4.75)
    expect(defaultRateForType('prime', 5.1)).toBe(5.1)
    expect(defaultRateForType('prime', null)).toBe(FALLBACK_PRIME_RATE)
    expect(DEFAULT_RATES_BY_TYPE).toEqual({
      fixed: 4.78,
      variable5y: 4.37,
      variable: 4.37,
      fixedIndexed: 3.35,
      variableIndexed5y: 3.26,
      variableIndexed: 3.26,
    })
    expect(defaultRateForType('fixed', 5.1)).toBe(DEFAULT_RATES_BY_TYPE.fixed)
    expect(defaultRateForType('variableIndexed5y', 5.1)).toBe(
      DEFAULT_RATES_BY_TYPE.variableIndexed5y,
    )
    expect(defaultRateForType('fixed', 5.1, { fixed: 5.25 })).toBe(5.25)
    // Invalid live values fall back to the official table.
    expect(defaultRateForType('fixed', 5.1, { fixed: 0 })).toBe(4.78)
    expect(defaultRateForType('fixed', 5.1, { fixed: 100 })).toBe(4.78)
    // Presets without a live prime fall back to the same default table.
    const baked = allocatePreset('basket4', 1_000_000, null)
    expect(baked.map((entry) => entry.rate)).toEqual([
      FALLBACK_PRIME_RATE,
      DEFAULT_RATES_BY_TYPE.fixed,
      DEFAULT_RATES_BY_TYPE.variableIndexed5y,
    ])
  })
})

describe('LTV assessment', () => {
  it('flags financing above the purpose limit and computes the max loan', () => {
    const warning = assessLtv(600_001, 1_000_000, 0, 'investment')
    expect(warning).not.toBeNull()
    expect(warning!.percentRounded).toBe(60)
    expect(warning!.percent).toBeCloseTo(60.0001, 2)
    expect(warning!.maxLoan).toBe(500_000)
  })

  it('floors maxLoan to whole shekels, not thousands', () => {
    // Legacy behavior: 1,000,500 at 50% gives 500,250, not 500,000.
    const warning = assessLtv(600_000, 1_000_500, 0, 'investment')
    expect(warning).not.toBeNull()
    expect(warning!.maxLoan).toBe(500_250)
    expect(assessLtv(600_000, 1_000_501, 0, 'investment')!.maxLoan).toBe(500_250)
  })

  it('respects the +0.01 tolerance and effective-value fallback', () => {
    expect(assessLtv(750_005, 1_000_000, 0, 'first')).toBeNull() // 75.0005 ≤ 75.01
    expect(assessLtv(750_200, 1_000_000, 0, 'first')).not.toBeNull()
    // No property value: effective value = loan + capital = 1M → 85% exceeds 75%.
    expect(assessLtv(850_000, 0, 150_000, 'first')).not.toBeNull()
  })

  it('skips entirely without property and capital', () => {
    expect(assessLtv(100_000, 0, 0, 'first')).toBeNull()
  })

  it('omits the warning for values too small to be a real home', () => {
    // Otherwise the ratio would show absurd percents like 6,666,667%.
    expect(assessLtv(1_000_000, 15, 0, 'first')).toBeNull()
    expect(assessLtv(600_000, 99_999, 0, 'investment')).toBeNull()
    expect(assessLtv(600_000, 100_000, 0, 'investment')).not.toBeNull()
  })
})

describe('capital note thresholds', () => {
  it('bad under required, good at required+15, neutral between', () => {
    expect(assessCapital(200_000, 1_000_000, 800_000, 'first')?.state).toBe('bad')
    expect(assessCapital(300_000, 1_000_000, 700_000, 'first')?.state).toBe('neutral')
    expect(assessCapital(400_000, 1_000_000, 600_000, 'first')?.state).toBe('good')
    expect(assessCapital(0, 1_000_000, 1_000_000, 'first')).toBeNull()
  })

  it('omits the note for values too small to be a real home', () => {
    // Otherwise the share shows absurd percents like 3333%.
    expect(assessCapital(500, 15, 0, 'first')).toBeNull()
    expect(assessCapital(40_000, 99_999, 0, 'first')).toBeNull()
    expect(assessCapital(40_000, 100_000, 0, 'first')).not.toBeNull()
  })
})

describe('suggestedCapital (required initial הון עצמי)', () => {
  it('is the purpose financing gap of the effective value', () => {
    // first = 75% finance → 25% of 1.5M = 375k.
    expect(suggestedCapital(1_500_000, 0, 0, 'first')).toBe(375_000)
    // upgrade = 70% → 30%.
    expect(suggestedCapital(1_000_000, 0, 0, 'upgrade')).toBe(300_000)
    // investment = 50% → 50%.
    expect(suggestedCapital(1_000_000, 0, 0, 'investment')).toBe(500_000)
  })

  it('uses loan + capital when property is unknown and rounds up to 500', () => {
    // effective = loan + capital.
    expect(suggestedCapital(0, 800_000, 200_000, 'first')).toBe(250_000)
    // Non-multiple of 500 rounds UP.
    expect(suggestedCapital(1_500_001, 0, 0, 'first')).toBe(375_500)
    expect(suggestedCapital(0, 0, 0, 'first')).toBeNull()
    // No value basis → no suggestion; modest values still hint (rounded to 500).
    expect(suggestedCapital(15, 0, 0, 'first')).toBe(500)
  })
})

describe('suggestedPropertyValue (min שווי הנכס per purpose limit + min equity)', () => {
  it('is the largest value the loan stays within the financing limit for', () => {
    // first = 75% → 1M / 0.75 = 1,333,333… rounds UP to 500.
    expect(suggestedPropertyValue(1_000_000, 'first')).toBe(1_333_500)
    // upgrade = 70% → 1M / 0.7 = 1,428,571…
    expect(suggestedPropertyValue(1_000_000, 'upgrade')).toBe(1_429_000)
    // investment = 50% → exactly 2M.
    expect(suggestedPropertyValue(1_000_000, 'investment')).toBe(2_000_000)
    // Exact multiple of the limit needs no rounding.
    expect(suggestedPropertyValue(750_000, 'first')).toBe(1_000_000)
  })

  it('is bounded below by the mandatory ₪100k minimum equity', () => {
    // ₪100k loan: 75% financing alone implies 133,333, but value ≥ loan +
    // 100,000 dominates → at least a ₪200k home.
    expect(suggestedPropertyValue(100_000, 'first')).toBe(200_000)
    // 400k loan: financing floor 533,333 beats the 500,000 equity floor.
    expect(suggestedPropertyValue(400_000, 'first')).toBe(533_500)
  })

  it('is null without a meaningful mortgage (no 500 placeholders)', () => {
    expect(suggestedPropertyValue(0, 'first')).toBeNull()
    expect(suggestedPropertyValue(1, 'first')).toBeNull()
    expect(suggestedPropertyValue(99_999, 'first')).toBeNull()
  })
})

describe('computePurchaseTax (מס רכישה progressive brackets)', () => {
  it('first home: 0% up to 1,978,745, then 3.5% / 5% / 8% / 10%', () => {
    expect(computePurchaseTax(1_500_000, 'first')).toBe(0)
    expect(computePurchaseTax(1_978_745, 'first')).toBe(0)
    expect(computePurchaseTax(2_000_000, 'first')).toBeCloseTo(0.035 * (2_000_000 - 1_978_745), 2)
    expect(computePurchaseTax(3_000_000, 'first')).toBeCloseTo(
      0.035 * (2_347_040 - 1_978_745) + 0.05 * (3_000_000 - 2_347_040),
      2,
    )
    expect(computePurchaseTax(7_000_000, 'first')).toBeCloseTo(
      0.035 * (2_347_040 - 1_978_745) +
        0.05 * (6_055_070 - 2_347_040) +
        0.08 * (7_000_000 - 6_055_070),
      2,
    )
    expect(computePurchaseTax(25_000_000, 'first')).toBeCloseTo(
      0.035 * (2_347_040 - 1_978_745) +
        0.05 * (6_055_070 - 2_347_040) +
        0.08 * (20_183_565 - 6_055_070) +
        0.1 * (25_000_000 - 20_183_565),
      2,
    )
  })

  it('second home: 8% from the first shekel, 10% above 6,055,070', () => {
    expect(computePurchaseTax(1_500_000, 'investment')).toBe(120_000)
    expect(computePurchaseTax(6_055_070, 'investment')).toBeCloseTo(0.08 * 6_055_070, 2)
    expect(computePurchaseTax(7_000_000, 'investment')).toBeCloseTo(
      0.08 * 6_055_070 + 0.1 * (7_000_000 - 6_055_070),
      2,
    )
  })

  it('upgrade (משפר דיור) is taxed like a first home', () => {
    expect(computePurchaseTax(2_000_000, 'upgrade')).toBe(computePurchaseTax(2_000_000, 'first'))
    expect(computePurchaseTax(9_000_000, 'upgrade')).toBe(computePurchaseTax(9_000_000, 'first'))
  })
})

describe('purchaseTaxBreakdown (מס רכישה ladder)', () => {
  it('quotes each band with the value part in it; unreached bands stay empty', () => {
    // 2,000,000 first home: each reached row carries the part of THIS value
    // landing in its band (the 3.5% band holds 21,255 of it, not the whole
    // 368,295 band) and the tax on that part; the 3.5% band the value falls
    // into is flagged current. The 5/8/10% bands are unreached, so the
    // display dashes them out.
    const breakdown = purchaseTaxBreakdown(2_000_000, 'first')!
    expect(breakdown.rows.map((row) => [row.rate, row.from, row.to])).toEqual([
      [0, 0, 1_978_745],
      [3.5, 1_978_745, 2_347_040],
      [5, 2_347_040, 6_055_070],
      [8, 6_055_070, 20_183_565],
      [10, 20_183_565, Infinity],
    ])
    expect(breakdown.rows.map((row) => row.taxable)).toEqual([
      1_978_745,
      // Only 21,255 of the 2,000,000 lands above the exemption cap.
      21_255,
      0,
      0,
      0,
    ])
    expect(breakdown.rows.map((row) => row.taxDisplay)).toEqual([
      0, 744, 0, 0, 0,
    ])
    expect(breakdown.rows.map((row) => row.isCurrent)).toEqual([
      false, true, false, false, false,
    ])
    // The value reaches the 0% and 3.5% bands only; the rest stay unfilled.
    expect(breakdown.rows.map((row) => row.reached)).toEqual([
      true, true, false, false, false,
    ])
    // The total quotes the exact tax for THIS value: 3.5% × 21,255 = 743.925,
    // displayed to the whole shekel as 744.
    expect(breakdown.estimate).toBeCloseTo(743.925, 6)
  })

  it('20,000,000 first home: rows are the value parts, summing to the exact tax', () => {
    // Reported mismatch, fixed: the 8% row quoted the whole 14,128,495 band
    // (tax 1,130,280) instead of the 13,944,930 of this value (tax
    // 1,115,594.4), and the 10% band holds nothing of this value.
    const breakdown = purchaseTaxBreakdown(20_000_000, 'first')!
    expect(breakdown.rows.map((row) => [row.rate, row.taxable, row.taxDisplay])).toEqual([
      [0, 1_978_745, 0],
      [3.5, 368_295, 12_890],
      [5, 3_708_030, 185_402],
      [8, 13_944_930, 1_115_594],
      // The value stops 183,565 short of the 10% band: unreached, dashed.
      [10, 0, 0],
    ])
    expect(breakdown.rows.map((row) => row.reached)).toEqual([
      true, true, true, true, false,
    ])
    expect(breakdown.rows[3].isCurrent).toBe(true)
    // The reached rows reconstruct the exact tax: 12,890.325 + 185,401.5 +
    // 1,115,594.4 = 1,313,886.225, and the estimate carries it unrounded.
    const exact = breakdown.rows.reduce((sum, row) => sum + row.tax, 0)
    expect(exact).toBeCloseTo(1_313_886.225, 2)
    expect(exact).toBeCloseTo(computePurchaseTax(20_000_000, 'first'), 2)
    expect(breakdown.estimate).toBeCloseTo(1_313_886.225, 2)
  })

  it('estimate is the closing-cost figure for every value, one current band', () => {
    for (const [value, purpose] of [
      [2_000_000, 'first'],
      [3_000_000, 'first'],
      [7_000_000, 'first'],
      [25_000_000, 'first'],
      [1_978_745, 'first'],
      [1_500_000, 'first'],
      [999, 'first'],
      [100_000, 'first'],
      [123_456, 'upgrade'],
      [1_500_000, 'investment'],
      [7_000_000, 'investment'],
    ] as const) {
      const breakdown = purchaseTaxBreakdown(value, purpose)!
      // The estimate is exactly the figure the summary 💡 line shows.
      expect(breakdown.estimate, `${value}-${purpose}`).toBe(
        estimateClosingCosts(value, 0, 0, purpose)!.purchaseTax,
      )
      // Exactly one band is current, and it is the last one starting below.
      expect(breakdown.rows.filter((row) => row.isCurrent), `${value}-${purpose}`).toHaveLength(1)
      const current = breakdown.rows.findIndex((row) => row.isCurrent)
      expect(current, `${value}-${purpose}`).toBe(
        breakdown.rows.map((row) => value > row.from).lastIndexOf(true),
      )
      // The reached flag mirrors it: everything up to (and including) the
      // current band is reached, everything above is not.
      expect(breakdown.rows.map((row) => row.reached), `${value}-${purpose}`).toEqual(
        breakdown.rows.map((_, index) => index <= current),
      )
      // The rows are the value's parts: they always sum to the exact tax.
      expect(
        breakdown.rows.reduce((sum, row) => sum + row.tax, 0),
        `${value}-${purpose}`,
      ).toBeCloseTo(computePurchaseTax(value, purpose), 2)
    }
  })

  it('3,000,000 first home: five bands, the 5% one current', () => {
    const breakdown = purchaseTaxBreakdown(3_000_000, 'first')!
    expect(breakdown.rows.map((row) => [row.rate, row.taxable, row.taxDisplay])).toEqual([
      [0, 1_978_745, 0],
      [3.5, 368_295, 12_890],
      // The 5% band holds 652,960 of this value (not the whole 3,708,030).
      [5, 652_960, 32_648],
      [8, 0, 0],
      [10, 0, 0],
    ])
    expect(breakdown.rows.findIndex((row) => row.isCurrent)).toBe(2)
    expect(breakdown.rows.map((row) => row.reached)).toEqual([true, true, true, false, false])
    // 12,890.325 + 32,648 = 45,538.325, quoted exact.
    expect(breakdown.estimate).toBeCloseTo(45_538.325, 6)
  })

  it('the open-ended top band shows the value part that lands in it', () => {
    const breakdown = purchaseTaxBreakdown(7_000_000, 'investment')!
    // 8% up to 6,055,070, then the open-ended 10% band: it holds 944,930.
    // 8% of 6,055,070 = 484,405.6 → 484,406; 10% of 944,930 = 94,493.
    expect(breakdown.rows.map((row) => [row.rate, row.taxable, row.taxDisplay])).toEqual([
      [8, 6_055_070, 484_406],
      [10, 944_930, 94_493],
    ])
    expect(breakdown.rows[1].isCurrent).toBe(true)
    expect(breakdown.rows[1].reached).toBe(true)
    expect(breakdown.estimate).toBe(
      estimateClosingCosts(7_000_000, 0, 0, 'investment')!.purchaseTax,
    )
  })

  it('below the exemption cap: no tax, the 0% band current', () => {
    const breakdown = purchaseTaxBreakdown(1_978_745, 'first')!
    expect(breakdown.rows[0]).toMatchObject({
      rate: 0,
      taxable: 1_978_745,
      isCurrent: true,
    })
    expect(breakdown.estimate).toBe(0)
  })

  it('is null without a positive value', () => {
    expect(purchaseTaxBreakdown(0, 'first')).toBeNull()
    expect(purchaseTaxBreakdown(-5, 'first')).toBeNull()
  })
})

describe('estimateClosingCosts (side costs + purchase tax)', () => {
  it('first home below the exemption: side costs only, no purchase tax', () => {
    const est = estimateClosingCosts(1_500_000, 0, 0, 'first')!
    expect(est.sideCosts).toBe(22_500)
    expect(est.purchaseTax).toBe(0)
    expect(est.total).toBe(22_500)
    expect(est.sideCostsPercent).toBe(1.5)
    expect(est.purchaseTaxPercent).toBe(0)
    // Uses loan + capital when property is unknown.
    expect(estimateClosingCosts(0, 800_000, 200_000, 'first')!.sideCosts).toBe(15_000)
    expect(estimateClosingCosts(0, 0, 0, 'first')).toBeNull()
  })

  it('first home above the exemption pays the progressive brackets', () => {
    const est = estimateClosingCosts(3_000_000, 0, 0, 'first')!
    // The tax is exact - a legal figure, not rounded to the ₪500 grid.
    const expected = 0.035 * (2_347_040 - 1_978_745) + 0.05 * (3_000_000 - 2_347_040)
    expect(est.purchaseTax).toBeCloseTo(expected, 6)
    expect(est.total).toBe(est.sideCosts + est.purchaseTax)
  })

  it('home improver is taxed like a first home', () => {
    expect(estimateClosingCosts(1_500_000, 0, 0, 'upgrade')!.purchaseTax).toBe(0)
  })

  it('second home: 8% from the first shekel, 10% above 6,055,070', () => {
    const est = estimateClosingCosts(1_500_000, 0, 0, 'investment')!
    expect(est.sideCosts).toBe(22_500)
    expect(est.purchaseTax).toBe(120_000)
    expect(est.total).toBe(142_500)
    expect(est.purchaseTaxPercent).toBeCloseTo(8, 1)
    const big = estimateClosingCosts(7_000_000, 0, 0, 'investment')!
    const expected = 0.08 * 6_055_070 + 0.1 * (7_000_000 - 6_055_070)
    expect(big.purchaseTax).toBeCloseTo(expected, 6)
    // Effective rate from the same tax - no rounding distortion.
    expect(big.purchaseTaxPercent).toBeCloseTo((expected / 7_000_000) * 100, 1)
  })

  it('estimates any positive value - small values no longer vanish', () => {
    expect(estimateClosingCosts(15, 0, 0, 'first')).not.toBeNull()
    // 99,999: purchase tax 0 (inside the first-home exemption), side costs 1.5% → 1,500.
    const small = estimateClosingCosts(99_999, 0, 0, 'first')!
    expect(small.purchaseTax).toBe(0)
    expect(small.sideCosts).toBe(1_500)
    expect(estimateClosingCosts(100_000, 0, 0, 'investment')!.purchaseTax).toBe(8_000)
    // Loan + capital fallback: 70,000 → side costs 1,050 ceiled to ₪500 = 1,500, first-home tax 0.
    const fallback = estimateClosingCosts(0, 50_000, 20_000, 'first')!
    expect(fallback.sideCosts).toBe(1_500)
    expect(fallback.purchaseTax).toBe(0)
    expect(estimateClosingCosts(0, 0, 0, 'first')).toBeNull()
  })
})

describe('DTI assessment', () => {
  it('suggests rounded minimum income and capped shortfall', () => {
    expect(suggestedMinimumIncome(5_000)).toBe(10_000)
    // Non-round payment must round UP to the 500-step (legacy formula).
    expect(suggestedMinimumIncome(5_067)).toBe(10_500)
    const warning = assessDti(5_000, 9_000)!
    expect(warning.minIncome).toBe(10_000)
    expect(warning.shortfallPercent).toBe(10)
  })

  it('passes at exactly 50% and ignores missing income', () => {
    expect(assessDti(5_000, 10_000)).toBeNull()
    expect(assessDti(5_000, 0)).toBeNull()
  })

  it('caps the shortfall display at 99%', () => {
    expect(assessDti(10_000, 1)!.shortfallPercent).toBe(99)
  })
})

describe('paybackRatio and aggregate rate/payout helpers', () => {
  it('exposes the guide-verified payback ratio for a Prime-style track', () => {
    // 105,000 / 10yr / 1.2% → total ≈ 111,478.40, ratio ≈ 1.0617 (guide fixture).
    const result = computeTrackResult({
      principal: 105_000,
      years: 10,
      annualRatePercent: 1.2,
      type: 'fixed',
      method: 'spitzer',
    })!
    expect(result!.totalPaid).toBeCloseTo(111_478.4, 0)
    expect(result!.paybackRatio).toBeCloseTo(1.0617, 3)
    // Self-consistency: ratio is total paid ÷ nominal principal.
    expect(result!.paybackRatio).toBeCloseTo(result!.totalPaid / result!.principal, 10)
  })

  it('carries the annual rate through to the result', () => {
    const result = computeTrackResult({
      principal: 100_000,
      years: 10,
      annualRatePercent: 3.25,
      type: 'fixedIndexed',
      method: 'spitzer',
    })!
    expect(result!.annualRatePercent).toBe(3.25)
  })

  it('averages rates unweighted and weighted by loan amount', () => {
    const small = computeTrackResult({
      principal: 10_000,
      years: 10,
      annualRatePercent: 1,
      type: 'fixed',
      method: 'spitzer',
    })!
    const large = computeTrackResult({
      principal: 300_000,
      years: 10,
      annualRatePercent: 3,
      type: 'fixed',
      method: 'spitzer',
    })!
    // Unweighted: (1 + 3) / 2 = 2% - misrepresents the blended cost.
    expect(averageInterestRate([small, large])).toBeCloseTo(2, 10)
    // Weighted: (10k·1 + 300k·3) / 310k = 2.94%
    expect(calculateWeightedAvgInterestRate([small, large])).toBeCloseTo(910 / 310, 10)
  })

  it('averages payback ratios across entered tracks', () => {
    const a = computeTrackResult({
      principal: 105_000,
      years: 10,
      annualRatePercent: 1.2,
      type: 'fixed',
      method: 'spitzer',
    })!
    const b = computeTrackResult({
      principal: 146_000,
      years: 10,
      annualRatePercent: 2.7,
      type: 'fixed',
      method: 'spitzer',
    })!
    const expected = (a.paybackRatio + b.paybackRatio) / 2
    expect(averagePaybackRatio([a, b])).toBeCloseTo(expected, 10)
    // Guide fixture: 105k/10yr/1.2% → 1.0617 and 146k/10yr/2.7% → 1.1422.
    expect(a.paybackRatio).toBeCloseTo(1.0617, 2)
    expect(b.paybackRatio).toBeCloseTo(1.1422, 2)
  })

  it('returns 0 for an empty set', () => {
    expect(averageInterestRate([])).toBe(0)
    expect(calculateWeightedAvgInterestRate([])).toBe(0)
    expect(averagePaybackRatio([])).toBe(0)
  })
})

describe('derived results-card metrics (replace total-loan card)', () => {
  const a = computeTrackResult({
    principal: 600_000,
    years: 20,
    annualRatePercent: 4.5,
    type: 'fixed',
    method: 'spitzer',
  })!
  const b = computeTrackResult({
    principal: 400_000,
    years: 20,
    annualRatePercent: 4.5,
    type: 'fixed',
    method: 'spitzer',
  })!
  const rows = combineSchedules([a, b])
  const totals = sumTotals([a, b])
  const totalLoan = 1_000_000

  it('balance after 5 years comes from the combined schedule', () => {
    const row5 = rows.find((row) => row.year === 5)
    expect(row5).toBeDefined()
    expect(row5!.closing).toBeGreaterThan(0)
    expect(row5!.closing).toBeLessThan(totalLoan)
    // Sanity: debt shrinks monotonically year over year.
    for (let index = 1; index < rows.length; index++) {
      expect(rows[index].closing).toBeLessThanOrEqual(rows[index - 1].closing + 1)
    }
  })

  it('average monthly payment sits between first and highest payment', () => {
    const avgMonthly = totals.totalPaid / (20 * 12)
    expect(avgMonthly).toBeGreaterThan(0)
    expect(avgMonthly).toBeGreaterThanOrEqual(totals.firstPayment - 1)
    expect(avgMonthly).toBeLessThanOrEqual(totals.highestPayment + 1)
  })

  it('first-payment interest share is the dominant annuity component', () => {
    const firstInterest = rows[0].interest / 12
    const share = (firstInterest / totals.firstPayment) * 100
    expect(share).toBeGreaterThan(50)
    expect(share).toBeLessThan(100)
  })

  it('overpay percent matches the payback identity', () => {
    const overpay = (totals.totalInterest / totalLoan) * 100
    expect(overpay).toBeCloseTo((totals.totalPaid / totalLoan - 1) * 100, 6)
    expect(overpay).toBeGreaterThan(0)
  })
})

describe('effectiveAnnualRatePercent', () => {
  it('is ≥ nominal and ≈0.09pp higher at 4.5% monthly compounding', () => {
    const eff = effectiveAnnualRatePercent(4.5)
    expect(eff).toBeGreaterThan(4.5)
    expect(eff).toBeCloseTo(4.5938, 2)
  })

  it('returns 0 for zero, negatives and non-finite', () => {
    expect(effectiveAnnualRatePercent(0)).toBe(0)
    expect(effectiveAnnualRatePercent(-1)).toBe(0)
    expect(effectiveAnnualRatePercent(Number.NaN)).toBe(0)
  })
})

describe('monthly schedule rows (monthly view)', () => {
  it('records one row per payment month, matching the yearly totals', () => {
    const result = computeTrackResult({
      principal: 100_000,
      years: 1,
      annualRatePercent: 10,
      type: 'fixed',
      method: 'spitzer',
    })!
    expect(result.monthlyRows).toHaveLength(12)
    // First monthly payment is the classic annuity payment.
    expect(result.monthlyRows[0].paid).toBeCloseTo(result.firstPayment, 6)
    // Monthly principal + interest sum to the yearly row figures.
    expect(round2(result.monthlyRows.reduce((sum, row) => sum + row.principal, 0))).toBe(
      round2(result.yearlyRows[0].principal),
    )
    expect(round2(result.monthlyRows.reduce((sum, row) => sum + row.interest, 0))).toBe(
      round2(result.yearlyRows[0].interest),
    )
    // Month labels cycle 1-12 within the year, and the balance closes at 0.
    expect(result.monthlyRows.map((row) => row.month)).toEqual(
      Array.from({ length: 12 }, (_, index) => index + 1),
    )
    expect(result.monthlyRows[11].closing).toBeCloseTo(0, 4)
  })
})

describe('combineMonthlySchedules (monthly view)', () => {
  it('merges per-track monthly rows into a single monthly schedule', () => {
    const long = computeTrackResult({
      principal: 600_000,
      years: 2,
      annualRatePercent: 4,
      type: 'fixed',
      method: 'spitzer',
    })!
    const short = computeTrackResult({
      principal: 400_000,
      years: 1,
      annualRatePercent: 4,
      type: 'fixed',
      method: 'spitzer',
    })!
    const rows = combineMonthlySchedules([long, short])
    expect(rows).toHaveLength(24)
    // Sum of monthly principal equals total principal.
    expect(rows.reduce((sum, row) => sum + row.principal, 0)).toBeCloseTo(1_000_000, 4)
    // Sum of monthly paid equals total repaid across both tracks.
    const expectedPaid = long.totalPaid + short.totalPaid
    expect(rows.reduce((sum, row) => sum + row.paid, 0)).toBeCloseTo(expectedPaid, 4)
  })

  it('returns an empty list when no tracks are given', () => {
    expect(combineMonthlySchedules([])).toEqual([])
  })
})

describe('peakPaymentYear (advisor row)', () => {
  const month = (year: number, paid: number): CombinedMonthlyRow => ({
    year,
    month: 1,
    principal: 0,
    indexation: 0,
    principalIndexation: 0,
    interest: 0,
    capitalizedInterest: 0,
    paid,
    closing: 0,
  })

  it('returns 0 for an empty series', () => {
    expect(peakPaymentYear([])).toBe(0)
  })

  it('keeps the first year when the payment never changes', () => {
    const rows = [month(1, 5_000), month(1, 5_000), month(2, 5_000), month(2, 5_000)]
    expect(peakPaymentYear(rows)).toBe(1)
  })

  it('reports the last year for a payment that rises every month', () => {
    const rows = [month(1, 4_000), month(1, 4_100), month(2, 4_200), month(2, 4_300)]
    expect(peakPaymentYear(rows)).toBe(2)
  })

  it('finds a peak in the middle of the term', () => {
    const rows = [month(1, 10), month(2, 20), month(3, 5)]
    expect(peakPaymentYear(rows)).toBe(2)
  })

  it('keeps the earliest of two equal peaks', () => {
    const rows = [month(1, 10), month(2, 99), month(3, 99)]
    expect(peakPaymentYear(rows)).toBe(2)
  })

  it('ignores float drift in a constant payment', () => {
    // A real fixed-track schedule drifts by ~1e-9 shekels over 30 years; that
    // must not read as the payment peaking in the final year.
    const rows = [month(1, 5_062.256908243979), month(30, 5_062.256908244686)]
    expect(peakPaymentYear(rows)).toBe(1)
  })

  it('still reports a tiny but real rise', () => {
    const rows = [month(1, 5_000), month(2, 5_000.001)]
    expect(peakPaymentYear(rows)).toBe(2)
  })

  it('peaks in the final year for a CPI-indexed track', () => {
    const indexed = computeTrackResult({
      principal: 500_000,
      years: 10,
      annualRatePercent: 3,
      type: 'fixedIndexed',
      method: 'spitzer',
      annualInflation: 0.03,
    })!
    const rows = combineMonthlySchedules([indexed])
    // Indexation raises the balance (and so the payment) every month, so the
    // final month is the peak - the year the highest-payment card points at.
    expect(peakPaymentYear(rows)).toBe(10)
  })

  it('peaks in year 1 for a non-indexed mix', () => {
    const fixed = computeTrackResult({
      principal: 500_000,
      years: 10,
      annualRatePercent: 4,
      type: 'fixed',
      method: 'spitzer',
    })!
    expect(peakPaymentYear(combineMonthlySchedules([fixed]))).toBe(1)
  })
})

describe('buildTrackScheduleRows (per-track schedule with payback ratio)', () => {
  it('stamps the flat lifetime payback ratio on every row', () => {
    const result = computeTrackResult({
      principal: 105_000,
      years: 10,
      annualRatePercent: 1.2,
      type: 'fixed',
      method: 'spitzer',
    })!
    const rows = buildTrackScheduleRows(result)
    expect(rows).toHaveLength(10)
    // Every row carries the same lifetime ratio - first and last identical.
    expect(rows.every((row) => row.paybackRatio === result.paybackRatio)).toBe(true)
    expect(rows[0].paybackRatio).toBeCloseTo(result.paybackRatio, 10)
    expect(rows[9].paybackRatio).toBeCloseTo(result.paybackRatio, 10)
    // Each row's principal + interest + balance mirror the source yearlyRows,
    // and the annual payment column carries the year's total paid.
    expect(rows[0].balance).toBeCloseTo(result.yearlyRows[0].closing, 6)
    expect(rows[4].principal).toBeCloseTo(result.yearlyRows[4].principal, 6)
    expect(rows[4].interest).toBeCloseTo(result.yearlyRows[4].interest, 6)
    expect(rows[4].paid).toBeCloseTo(result.yearlyRows[4].paid, 6)
  })
})

describe('combined schedule', () => {
  it('merges per-track years, filtering exhausted tracks', () => {
    const long = computeTrackResult({
      principal: 600_000,
      years: 2,
      annualRatePercent: 4,
      type: 'fixed',
      method: 'spitzer',
    })!
    const short = computeTrackResult({
      principal: 400_000,
      years: 1,
      annualRatePercent: 4,
      type: 'fixed',
      method: 'spitzer',
    })!
    const rows = combineSchedules([long, short])
    expect(rows).toHaveLength(2)
    expect(rows[0].opening).toBeCloseTo(1_000_000, 6)
    // Year 2 only the long track contributes.
    expect(rows[1].opening).toBeCloseTo(long.yearlyRows[0].closing, 6)
  })

  it('derived metrics: balance after 5y, avg payment, interest share, overpay %', () => {
    const a = computeTrackResult({
      principal: 600_000,
      years: 20,
      annualRatePercent: 4.5,
      type: 'fixed',
      method: 'spitzer',
    })!
    const b = computeTrackResult({
      principal: 400_000,
      years: 20,
      annualRatePercent: 4.5,
      type: 'fixed',
      method: 'spitzer',
    })!
    const rows = combineSchedules([a, b])
    const totals = sumTotals([a, b])
    const totalLoan = 1_000_000

    // Balance after 5 years comes straight from the combined schedule.
    const row5 = rows.find((row) => row.year === 5)
    expect(row5).toBeDefined()
    expect(row5!.closing).toBeGreaterThan(0)
    expect(row5!.closing).toBeLessThan(totalLoan)

    // Average monthly payment = totalPaid / (years * 12).
    const avgMonthly = totals.totalPaid / (20 * 12)
    expect(avgMonthly).toBeGreaterThan(0)
    // Between first and highest (Spitzer flat: equal to first payment).
    expect(avgMonthly).toBeGreaterThanOrEqual(totals.firstPayment - 1)
    expect(avgMonthly).toBeLessThanOrEqual(totals.highestPayment + 1)

    // Interest share of the first payment: for an annuity at 4.5%/20y it is
    // high (most of the early payment is interest) but below 100%.
    const firstInterest = rows[0].interest / 12
    const share = (firstInterest / totals.firstPayment) * 100
    expect(share).toBeGreaterThan(50)
    expect(share).toBeLessThan(100)

    // Overpay percent: total interest / loan * 100, and must match the
    // payback-ratio identity (totalPaid = loan + interest).
    const overpay = (totals.totalInterest / totalLoan) * 100
    expect(overpay).toBeCloseTo((totals.totalPaid / totalLoan - 1) * 100, 6)
    expect(overpay).toBeGreaterThan(0)
  })
})

describe('firstPaymentWithRateBump', () => {
  const prime1M = computeTrackResult({
    principal: 1_000_000,
    years: 30,
    annualRatePercent: 5.75,
    type: 'prime',
    method: 'spitzer',
  })!
  const fixed500k = computeTrackResult({
    principal: 500_000,
    years: 30,
    annualRatePercent: 4.5,
    type: 'fixed',
    method: 'spitzer',
  })!

  it('leaves a fixed-only mix unchanged', () => {
    expect(firstPaymentWithRateBump([fixed500k], 1)).toBeCloseTo(fixed500k.firstPayment, 6)
  })

  it('reprices a prime track at rate +1 (golden: 5.75% → 6.75%)', () => {
    // P·r/(1-(1+r)^-360) at 6.75%/yr on 1M → 6485.98
    expect(firstPaymentWithRateBump([prime1M], 1)).toBeCloseTo(6485.98, 1)
    expect(firstPaymentWithRateBump([prime1M], 1)).toBeGreaterThan(prime1M.firstPayment)
  })

  it('reprices a prime track at rate −1 (golden: 5.75% → 4.75%)', () => {
    // P·r/(1-(1+r)^-360) at 4.75%/yr on 1M → 5216.47
    expect(firstPaymentWithRateBump([prime1M], -1)).toBeCloseTo(5216.47, 1)
    expect(firstPaymentWithRateBump([prime1M], -1)).toBeLessThan(prime1M.firstPayment)
  })

  it('a fixed track absorbs a negative bump untouched', () => {
    expect(firstPaymentWithRateBump([fixed500k], -1)).toBeCloseTo(fixed500k.firstPayment, 6)
  })

  it('bumps only the variable track in a mixed portfolio', () => {
    // 5835.73 (prime @ 6.75%) + 2533.43 (fixed @ 4.5% untouched)
    expect(firstPaymentWithRateBump([prime1M, fixed500k], 1)).toBeCloseTo(6485.98 + 2533.43, 1)
  })

  it('returns 0 for an empty mix', () => {
    expect(firstPaymentWithRateBump([], 1)).toBe(0)
  })
})

describe('first5yInterestShare and paymentPer100k', () => {
  it('aggregates the first five years of interest share across tracks', () => {
    const long = computeTrackResult({
      principal: 600_000,
      years: 10,
      annualRatePercent: 4,
      type: 'fixed',
      method: 'spitzer',
    })!
    const short = computeTrackResult({
      principal: 400_000,
      years: 3,
      annualRatePercent: 4,
      type: 'fixed',
      method: 'spitzer',
    })!
    // Manual aggregate over both schedules' first five years.
    let interest = 0
    let paid = 0
    for (const result of [long, short]) {
      for (const row of result.yearlyRows) {
        if (row.year > 5) break
        interest += row.interest
        paid += row.paid
      }
    }
    expect(first5yInterestShare([long, short])).toBeCloseTo((interest / paid) * 100, 6)
    // Annuity: interest-heavy but a 10y term amortizes fast, so the 5-year
    // share sits well under half (measured ≈26% at 4%/10y).
    expect(first5yInterestShare([long])).toBeGreaterThan(20)
    expect(first5yInterestShare([long])).toBeLessThan(100)
  })

  it('returns 0 interest share with no rows', () => {
    expect(first5yInterestShare([])).toBe(0)
  })

  it('normalizes the first payment per ₪100k borrowed', () => {
    const track = computeTrackResult({
      principal: 250_000,
      years: 30,
      annualRatePercent: 5.75,
      type: 'fixed',
      method: 'spitzer',
    })!
    // 5835.73 payment on 250k → 2334.29 per ₪100k (2.5 units of 100k).
    expect(paymentPer100k([track])).toBeCloseTo((track.firstPayment / 250_000) * 100_000, 6)
    expect(paymentPer100k([])).toBe(0)
  })
})

describe('estimateTransactionCosts', () => {
  it('computes realtor + lawyer + appraiser with VAT on a 1M property', () => {
    // Realtor 2% = 20,000 → 23,600 with VAT.
    // Lawyer max(1% = 10,000, floor 6,000) = 10,000 → 11,800 with VAT.
    // Appraiser flat 3,000 → 3,540 with VAT. Total 38,940.
    const costs = estimateTransactionCosts(1_000_000, 2, 1, 3_000)!
    expect(costs.realtorPreVat).toBe(20_000)
    expect(costs.realtor).toBeCloseTo(23_600, 6)
    expect(costs.lawyerPreVat).toBe(10_000)
    expect(costs.lawyer).toBeCloseTo(11_800, 6)
    expect(costs.appraiserPreVat).toBe(3_000)
    expect(costs.appraiser).toBeCloseTo(3_540, 6)
    expect(costs.total).toBeCloseTo(38_940, 6)
  })

  it('applies the lawyer minimum when the percent-based fee is smaller', () => {
    // 1.5% of 600k = 9,000 beats the floor... use a small property so max()
    // picks the 6,000 floor: 1% of 400k = 4,000 < 6,000 → 6,000 → 7,080 with VAT.
    const costs = estimateTransactionCosts(400_000, 2, 1, 3_000)!
    expect(costs.lawyerPreVat).toBe(6_000)
    expect(costs.lawyer).toBeCloseTo(7_080, 6)
    // Realtor 2% of 400k = 8,000 → 9,440 with VAT; appraiser 3,000 → 3,540.
    expect(costs.total).toBeCloseTo(9_440 + 7_080 + 3_540, 6)
  })

  it('returns null for a non-positive property value', () => {
    expect(estimateTransactionCosts(0, 2, 1, 3_000)).toBeNull()
    expect(estimateTransactionCosts(-5, 2, 1, 3_000)).toBeNull()
  })

  it('zero percents mean no realtor fee and the lawyer minimum floor', () => {
    const costs = estimateTransactionCosts(500_000, 0, 0, 0)!
    expect(costs.realtorPreVat).toBe(0)
    expect(costs.realtor).toBe(0)
    expect(costs.lawyerPreVat).toBe(6_000)
    expect(costs.lawyer).toBeCloseTo(7_080, 6)
    expect(costs.appraiserPreVat).toBe(0)
    expect(costs.appraiser).toBe(0)
    expect(costs.total).toBeCloseTo(7_080, 6)
  })

  it('adds the renovation budget as-entered (VAT-inclusive) to the total', () => {
    // Renovations are a price the user plans, not a pre-VAT quote - the typed
    // amount is the cash needed, so no VAT math applies to it. 1M at the
    // defaults: 38,940 of fees + 100,000 renovations.
    const costs = estimateTransactionCosts(1_000_000, 2, 1, 3_000, 100_000)!
    expect(costs.renovations).toBe(100_000)
    expect(costs.total).toBeCloseTo(38_940 + 100_000, 6)
  })

  it('clamps a negative renovation amount and defaults to zero when omitted', () => {
    expect(estimateTransactionCosts(1_000_000, 2, 1, 3_000)!.renovations).toBe(0)
    expect(estimateTransactionCosts(1_000_000, 2, 1, 3_000, -5_000)!.renovations).toBe(0)
  })
})

describe('market-norm fee defaults', () => {
  it('prices the lawyer at 0.5 percent', () => {
    expect(DEFAULT_LAWYER_PERCENT).toBe(0.5)
  })
})

describe('totalUpfrontCash', () => {
  it('sums capital + purchase tax + transaction costs exactly, no rounding', () => {
    // Only the closing estimate's purchaseTax enters - its sideCosts item
    // (lawyer/surveyor) is already priced by the itemized fee fields, and
    // adding both charged them twice. 800,000 + 12,300 tax + 38,940 fees =
    // 851,240 exactly - every shekel traces to a shown line item.
    const closing = { total: 51_240, purchaseTax: 12_300 } as never
    const tx = { total: 38_940 } as never
    expect(totalUpfrontCash(800_000, closing, tx)).toBe(851_240)
  })

  it("ignores the closing estimate's side costs entirely", () => {
    // Same purchase tax, inflated sideCosts: the total must not move.
    const withHugeSides = { total: 200_000, purchaseTax: 12_300 } as never
    const tx = { total: 38_940 } as never
    expect(totalUpfrontCash(800_000, withHugeSides, tx)).toBe(851_240)
  })

  it('returns null only when there is no basis at all', () => {
    expect(totalUpfrontCash(0, null, null)).toBeNull()
    expect(totalUpfrontCash(0, { total: 5_000, purchaseTax: 5_000 } as never, null)).toBe(5_000)
    expect(totalUpfrontCash(0, { total: 5_000, purchaseTax: 0 } as never, null)).toBe(0)
    expect(totalUpfrontCash(0, null, { total: 7_080 } as never)).toBe(7_080)
  })

  it('treats negative required capital (surplus) as zero contribution', () => {
    // requiredCapital −5,000 + tx 7,080 = 2,080 exactly. Surplus subtracts,
    // matching suggestedCapital semantics rather than clamping silently.
    expect(totalUpfrontCash(-5_000, null, { total: 7_080 } as never)).toBe(2_080)
  })

  it('adds one-time expenses to the upfront total', () => {
    // 800,000 + 12,300 tax + 38,940 + 10,000 one-time = 861,240 exactly.
    const closing = { total: 51_240, purchaseTax: 12_300 } as never
    const tx = { total: 38_940 } as never
    expect(totalUpfrontCash(800_000, closing, tx, 10_000)).toBe(861_240)
  })

  it('one-time expenses alone keep the total visible; omitted defaults to 0', () => {
    expect(totalUpfrontCash(0, null, null, 7_000)).toBe(7_000)
    expect(totalUpfrontCash(0, null, null)).toBeNull()
  })
})

describe('suggestedMortgagePayment', () => {
  it('subtracts other monthly expenses from the 33% income recommendation', () => {
    expect(suggestedMortgagePayment(20_000, 1_000, 33)).toBe(5_600)
    expect(suggestedMortgagePayment(15_000, 0, 33)).toBe(4_950)
  })

  it('never recommends a negative mortgage payment', () => {
    expect(suggestedMortgagePayment(10_000, 4_000, 33)).toBe(0)
    expect(suggestedMortgagePayment(0, 0, 33)).toBe(0)
  })
})

describe('assessPti', () => {
  it('flags when payment exceeds the threshold and suggests ₪500-grid income', () => {
    // 6,600 / 20,000 = 33% exactly → not flagged (ceiling is inclusive).
    expect(assessPti(6_600, 20_000, 33)).toBeNull()
    // 7,000 / 20,000 = 35% > 33% → min income ceil(7000/0.33/500)*500.
    const flagged = assessPti(7_000, 20_000, 33)!
    expect(flagged.minIncome).toBe(Math.ceil(7_000 / 0.33 / 500) * 500)
    expect(flagged.thresholdPercent).toBe(33)
    expect(flagged.payment).toBe(7_000)
  })

  it('returns null for empty income or obligation', () => {
    expect(assessPti(0, 20_000, 33)).toBeNull()
    expect(assessPti(7_000, 0, 33)).toBeNull()
    expect(assessPti(-1, 20_000, 33)).toBeNull()
  })

  it('respects the adjustable threshold at its boundaries', () => {
    // At 40% ceiling, 8,000/20,000 = 40% exactly → not flagged.
    expect(assessPti(8_000, 20_000, 40)).toBeNull()
    // At 20% ceiling, 4,100/20,000 = 20.5% → flagged.
    expect(assessPti(4_100, 20_000, 20)).not.toBeNull()
  })
})

describe('suggestedMinimumIncomeForPayment', () => {
  it('mirrors suggestedMinimumIncome at the equivalent DTI threshold', () => {
    // suggestedMinimumIncome is hardwired to 50%: 6,000 payment → 12,000 income.
    expect(suggestedMinimumIncomeForPayment(6_000, 50)).toBe(12_000)
    expect(suggestedMinimumIncome(6_000)).toBe(12_000)
    // 33% ceiling: 6,600 → 20,000.
    expect(suggestedMinimumIncomeForPayment(6_600, 33)).toBe(20_000)
  })
})

describe('suggestedIncomeForAllowance', () => {
  it('suggests the income whose ceiling allowance covers the payment', () => {
    // At the default 33% ceiling: 8,716 / 0.33 = 26,412.12 → ceil to ₪500 =
    // 26,500. Typing 26,500 yields allowance ceil(26,500 × 0.33) = 8,745 ≥
    // 8,716, so the hint and the summary line agree.
    expect(suggestedIncomeForAllowance(8_716, 0)).toBe(26_500)
    // Payment plus liabilities against the ceiling: (8,716 + 2,000) / 0.33 =
    // 32,472.73 → 32,500. Typing it yields allowance 32,500 × 0.33 − 2,000 =
    // 8,725 ≥ 8,716.
    expect(suggestedIncomeForAllowance(8_716, 2_000)).toBe(32_500)
    // At a 100% ceiling the allowance is income minus liabilities, so the
    // hint degrades to the legacy payment + liabilities rule.
    expect(suggestedIncomeForAllowance(5_000, 2_000, 100)).toBe(7_000)
    // 6,000 / 0.4 = 15,000 exactly; the allowance at that income equals the
    // payment, so the verdict stays green (exceeding is a strict >).
    expect(suggestedIncomeForAllowance(6_000, 0, 40)).toBe(15_000)
  })

  it('is null without a positive payment', () => {
    expect(suggestedIncomeForAllowance(0, 0)).toBeNull()
    expect(suggestedIncomeForAllowance(-100, 500)).toBeNull()
    expect(suggestedIncomeForAllowance(Number.NaN, 0)).toBeNull()
  })

  it('treats NaN/negative liabilities as zero', () => {
    // 5,000 / 0.33 = 15,151.52 → ceil to ₪500 = 15,500.
    expect(suggestedIncomeForAllowance(5_000, Number.NaN)).toBe(15_500)
    expect(suggestedIncomeForAllowance(5_000, -2_000)).toBe(15_500)
  })

  it('round-trips with allowedMonthlyPayment (hint consistency)', () => {
    // Whatever the hint suggests, the allowance at that income must cover
    // the payment - this is the exact property the UI depends on.
    for (const [payment, liabilities, threshold] of [
      [37_664.48, 0, 33],
      [9_641, 2_000, 33],
      [5_000.01, 1_234, 33],
      [8_000, 500, 40],
    ] as const) {
      const hinted = suggestedIncomeForAllowance(payment, liabilities, threshold)
      expect(hinted).not.toBeNull()
      expect(
        paymentExceedsAllowed(payment, allowedMonthlyPayment(hinted!, liabilities, threshold)),
      ).toBe(false)
    }
  })
})

describe('allowedMonthlyPayment', () => {
  it('applies the adjustable ceiling to income minus liabilities', () => {
    // Default 33% ceiling: 15,000 × 0.33 - 2,000 = 2,950 (the mortgage plus
    // existing payments together stay within the ceiling).
    expect(allowedMonthlyPayment(15_000, 2_000)).toBe(2_950)
    // 12,340 × 0.33 = 4,072.2 - 3,000 = 1,072.2 → ceiled to the whole shekel
    // = 1,073.
    expect(allowedMonthlyPayment(12_340, 3_000)).toBe(1_073)
    // Explicit ceilings: 40% of 20,000 = 8,000; at 100% the old
    // income-minus-liabilities rule comes back unchanged.
    expect(allowedMonthlyPayment(20_000, 0, 40)).toBe(8_000)
    expect(allowedMonthlyPayment(10_000, 0, 100)).toBe(10_000)
  })

  it('never goes negative: liabilities above income clamp to 0', () => {
    expect(allowedMonthlyPayment(5_000, 7_000)).toBe(0)
  })

  it('is null without income', () => {
    expect(allowedMonthlyPayment(0, 2_000)).toBeNull()
    expect(allowedMonthlyPayment(-100, 0)).toBeNull()
    expect(allowedMonthlyPayment(Number.NaN, 0)).toBeNull()
  })

  it('treats NaN liabilities as zero', () => {
    // 10,000 × 0.33 = 3,300.
    expect(allowedMonthlyPayment(10_000, Number.NaN)).toBe(3_300)
  })
})

describe('paymentExceedsAllowed', () => {
  it('is false when the payment fits or the allowance is null', () => {
    expect(paymentExceedsAllowed(9_641, 13_000)).toBe(false)
    expect(paymentExceedsAllowed(13_000, 13_000)).toBe(false)
    expect(paymentExceedsAllowed(9_641, null)).toBe(false)
  })

  it('is true only when the payment is strictly above the allowance', () => {
    expect(paymentExceedsAllowed(13_001, 13_000)).toBe(true)
  })
})


describe('full-deferral equal-principal repayment', () => {
  it.each([0, 6, 12])('settles all debt with %i grace months', (graceMonths) => {
    const result = computeTrackResult({ principal: 120000, years: 1,
      annualRatePercent: 12, type: 'fixed', method: 'equalPrincipal',
      graceMonths, graceMode: 'fullDeferral' })!
    expect(result.monthlyRows.at(-1)!.closing).toBeCloseTo(0, 8)
    expect(result.totalPaid).toBeCloseTo(120000 + result.totalInterest, 6)
    if (graceMonths === 6) {
      expect(result.monthlyRows[6].principal).toBeCloseTo(21230.40301202, 6)
    }
  })
  it('rejects a non-finite term', () => {
    expect(computeTrackResult({ principal: 120000, years: NaN,
      annualRatePercent: 12, type: 'fixed', method: 'spitzer' })).toBeNull()
  })
})
