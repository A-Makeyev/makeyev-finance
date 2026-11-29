import { describe, expect, it } from 'vitest'
import {
  cashFlowNpv,
  computeCostMetrics,
  netCashFlows,
  type DatedCashFlow,
} from '@/features/refinance/metrics'
import { computeTrackResult } from '@/lib/amortization'

/** Monthly rate implied by an effective annual cost percentage. */
function monthlyRateOf(effectiveAnnualCostPercent: number): number {
  return Math.pow(1 + effectiveAnnualCostPercent / 100, 1 / 12) - 1
}

/** PV of the repayments at the reported rate; must equal the funded amount. */
function presentValueOfRepayments(flows: DatedCashFlow[], monthlyRate: number): number {
  return flows
    .filter((flow) => flow.amount < 0)
    .reduce((sum, flow) => sum + -flow.amount / Math.pow(1 + monthlyRate, flow.month), 0)
}

describe('computeCostMetrics', () => {
  it('prices a full balloon at exactly its monthly rate', () => {
    // 100,000 at 12% nominal (1% a month), interest-only for 11 months, then
    // 1,000 interest plus the 100,000 balloon. The IRR is exactly 1% a month,
    // so the nominal effective annual cost is 1.01^12 - 1 = 12.6825%.
    const input = {
      funding: [{ month: 0, amount: 100_000 }],
      payments: [...Array(11).fill(1_000), 101_000],
    }
    const metrics = computeCostMetrics(input)

    expect(metrics.effectiveAnnualCostPercent).toBeCloseTo(12.682503, 6)
    // Most of the money is outstanding until the balloon, so the weighted
    // repayment time sits just under the 12-month maturity.
    expect(metrics.durationMonths).toBeCloseTo(11.3676, 4)

    const flows = netCashFlows(input)
    expect(cashFlowNpv(flows, 0.01)).toBeCloseTo(0, 6)
    expect(presentValueOfRepayments(flows, 0.01)).toBeCloseTo(100_000, 4)
  })

  it('prices an equal-principal schedule at its monthly rate', () => {
    // Same loan, fully amortizing: 8,333.33 principal each month plus 1% of
    // the opening balance. Repaid sooner, so the duration is about half.
    const payments = Array.from({ length: 12 }, (_, index) => {
      const opening = 100_000 - (100_000 / 12) * index
      return 100_000 / 12 + opening * 0.01
    })
    const metrics = computeCostMetrics({
      funding: [{ month: 0, amount: 100_000 }],
      payments,
    })

    expect(metrics.effectiveAnnualCostPercent).toBeCloseTo(12.682503, 6)
    expect(metrics.durationMonths).toBeCloseTo(6.2698, 4)
  })

  it('adds an upfront fee to the effective cost without changing the schedule', () => {
    // The same 12-month schedule with a 2,000 cash fee: the borrower receives
    // 98,000 net and still repays 106,500, so the effective cost rises from
    // 12.6825% to 17.1388%. The higher discount rate weights early payments
    // more, so the duration shortens slightly.
    const payments = Array.from({ length: 12 }, (_, index) => {
      const opening = 100_000 - (100_000 / 12) * index
      return 100_000 / 12 + opening * 0.01
    })
    const input = {
      funding: [{ month: 0, amount: 100_000 }],
      payments,
      upfrontFee: 2_000,
    }
    const metrics = computeCostMetrics(input)

    expect(metrics.effectiveAnnualCostPercent).toBeCloseTo(17.138829, 6)
    expect(metrics.durationMonths).toBeCloseTo(6.2314, 4)

    const flows = netCashFlows(input)
    const monthlyRate = monthlyRateOf(metrics.effectiveAnnualCostPercent!)
    expect(cashFlowNpv(flows, monthlyRate)).toBeCloseTo(0, 6)
    // The fee is paid at month 0, so the repayments discount back to the
    // 98,000 the borrower actually nets, not the 100,000 principal.
    expect(presentValueOfRepayments(flows, monthlyRate)).toBeCloseTo(98_000, 4)
  })

  it('includes CPI indexation paid in cash in the effective cost', () => {
    // A 100,000 linked track at 12% over 24 months with 3% annual CPI. The
    // nominal payments include the indexation, so the effective cost must
    // exceed the unlinked 12.6825% rather than report the contract rate only.
    const result = computeTrackResult({
      principal: 100_000,
      years: 2,
      termMonths: 24,
      annualRatePercent: 12,
      type: 'fixedIndexed',
      method: 'equalPrincipal',
      annualInflation: 0.03,
    })!
    const input = {
      funding: [{ month: 0, amount: 100_000 }],
      payments: result.monthlyRows.map((row) => row.paid),
    }
    const metrics = computeCostMetrics(input)

    expect(metrics.effectiveAnnualCostPercent).not.toBeNull()
    expect(metrics.effectiveAnnualCostPercent!).toBeGreaterThan(12.6825)
    const flows = netCashFlows(input)
    const monthlyRate = monthlyRateOf(metrics.effectiveAnnualCostPercent!)
    expect(cashFlowNpv(flows, monthlyRate)).toBeCloseTo(0, 6)
    expect(presentValueOfRepayments(flows, monthlyRate)).toBeCloseTo(100_000, 4)
  })

  it('nets a draw against the same month payment and books the fee at month 0', () => {
    const flows = netCashFlows({
      funding: [
        { month: 1, amount: 50_000 },
        { month: 1, amount: 10_000 },
      ],
      payments: [1_000],
      upfrontFee: 500,
    })

    expect(flows).toEqual([
      { month: 0, amount: -500 },
      { month: 1, amount: 59_000 },
    ])
  })

  it('reports nothing when the rate is undefined', () => {
    // No money at all: no cost to measure.
    expect(
      computeCostMetrics({ funding: [], payments: [0, 0] }),
    ).toEqual({ effectiveAnnualCostPercent: null, durationMonths: null })

    // Received but nothing paid back: no IRR exists.
    expect(
      computeCostMetrics({ funding: [{ month: 0, amount: 1_000 }], payments: [0] }),
    ).toEqual({ effectiveAnnualCostPercent: null, durationMonths: null })

    // Paid but nothing received: also one sign only.
    expect(
      computeCostMetrics({ funding: [], payments: [1_000] }),
    ).toEqual({ effectiveAnnualCostPercent: null, durationMonths: null })
  })

  it('refuses a rate when later draws outrun payments and the flows change sign twice', () => {
    // +29,000 / -1,000 / +29,000 / -50,000: three reversals, so more than one
    // internal rate can satisfy the flows. The metric is withheld, not guessed.
    const metrics = computeCostMetrics({
      funding: [
        { month: 1, amount: 30_000 },
        { month: 3, amount: 30_000 },
      ],
      payments: [1_000, 1_000, 1_000, 50_000],
    })

    expect(metrics).toEqual({ effectiveAnnualCostPercent: null, durationMonths: null })
  })
})
