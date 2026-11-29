import { describe, expect, it } from 'vitest'
import { computeTrackResult, type TrackComputationInput } from '@/lib/amortization'

const base: TrackComputationInput = {
  principal: 100_000,
  years: 1,
  termMonths: 2,
  annualRatePercent: 12,
  type: 'fixed',
  method: 'equalPrincipal',
}

describe('staged loan disbursements', () => {
  it('a full draw at month 1 is identical to the existing full-draw result', () => {
    const ordinary = computeTrackResult({ ...base, termMonths: 24, years: 2 })!
    const staged = computeTrackResult({
      ...base,
      termMonths: 24,
      years: 2,
      disbursements: [{ monthIndex: 1, amount: 100_000 }],
    })!

    expect(staged.monthlyRows).toEqual(ordinary.monthlyRows)
    expect(staged.yearlyRows).toEqual(ordinary.yearlyRows)
    expect(staged.totalPaid).toBe(ordinary.totalPaid)
    expect(staged.totalInterest).toBe(ordinary.totalInterest)
    expect(staged.balloonAmount).toBe(ordinary.balloonAmount)
  })

  it('pays nothing and accrues nothing when no amount is drawn', () => {
    const result = computeTrackResult({ ...base, disbursements: [] })!

    expect(result.monthlyRows).toHaveLength(2)
    for (const row of result.monthlyRows) {
      expect(row.paid).toBe(0)
      expect(row.principal).toBe(0)
      expect(row.interest).toBe(0)
      expect(row.indexation).toBe(0)
      expect(row.closing).toBe(0)
    }
    expect(result.totalPaid).toBe(0)
    expect(result.totalInterest).toBe(0)
    expect(result.firstPayment).toBe(0)
    expect(result.balloonAmount).toBe(0)
  })

  it('charges interest only on the drawn balance as uneven draws arrive', () => {
    // 1% monthly, equal principal, two months: 50k drawn in month 1 and
    // another 50k in month 2. Month 1 pays 25,000 + 500 interest; month 2
    // opens at 25,000, receives 50,000, and repays 75,000 + 750 interest.
    const result = computeTrackResult({
      ...base,
      disbursements: [
        { monthIndex: 1, amount: 50_000 },
        { monthIndex: 2, amount: 50_000 },
      ],
    })!

    expect(result.monthlyRows[0]).toMatchObject({
      principal: 25_000,
      interest: 500,
      paid: 25_500,
      closing: 25_000,
    })
    expect(result.monthlyRows[1].principal).toBeCloseTo(75_000, 6)
    expect(result.monthlyRows[1].interest).toBeCloseTo(750, 6)
    expect(result.monthlyRows[1].paid).toBeCloseTo(75_750, 6)
    expect(result.monthlyRows[1].closing).toBeCloseTo(0, 6)
    expect(result.totalInterest).toBeCloseTo(1_250, 6)
  })

  it('indexes only the drawn balance, not the approved amount', () => {
    // 12% annual CPI is about 0.9489% for the month. A 75,000 balance after
    // the second draw drifts by ~711.66, not the ~948.88 a full 100,000 would.
    const result = computeTrackResult({
      ...base,
      type: 'fixedIndexed',
      annualRatePercent: 0,
      annualInflation: 0.12,
      disbursements: [
        { monthIndex: 1, amount: 50_000 },
        { monthIndex: 2, amount: 50_000 },
      ],
    })!

    expect(result.monthlyRows[0].indexation).toBe(0)
    expect(result.monthlyRows[1].indexation).toBeCloseTo(711.66, 1)
    expect(result.totalIndexation).toBeCloseTo(711.66, 1)
    expect(result.monthlyRows[1].principalIndexation).toBeCloseTo(711.66, 1)
    expect(result.monthlyRows[1].closing).toBeCloseTo(0, 4)
  })

  it('settles a full balloon on the drawn amount at maturity', () => {
    const result = computeTrackResult({
      ...base,
      annualRatePercent: 0,
      balloonPercent: 100,
      disbursements: [
        { monthIndex: 1, amount: 50_000 },
        { monthIndex: 2, amount: 50_000 },
      ],
    })!

    expect(result.monthlyRows[0]).toMatchObject({ paid: 0, principal: 0, closing: 50_000 })
    expect(result.monthlyRows[1].principal).toBeCloseTo(100_000, 6)
    expect(result.monthlyRows[1].paid).toBeCloseTo(100_000, 6)
    expect(result.monthlyRows[1].closing).toBeCloseTo(0, 6)
    expect(result.balloonAmount).toBeCloseTo(100_000, 6)
  })

  it('refuses an invalid draw instead of guessing', () => {
    const invalidMonths = [
      [{ monthIndex: 0, amount: 1_000 }],
      [{ monthIndex: 3, amount: 1_000 }],
      [{ monthIndex: 1.5, amount: 1_000 }],
    ]
    for (const disbursements of invalidMonths) {
      expect(computeTrackResult({ ...base, disbursements })).toBeNull()
    }

    for (const amount of [0, -1_000, Number.NaN]) {
      expect(
        computeTrackResult({ ...base, disbursements: [{ monthIndex: 1, amount }] }),
      ).toBeNull()
    }

    expect(
      computeTrackResult({
        ...base,
        disbursements: [
          { monthIndex: 1, amount: 60_000 },
          { monthIndex: 2, amount: 40_001 },
        ],
      }),
    ).toBeNull()
  })

  it('refuses a partial balloon combined with staged draws', () => {
    // The split of each later draw between amortizing and balloon principal is
    // not defined, so this combination must not produce a guessed schedule.
    expect(
      computeTrackResult({
        ...base,
        balloonPercent: 30,
        disbursements: [{ monthIndex: 1, amount: 100_000 }],
      }),
    ).toBeNull()

    // A partial balloon without staged draws still works as before.
    expect(computeTrackResult({ ...base, balloonPercent: 30 })).not.toBeNull()
  })
})
