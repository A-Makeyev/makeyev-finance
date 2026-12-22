import { describe, expect, it } from 'vitest'
import {
  dealOverviewFromSavedMix,
  toSharedCaseSnapshot,
  type DealSourceMix,
} from '@/features/advisor/dealOverview'
import type { SavedMixScenario } from '@/stores/calculatorStore'

function scenario(overrides: Partial<SavedMixScenario> = {}): SavedMixScenario {
  return {
    startingAmountText: '1,500,000',
    propertyValueText: '2,000,000',
    capitalText: '500,000',
    incomeText: '25,000',
    purpose: 'first',
    realtorPercentText: '2',
    lawyerPercentText: '0.5',
    appraiserFeeText: '0',
    renovationAmountText: '0',
    otherExpenses: [],
    ptiThresholdPercent: 33,
    ...overrides,
  }
}

const MIX: DealSourceMix = {
  id: 'mix-1',
  label: 'First home',
  scenario: scenario(),
  tracks: [
    {
      type: 'fixed',
      amountText: '1,000,000',
      yearsText: '20',
      rateText: '4',
      method: 'spitzer',
    },
    {
      type: 'prime',
      amountText: '500,000',
      yearsText: '20',
      rateText: '5.5',
      method: 'spitzer',
    },
  ],
}

describe('dealOverviewFromSavedMix', () => {
  it('reconciles the overview to the saved scenario and the shared mix summary', () => {
    const overview = dealOverviewFromSavedMix(MIX)

    expect(overview.label).toBe('First home')
    expect(overview.hasScenario).toBe(true)
    expect(overview.propertyValue).toBe(2_000_000)
    expect(overview.equity).toBe(500_000)
    expect(overview.equitySource).toBe('entered')
    expect(overview.income).toBe(25_000)
    expect(overview.purpose).toBe('first')
    expect(overview.requestedLoan).toBe(1_500_000)
    expect(overview.tracks).toHaveLength(2)
    expect(overview.tracks[0]).toMatchObject({
      type: 'fixed',
      amount: 1_000_000,
      annualRatePercent: 4,
      years: 20,
    })
    expect(overview.tracks[0].sharePercent).toBeCloseTo(66.6667, 3)
    expect(overview.tracks[1].sharePercent).toBeCloseTo(33.3333, 3)
    expect(overview.valid).toBe(true)
    expect(overview.monthlyPayment).toBeGreaterThan(0)
  })

  it('keeps missing scenario values null instead of zero', () => {
    const overview = dealOverviewFromSavedMix({
      ...MIX,
      scenario: scenario({
        propertyValueText: '',
        capitalText: '',
        incomeText: '',
      }),
    })

    expect(overview.hasScenario).toBe(true)
    expect(overview.propertyValue).toBeNull()
    expect(overview.equity).toBeNull()
    expect(overview.equitySource).toBe('unknown')
    expect(overview.income).toBeNull()
  })

  it('reports an older saved mix with no scenario as having no scenario data', () => {
    const overview = dealOverviewFromSavedMix({ ...MIX, scenario: null })

    expect(overview.hasScenario).toBe(false)
    expect(overview.propertyValue).toBeNull()
    expect(overview.equity).toBeNull()
    expect(overview.income).toBeNull()
    expect(overview.purpose).toBeNull()
    // The loan summary still reconciles from the tracks.
    expect(overview.requestedLoan).toBe(1_500_000)
  })

  it('derives equity from property value minus loan only when equity was not entered', () => {
    const overview = dealOverviewFromSavedMix({
      ...MIX,
      scenario: scenario({ capitalText: '' }),
    })

    expect(overview.equity).toBe(500_000)
    expect(overview.equitySource).toBe('derived')
  })

  it('refuses to derive a negative or zero equity and leaves it unknown', () => {
    const under = dealOverviewFromSavedMix({
      ...MIX,
      scenario: scenario({ capitalText: '', propertyValueText: '1,200,000' }),
    })
    expect(under.equity).toBeNull()
    expect(under.equitySource).toBe('unknown')

    const equal = dealOverviewFromSavedMix({
      ...MIX,
      scenario: scenario({ capitalText: '', propertyValueText: '1,500,000' }),
    })
    expect(equal.equity).toBeNull()
    expect(equal.equitySource).toBe('unknown')
  })

  it('handles zero and invalid amounts without NaN or Infinity', () => {
    const overview = dealOverviewFromSavedMix({
      ...MIX,
      scenario: scenario({ propertyValueText: '0', incomeText: 'abc' }),
      tracks: [
        {
          type: 'fixed',
          amountText: '0',
          yearsText: 'x',
          rateText: 'nope',
          method: 'spitzer',
        },
      ],
    })

    expect(overview.requestedLoan).toBe(0)
    expect(overview.monthlyPayment).toBe(0)
    expect(overview.tracks[0].amount).toBe(0)
    expect(overview.tracks[0].annualRatePercent).toBe(0)
    expect(overview.tracks[0].years).toBe(0)
    expect(overview.tracks[0].sharePercent).toBe(0)
    expect(overview.propertyValue).toBeNull()
    expect(overview.income).toBeNull()
    expect(overview.valid).toBe(false)
  })
})

describe('toSharedCaseSnapshot', () => {
  it('contains exactly the case fields and no owner ids or share percents', () => {
    const overview = dealOverviewFromSavedMix(MIX)
    const snapshot = toSharedCaseSnapshot(overview)

    expect(snapshot).toEqual({
      label: 'First home',
      propertyValue: 2_000_000,
      equity: 500_000,
      equitySource: 'entered',
      income: 25_000,
      requestedLoan: 1_500_000,
      monthlyPayment: overview.monthlyPayment,
      purpose: 'first',
      tracks: [
        { type: 'fixed', amount: 1_000_000, annualRatePercent: 4, years: 20 },
        { type: 'prime', amount: 500_000, annualRatePercent: 5.5, years: 20 },
      ],
    })
    expect(JSON.stringify(snapshot)).not.toContain('mix-1')
  })
})
