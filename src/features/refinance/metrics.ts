/**
 * Effective cost metrics for one side of the refinance comparison.
 *
 * Both metrics are derived from the side's own dated cash flows, never from a
 * second amortization model, so they reconcile to the monthly rows the page
 * already shows.
 *
 * - Effective annual cost: the internal rate of return of the dated cash
 *   flows, converted from the monthly root to a nominal annual figure with
 *   `(1 + r)^12 - 1`. The draw (or the existing balance) is money received at
 *   its own month, and every monthly payment is money paid in its month. CPI
 *   is included because the schedule pays indexation in cash, and a balloon is
 *   included because the schedule settles it in the final month.
 * - The payoff fee is always an outflow at month 0, whichever mode paid it.
 *   In cash mode the loan proceeds are the balance alone. In capitalized mode
 *   the fee is part of the principal the borrower repays with interest, so the
 *   month-0 fee keeps the proceeds comparable instead of treating the fee as
 *   borrowed money that was actually received.
 * - Duration: Macaulay duration of the repayments, in months, discounted at
 *   the effective monthly rate. The present value of the repayments equals the
 *   funded amount at that rate, so the weights sum to the money lent.
 *
 * The rate is only reported when the net cash flows change sign exactly once.
 * A plan whose later draws outrun its payments can change sign more than once,
 * which admits more than one internal rate; rather than pick one silently the
 * metric is reported as unavailable.
 */

/** One dated cash flow. Positive is money received, negative is money paid. */
export interface DatedCashFlow {
  /** 0 for the refinance date, then 1..n for each payment month. */
  month: number
  amount: number
}

export interface CostMetrics {
  /** Nominal effective annual cost in percent; null when it cannot be solved. */
  effectiveAnnualCostPercent: number | null
  /** Present-value-weighted average repayment time in months. */
  durationMonths: number | null
}

export interface CostMetricsInput {
  /** Draws, or the existing balance, as money received by the borrower. */
  funding: readonly DatedCashFlow[]
  /** Cash paid each month, in order; index 0 is payment month 1. */
  payments: readonly number[]
  /** A verified payoff fee paid at month 0, whichever mode applies it. */
  upfrontFee?: number
}

const ZERO_EPSILON = 1e-9

const NO_METRICS: CostMetrics = {
  effectiveAnnualCostPercent: null,
  durationMonths: null,
}

/** Nets same-month flows (a draw and that month's payment, the fee at 0). */
export function netCashFlows(input: CostMetricsInput): DatedCashFlow[] {
  const byMonth = new Map<number, number>()
  const add = (month: number, amount: number) => {
    byMonth.set(month, (byMonth.get(month) ?? 0) + amount)
  }
  for (const flow of input.funding) add(flow.month, flow.amount)
  if (input.upfrontFee && input.upfrontFee > 0) add(0, -input.upfrontFee)
  input.payments.forEach((paid, index) => {
    if (paid !== 0) add(index + 1, -paid)
  })
  return [...byMonth.entries()]
    .sort((left, right) => left[0] - right[0])
    .map(([month, amount]) => ({ month, amount }))
}

/** Present value of the flows at a monthly rate; the root of this is the IRR. */
export function cashFlowNpv(flows: readonly DatedCashFlow[], monthlyRate: number): number {
  let total = 0
  for (const flow of flows) {
    total += flow.amount / Math.pow(1 + monthlyRate, flow.month)
  }
  return total
}

/**
 * The monthly internal rate of return, or null when it is not defined.
 *
 * Bisection is enough because the caller only supplies flows with one sign
 * change (net received, then net paid), where NPV is monotonic in the rate.
 */
function solveMonthlyRate(flows: readonly DatedCashFlow[]): number | null {
  const meaningful = flows.filter((flow) => Math.abs(flow.amount) > ZERO_EPSILON)
  if (meaningful.length < 2) return null

  let previousSign = 0
  let signChanges = 0
  for (const flow of meaningful) {
    const sign = flow.amount > 0 ? 1 : -1
    if (previousSign !== 0 && sign !== previousSign) signChanges += 1
    previousSign = sign
  }
  if (signChanges !== 1) return null

  let low = -0.999999
  let high = 1
  let lowValue = cashFlowNpv(flows, low)
  let highValue = cashFlowNpv(flows, high)
  if (lowValue * highValue > 0) {
    // A very short schedule with a large fee can price above 100% a month.
    high = 100
    highValue = cashFlowNpv(flows, high)
  }
  if (lowValue * highValue > 0) return null

  for (let step = 0; step < 200; step += 1) {
    const mid = (low + high) / 2
    const value = cashFlowNpv(flows, mid)
    if (Math.abs(value) < 1e-8) return mid
    if ((value > 0) === (lowValue > 0)) {
      low = mid
      lowValue = value
    } else {
      high = mid
      highValue = value
    }
  }
  return (low + high) / 2
}

/** Macaulay duration of the repayments in months, at a monthly rate. */
function repaymentsDuration(flows: readonly DatedCashFlow[], monthlyRate: number): number | null {
  let present = 0
  let weighted = 0
  for (const flow of flows) {
    // Only money the borrower pays back carries duration; the draw is the
    // amount being priced, not a future repayment.
    if (flow.amount >= 0) continue
    const value = -flow.amount / Math.pow(1 + monthlyRate, flow.month)
    present += value
    weighted += value * flow.month
  }
  if (!(present > 0)) return null
  return weighted / present
}

export function computeCostMetrics(input: CostMetricsInput): CostMetrics {
  const flows = netCashFlows(input)
  const monthlyRate = solveMonthlyRate(flows)
  if (monthlyRate === null) return NO_METRICS
  return {
    effectiveAnnualCostPercent: (Math.pow(1 + monthlyRate, 12) - 1) * 100,
    durationMonths: repaymentsDuration(flows, monthlyRate),
  }
}
