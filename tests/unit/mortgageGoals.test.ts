import { describe, expect, it } from 'vitest'
import { MAX_YEARS } from '@/lib/amortization'
import {
  OMITTED_RENTAL_COST_KEYS,
  cloneGoalProfile,
  emptyGoalProfile,
  evaluateGoalProfile,
  isGoalProfileUntouched,
  occupancyForPurpose,
  parseGoalAmountText,
  parseGoalPercentText,
  parseGoalYearsText,
  summarizeRental,
  type GoalProfile,
} from '@/lib/mortgageGoals'

function withGoal(patch: Partial<GoalProfile>): GoalProfile {
  return { ...emptyGoalProfile(), ...patch }
}

describe('goal profile text parsing', () => {
  it('treats a blank field as not entered, never zero', () => {
    expect(parseGoalAmountText('')).toBeNull()
    expect(parseGoalPercentText('')).toBeNull()
    expect(parseGoalYearsText('')).toBeNull()
  })

  it('parses grouped amounts and rejects negative or malformed text', () => {
    expect(parseGoalAmountText('5,400')).toBe(5400)
    expect(parseGoalAmountText('5,400.50')).toBe(5400.5)
    expect(parseGoalAmountText('0')).toBe(0)
    expect(parseGoalAmountText('-100')).toBeNull()
    expect(parseGoalAmountText('abc')).toBeNull()
    expect(parseGoalAmountText('0x10')).toBeNull()
    expect(parseGoalAmountText('1e3')).toBeNull()
    expect(parseGoalAmountText('0b10')).toBeNull()
    expect(parseGoalAmountText('12 345')).toBe(12345)
  })

  it('bounds the vacancy percent to 0-100 inclusive', () => {
    expect(parseGoalPercentText('0')).toBe(0)
    expect(parseGoalPercentText('100')).toBe(100)
    expect(parseGoalPercentText('5.5')).toBe(5.5)
    expect(parseGoalPercentText('5,5')).toBe(5.5)
    expect(parseGoalPercentText('100.01')).toBeNull()
    expect(parseGoalPercentText('-1')).toBeNull()
    expect(parseGoalPercentText('0x10')).toBeNull()
    expect(parseGoalPercentText('1e3')).toBeNull()
    expect(parseGoalPercentText('0b10')).toBeNull()
  })

  it('bounds the payoff horizon to whole years 1..MAX_YEARS', () => {
    expect(parseGoalYearsText('1')).toBe(1)
    expect(parseGoalYearsText(String(MAX_YEARS))).toBe(MAX_YEARS)
    expect(parseGoalYearsText('0')).toBeNull()
    expect(parseGoalYearsText(String(MAX_YEARS + 1))).toBeNull()
    expect(parseGoalYearsText('12.5')).toBeNull()
    expect(parseGoalYearsText('ten')).toBeNull()
    expect(parseGoalYearsText('0x10')).toBeNull()
    expect(parseGoalYearsText('1e3')).toBeNull()
    expect(parseGoalYearsText('0b10')).toBeNull()
  })
})

describe('summarizeRental', () => {
  it('sums gross rent, vacancy, declared costs and the payment by hand', () => {
    const summary = summarizeRental(
      {
        monthlyRentText: '6,000',
        vacancyPercentText: '5',
        monthlyExpensesText: '400',
        monthlyInsuranceText: '150',
        otherMonthlyCostsText: '200',
      },
      4200,
    )
    expect(summary.grossRent).toBe(6000)
    expect(summary.vacancyAllowance).toBe(300)
    expect(summary.effectiveRent).toBe(5700)
    expect(summary.declaredMonthlyCosts).toBe(750)
    expect(summary.netBeforeMortgage).toBe(4950)
    expect(summary.netAfterMortgage).toBe(750)
    expect(summary.rentCoverageRatio).toBeCloseTo(5700 / 4200, 4)
    expect(summary.grossRentCoversPayment).toBe(true)
    expect(summary.missing).toEqual([])
  })

  it('shows negative cash flow even when gross rent covers the payment', () => {
    const summary = summarizeRental(
      {
        monthlyRentText: '5,000',
        vacancyPercentText: '0',
        monthlyExpensesText: '800',
        monthlyInsuranceText: '100',
        otherMonthlyCostsText: '100',
      },
      4500,
    )
    expect(summary.effectiveRent).toBe(5000)
    expect(summary.declaredMonthlyCosts).toBe(1000)
    expect(summary.netBeforeMortgage).toBe(4000)
    expect(summary.netAfterMortgage).toBe(-500)
    expect(summary.grossRentCoversPayment).toBe(true)
  })

  it('returns no rental figures without rent and reports the blank fields', () => {
    const summary = summarizeRental(emptyGoalProfile().rental, 4500)
    expect(summary.grossRent).toBeNull()
    expect(summary.effectiveRent).toBeNull()
    expect(summary.netBeforeMortgage).toBeNull()
    expect(summary.netAfterMortgage).toBeNull()
    expect(summary.rentCoverageRatio).toBeNull()
    expect(summary.grossRentCoversPayment).toBeNull()
    expect(summary.missing).toEqual(['rent', 'vacancy', 'expenses', 'insurance'])
  })

  it('counts a blank vacancy, expenses or insurance as 0 but keeps them missing', () => {
    const summary = summarizeRental(
      {
        monthlyRentText: '4,000',
        vacancyPercentText: '',
        monthlyExpensesText: '',
        monthlyInsuranceText: '',
        otherMonthlyCostsText: '100',
      },
      3000,
    )
    expect(summary.vacancyAllowance).toBe(0)
    expect(summary.effectiveRent).toBe(4000)
    expect(summary.declaredMonthlyCosts).toBe(100)
    expect(summary.netAfterMortgage).toBe(900)
    expect(summary.missing).toEqual(['vacancy', 'expenses', 'insurance'])
  })

  it('handles a 100% vacancy allowance and a missing payment', () => {
    const fullVacancy = summarizeRental(
      {
        monthlyRentText: '4,000',
        vacancyPercentText: '100',
        monthlyExpensesText: '0',
        monthlyInsuranceText: '0',
        otherMonthlyCostsText: '',
      },
      3000,
    )
    expect(fullVacancy.effectiveRent).toBe(0)
    expect(fullVacancy.netAfterMortgage).toBe(-3000)

    const noPayment = summarizeRental(
      {
        monthlyRentText: '4,000',
        vacancyPercentText: '0',
        monthlyExpensesText: '0',
        monthlyInsuranceText: '0',
        otherMonthlyCostsText: '',
      },
      0,
    )
    expect(noPayment.monthlyPayment).toBeNull()
    expect(noPayment.netAfterMortgage).toBeNull()
    expect(noPayment.rentCoverageRatio).toBeNull()
    expect(noPayment.grossRentCoversPayment).toBeNull()
    expect(noPayment.netBeforeMortgage).toBe(4000)
  })

  it('rounds derived money to agorot without truncating', () => {
    const summary = summarizeRental(
      {
        monthlyRentText: '1,000.55',
        vacancyPercentText: '10',
        monthlyExpensesText: '0',
        monthlyInsuranceText: '0',
        otherMonthlyCostsText: '',
      },
      500,
    )
    expect(summary.vacancyAllowance).toBe(100.06)
    expect(summary.effectiveRent).toBe(900.49)
    expect(summary.netAfterMortgage).toBe(400.49)
  })
})

describe('evaluateGoalProfile', () => {
  it('accepts a payment exactly at the limit and flags one above it', () => {
    const atLimit = evaluateGoalProfile(
      withGoal({ monthlyPaymentLimitText: '5,000' }),
      { monthlyPayment: 5000, termYears: 30 },
    )
    expect(atLimit.paymentLimit).toBe(5000)
    expect(atLimit.paymentLimitStatus).toBe('within')

    const over = evaluateGoalProfile(
      withGoal({ monthlyPaymentLimitText: '4,999.99' }),
      { monthlyPayment: 5000, termYears: 30 },
    )
    expect(over.paymentLimitStatus).toBe('over')
  })

  it('reports a missing payment as noPayment and a blank limit as notEntered', () => {
    const noPayment = evaluateGoalProfile(
      withGoal({ monthlyPaymentLimitText: '5,000' }),
      { monthlyPayment: 0, termYears: 30 },
    )
    expect(noPayment.paymentLimitStatus).toBe('noPayment')

    const noLimit = evaluateGoalProfile(emptyGoalProfile(), {
      monthlyPayment: 5000,
      termYears: 30,
    })
    expect(noLimit.paymentLimitStatus).toBe('notEntered')
  })

  it('accepts a term exactly at the horizon and flags a longer term', () => {
    const atHorizon = evaluateGoalProfile(
      withGoal({ payoffHorizonYearsText: '25' }),
      { monthlyPayment: 5000, termYears: 25 },
    )
    expect(atHorizon.horizonStatus).toBe('within')

    const over = evaluateGoalProfile(
      withGoal({ payoffHorizonYearsText: '20' }),
      { monthlyPayment: 5000, termYears: 30 },
    )
    expect(over.horizonStatus).toBe('over')

    const notEntered = evaluateGoalProfile(emptyGoalProfile(), {
      monthlyPayment: 5000,
      termYears: 30,
    })
    expect(notEntered.horizonStatus).toBe('notEntered')
  })

  it('lists missing assumptions for an owner-occupied property without rental fields', () => {
    const evaluation = evaluateGoalProfile(emptyGoalProfile(), {
      monthlyPayment: 5000,
      termYears: 30,
    })
    expect(evaluation.rental).toBeNull()
    expect(evaluation.missing).toEqual([
      'goal',
      'paymentLimit',
      'payoffHorizon',
      'cashReserve',
      'riskPreference',
    ])
  })

  it('includes rental missing fields only for an investment property', () => {
    const investment = evaluateGoalProfile(
      withGoal({
        occupancy: 'investment',
        goal: 'keepReserve',
        monthlyPaymentLimitText: '5,000',
        payoffHorizonYearsText: '20',
        cashReserveText: '100,000',
        riskPreference: 'medium',
      }),
      { monthlyPayment: 5000, termYears: 30 },
    )
    expect(investment.rental).not.toBeNull()
    expect(investment.missing).toEqual([
      'rental.rent',
      'rental.vacancy',
      'rental.expenses',
      'rental.insurance',
    ])
    expect(investment.goal).toBe('keepReserve')
    expect(investment.riskPreference).toBe('medium')
    expect(investment.cashReserve).toBe(100000)
  })

  it('keeps the stated omission list fixed and explicit', () => {
    expect(OMITTED_RENTAL_COST_KEYS).toEqual(['arnona', 'incomeTax', 'management', 'maintenance'])
  })
})

describe('goal profile defaults', () => {
  it('starts owner-occupied with every field blank', () => {
    const goal = emptyGoalProfile()
    expect(goal.occupancy).toBe('ownerOccupied')
    expect(isGoalProfileUntouched(goal)).toBe(true)
  })

  it('counts any entered choice as a real profile, including occupancy alone', () => {
    expect(isGoalProfileUntouched(withGoal({ occupancy: 'investment' }))).toBe(false)
    expect(isGoalProfileUntouched(withGoal({ goal: 'shortestTerm' }))).toBe(false)
    expect(isGoalProfileUntouched(withGoal({ riskPreference: 'low' }))).toBe(false)
  })

  it('follows the purchase purpose default and clones independently', () => {
    expect(occupancyForPurpose('first')).toBe('ownerOccupied')
    expect(occupancyForPurpose('upgrade')).toBe('ownerOccupied')
    expect(occupancyForPurpose('investment')).toBe('investment')

    const original = withGoal({ occupancy: 'investment' })
    original.rental.monthlyRentText = '5,000'
    const copy = cloneGoalProfile(original)
    copy.rental.monthlyRentText = '6,000'
    expect(original.rental.monthlyRentText).toBe('5,000')
    expect(copy.rental.monthlyRentText).toBe('6,000')
  })
})
