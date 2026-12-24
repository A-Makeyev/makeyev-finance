import { describe, expect, it } from 'vitest'
import {
  STALE_AFTER_DAYS,
  buildDashboard,
  freshnessOf,
  remainingTerm,
  sumGroup,
  upcomingEvents,
  type AmountLine,
} from '@/features/finance/dashboard'
import { formatTerm } from '@/features/finance/FinancialDashboard'
import { createI18nInstance } from '@/i18n'
import type { FinancialProfile, Provenance } from '@/features/finance/types'

// Local calendar date 22 December 2026.
const NOW = new Date(2026, 11, 22, 15, 30)

function provenance(
  asOfDate: string | null = '2026-12-01',
  lastVerifiedAt: string | null = null,
): Provenance {
  return { source: 'manual', asOfDate, lastVerifiedAt }
}

function mortgage(
  id: string,
  overrides: Partial<FinancialProfile['mortgages'][number]> = {},
): FinancialProfile['mortgages'][number] {
  return {
    id,
    label: `Mortgage ${id}`,
    lender: null,
    trackType: 'fixed',
    balance: 0,
    annualRatePercent: 4.5,
    monthlyPayment: 4500,
    resetDate: null,
    resetReminder: false,
    endDate: null,
    provenance: provenance(),
    ...overrides,
  }
}

function profile(overrides: Partial<FinancialProfile> = {}): FinancialProfile {
  return {
    mortgages: [],
    otherLoans: [],
    pensions: [],
    insurances: [],
    properties: [],
    incomes: [],
    updatedAt: '2026-12-22T10:00:00.000Z',
    ...overrides,
  }
}

const FULL = profile({
  properties: [
    {
      id: 'p1',
      label: 'Flat',
      estimatedValue: 2_000_000,
      provenance: provenance('2026-12-01'),
    },
    {
      id: 'p2',
      label: 'House',
      estimatedValue: 1_500_000,
      provenance: provenance('2026-12-01'),
    },
  ],
  pensions: [
    {
      id: 'pen1',
      label: 'Pension fund',
      balance: 300_000,
      monthlyContribution: 2_000,
      provenance: provenance('2026-12-01'),
    },
  ],
  mortgages: [
    mortgage('m1', {
      label: 'Home mortgage',
      balance: 900_000,
      monthlyPayment: 4_500,
      resetDate: '2026-12-25',
      endDate: '2033-02-22',
      provenance: provenance('2026-12-01'),
    }),
    mortgage('m2', {
      label: 'Unfinished mortgage',
      balance: 300_000,
      annualRatePercent: null,
      monthlyPayment: null,
      resetDate: null,
      endDate: null,
      provenance: provenance(null, null),
    }),
  ],
  otherLoans: [
    {
      id: 'l1',
      label: 'Car loan',
      balance: 50_000,
      annualRatePercent: 6,
      monthlyPayment: 1_000,
      endDate: '2027-01-10',
      provenance: provenance('2025-12-01', '2026-01-01'),
    },
  ],
  insurances: [
    {
      id: 'i1',
      label: 'Life insurance',
      provider: 'Insurer',
      policyType: 'life',
      coverageAmount: 1_000_000,
      monthlyPremium: 200,
      renewalDate: '2027-02-01',
      renewalReminder: true,
      provenance: provenance('2026-12-05'),
    },
    {
      id: 'i2',
      label: 'Incomplete policy',
      provider: null,
      policyType: null,
      coverageAmount: null,
      monthlyPremium: null,
      renewalDate: null,
      renewalReminder: false,
      provenance: provenance('2026-11-01'),
    },
  ],
  incomes: [
    {
      id: 'inc1',
      label: 'Salary',
      monthlyNetAmount: 15_000,
      provenance: provenance('2026-12-01'),
    },
    {
      id: 'inc2',
      label: 'Freelance',
      monthlyNetAmount: 3_000,
      provenance: provenance('2026-12-01'),
    },
  ],
})

describe('dashboard totals reconcile to source records', () => {
  it('sums assets, liabilities, estimates, outflows and income from entered records', () => {
    const model = buildDashboard(FULL, NOW)

    expect(model.property.total).toBe(3_500_000)
    expect(model.pensions.total).toBe(300_000)
    expect(model.assetsTotal).toBe(3_800_000)

    expect(model.mortgageBalances.total).toBe(1_200_000)
    expect(model.otherLoanBalances.total).toBe(50_000)
    expect(model.liabilitiesTotal).toBe(1_250_000)
    expect(model.netEstimate).toBe(2_550_000)
    expect(model.equityEstimate).toBe(2_300_000)

    expect(model.mortgagePayments.total).toBe(4_500)
    expect(model.mortgagePayments.missing).toBe(1)
    expect(model.loanPayments.total).toBe(1_000)
    expect(model.loanPayments.missing).toBe(0)
    expect(model.insurancePremiums.total).toBe(200)
    expect(model.insurancePremiums.missing).toBe(1)
    expect(model.outflowsTotal).toBe(5_700)
    expect(model.outflowsMissing).toBe(2)

    // Pension contributions and income are reported, never added to outflows.
    expect(model.pensionContributions.total).toBe(2_000)
    expect(model.income.total).toBe(18_000)

    expect(model.updatedAt).toBe('2026-12-22T10:00:00.000Z')
  })

  it('keeps every line attached to its own record with its own amount', () => {
    const model = buildDashboard(FULL, NOW)
    expect(model.property.lines).toEqual([
      { section: 'properties', entryId: 'p1', label: 'Flat', amount: 2_000_000 },
      { section: 'properties', entryId: 'p2', label: 'House', amount: 1_500_000 },
    ])
    expect(model.mortgagePayments.lines).toEqual([
      { section: 'mortgages', entryId: 'm1', label: 'Home mortgage', amount: 4_500 },
      {
        section: 'mortgages',
        entryId: 'm2',
        label: 'Unfinished mortgage',
        amount: null,
      },
    ])
  })

  it('leaves totals unknown instead of zero when no record has a value', () => {
    const empty = buildDashboard(profile(), NOW)
    expect(empty.assetsTotal).toBeNull()
    expect(empty.liabilitiesTotal).toBeNull()
    expect(empty.netEstimate).toBeNull()
    expect(empty.equityEstimate).toBeNull()
    expect(empty.outflowsTotal).toBeNull()
    expect(empty.outflowsMissing).toBe(0)
    expect(empty.income.total).toBeNull()
    expect(empty.terms).toEqual([])
    expect(empty.upcoming).toEqual([])
    expect(empty.attention).toEqual([])

    const oneUnknown = buildDashboard(
      profile({ mortgages: [mortgage('only', { monthlyPayment: null, endDate: '2030-01-01' })] }),
      NOW,
    )
    expect(oneUnknown.mortgagePayments.total).toBeNull()
    expect(oneUnknown.mortgagePayments.missing).toBe(1)
    expect(oneUnknown.outflowsTotal).toBeNull()
  })

  it('shows net and equity estimates only when both sides were entered', () => {
    const onlyProperty = buildDashboard(FULL.properties ? profile({ properties: FULL.properties }) : profile(), NOW)
    expect(onlyProperty.assetsTotal).toBe(3_500_000)
    expect(onlyProperty.liabilitiesTotal).toBeNull()
    expect(onlyProperty.netEstimate).toBeNull()
    expect(onlyProperty.equityEstimate).toBeNull()

    const onlyDebt = buildDashboard(profile({ mortgages: FULL.mortgages }), NOW)
    expect(onlyDebt.assetsTotal).toBeNull()
    expect(onlyDebt.liabilitiesTotal).toBe(1_200_000)
    expect(onlyDebt.netEstimate).toBeNull()
    expect(onlyDebt.equityEstimate).toBeNull()
  })

  it('rounds summed floating-point values to agorot', () => {
    const lines: AmountLine[] = [
      { section: 'incomes', entryId: 'a', label: 'A', amount: 0.1 },
      { section: 'incomes', entryId: 'b', label: 'B', amount: 0.2 },
    ]
    expect(sumGroup(lines).total).toBe(0.3)
  })
})

describe('freshness and staleness', () => {
  it('uses the later of as-of and last-checked and reports the age in days', () => {
    const laterVerified = freshnessOf(provenance('2025-01-01', '2026-12-01'), NOW)
    expect(laterVerified.state).toBe('fresh')
    expect(laterVerified.date).toBe('2026-12-01')
    expect(laterVerified.ageDays).toBe(21)

    const laterAsOf = freshnessOf(provenance('2026-12-15', '2025-01-01'), NOW)
    expect(laterAsOf.state).toBe('fresh')
    expect(laterAsOf.date).toBe('2026-12-15')
  })

  it('marks exactly the stale threshold as fresh and one day older as stale', () => {
    // 22 December 2026 minus 90 days is 23 September 2026.
    expect(freshnessOf(provenance('2026-09-23'), NOW).state).toBe('fresh')
    expect(freshnessOf(provenance('2026-09-23'), NOW).ageDays).toBe(STALE_AFTER_DAYS)
    const stale = freshnessOf(provenance('2026-09-22'), NOW)
    expect(stale.state).toBe('stale')
    expect(stale.ageDays).toBe(STALE_AFTER_DAYS + 1)
  })

  it('reports a record with no dates as undated, not stale', () => {
    expect(freshnessOf(provenance(null, null), NOW)).toEqual({
      state: 'undated',
      date: null,
      ageDays: null,
    })
  })

  it('flags incomplete, stale and undated records while leaving complete ones alone', () => {
    const model = buildDashboard(FULL, NOW)
    expect(
      model.attention.map((item) => ({
        id: item.entryId,
        reasons: item.reasons,
      })),
    ).toEqual([
      { id: 'm2', reasons: ['missingFields', 'undated'] },
      { id: 'l1', reasons: ['stale'] },
      { id: 'i2', reasons: ['missingFields'] },
    ])
    expect(model.attention[1].date).toBe('2026-01-01')
    expect(model.attention[1].ageDays).toBe(355)
  })
})

describe('upcoming dates and remaining terms', () => {
  it('lists future resets and renewals earliest first and marks the soon window', () => {
    const events = upcomingEvents(FULL, NOW)
    expect(events).toEqual([
      {
        section: 'mortgages',
        entryId: 'm1',
        label: 'Home mortgage',
        kind: 'reset',
        date: '2026-12-25',
        daysUntil: 3,
        soon: true,
      },
      {
        section: 'insurances',
        entryId: 'i1',
        label: 'Life insurance',
        kind: 'renewal',
        date: '2027-02-01',
        daysUntil: 41,
        soon: false,
      },
    ])
  })

  it('includes today, excludes past dates and uses a 30-day soon boundary', () => {
    const base = profile({
      mortgages: [
        mortgage('today', { resetDate: '2026-12-22' }),
        mortgage('past', { resetDate: '2026-12-21' }),
        mortgage('in30', { resetDate: '2027-01-21' }),
        mortgage('in31', { resetDate: '2027-01-22' }),
      ],
    })
    const events = upcomingEvents(base, NOW)
    expect(events.map((event) => [event.entryId, event.daysUntil, event.soon])).toEqual([
      ['today', 0, true],
      ['in30', 30, true],
      ['in31', 31, false],
    ])
  })

  it('computes calendar months to an end date and treats past or missing dates correctly', () => {
    expect(remainingTerm('2026-12-22', NOW)).toEqual({ passed: false, months: 0 })
    expect(remainingTerm('2026-12-21', NOW)).toEqual({ passed: true, months: 0 })
    expect(remainingTerm('2027-01-10', NOW)).toEqual({ passed: false, months: 0 })
    expect(remainingTerm('2027-12-22', NOW)).toEqual({ passed: false, months: 12 })
    expect(remainingTerm('2033-02-22', NOW)).toEqual({ passed: false, months: 74 })
    expect(remainingTerm('2033-02-21', NOW)).toEqual({ passed: false, months: 73 })
    expect(remainingTerm(null, NOW)).toBeNull()
    expect(remainingTerm('not-a-date', NOW)).toBeNull()
  })

  it('lists remaining terms for mortgages and other loans with unknown dates kept unknown', () => {
    const model = buildDashboard(FULL, NOW)
    expect(model.terms).toEqual([
      {
        section: 'mortgages',
        entryId: 'm1',
        label: 'Home mortgage',
        endDate: '2033-02-22',
        passed: false,
        remainingMonths: 74,
      },
      {
        section: 'mortgages',
        entryId: 'm2',
        label: 'Unfinished mortgage',
        endDate: null,
        passed: false,
        remainingMonths: null,
      },
      {
        section: 'otherLoans',
        entryId: 'l1',
        label: 'Car loan',
        endDate: '2027-01-10',
        passed: false,
        remainingMonths: 0,
      },
    ])
  })
})

describe('term formatting in both languages', () => {
  it('uses plural forms for years and months', async () => {
    const he = createI18nInstance('hebrew')
    const en = createI18nInstance('english')
    await he.init()
    await en.init()

    expect(formatTerm(1, he.t)).toBe('חודש')
    expect(formatTerm(13, he.t)).toBe('שנה חודש')
    expect(formatTerm(14, he.t)).toBe('שנה חודשיים')
    expect(formatTerm(74, he.t)).toBe('6 שנים חודשיים')
    expect(formatTerm(12, he.t)).toBe('שנה')

    expect(formatTerm(1, en.t)).toBe('1 month')
    expect(formatTerm(13, en.t)).toBe('1 year 1 month')
    expect(formatTerm(74, en.t)).toBe('6 years 2 months')
    expect(formatTerm(12, en.t)).toBe('1 year')
  })
})
