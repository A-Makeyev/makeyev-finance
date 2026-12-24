import { describe, expect, it } from 'vitest'
import {
  PROFILE_SECTION_LIMITS,
  financialProfileInputSchema,
  profileEntryCounts,
  stampManualProfile,
  type FinancialProfileInput,
} from '@/server/profile/schema'
import {
  SECTION_FIELDS,
  countProfileEntries,
  draftToEntry,
  emptyEntryDraft,
  entryToDraft,
  toProfilePayload,
  withSection,
} from '@/features/finance/profileForm'
import { PROFILE_SECTION_KEYS, type FinancialProfile } from '@/features/finance/types'

const ID = (suffix: number) => `11111111-1111-4111-8111-${String(suffix).padStart(12, '0')}`

function makeProfile(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    mortgages: [
      {
        id: ID(1),
        label: 'Home mortgage',
        lender: 'Bank',
        trackType: 'fixed',
        balance: 800000.129,
        annualRatePercent: 4.12345,
        monthlyPayment: 4500,
        resetDate: '2027-01-15',
        endDate: '2040-01-15',
        provenance: { asOfDate: '2026-12-01', lastVerifiedAt: '2026-12-10' },
      },
    ],
    otherLoans: [],
    pensions: [],
    insurances: [],
    properties: [],
    incomes: [],
    ...overrides,
  }
}

describe('financial profile input schema', () => {
  it('accepts a valid profile and rounds money to agorot and rates to 4 decimals', () => {
    const parsed = financialProfileInputSchema.safeParse(makeProfile())
    expect(parsed.success).toBe(true)
    if (!parsed.success) return
    expect(parsed.data.mortgages[0].balance).toBe(800000.13)
    expect(parsed.data.mortgages[0].annualRatePercent).toBe(4.1235)
  })

  it('keeps missing optional values as null instead of zero', () => {
    const parsed = financialProfileInputSchema.safeParse(
      makeProfile({
        otherLoans: [
          {
            id: ID(2),
            label: 'Car loan',
            balance: 50000,
            provenance: {},
          },
        ],
      }),
    )
    expect(parsed.success).toBe(true)
    if (!parsed.success) return
    const loan = parsed.data.otherLoans[0]
    expect(loan.annualRatePercent).toBeNull()
    expect(loan.monthlyPayment).toBeNull()
    expect(loan.endDate).toBeNull()
    expect(loan.provenance).toEqual({ asOfDate: null, lastVerifiedAt: null })
  })

  it('rejects a blank date, an impossible date and a client-claimed provenance source', () => {
    expect(
      financialProfileInputSchema.safeParse(
        makeProfile({
          mortgages: [
            {
              id: ID(1),
              label: 'Home',
              trackType: 'fixed',
              balance: 1,
              resetDate: '2026-02-30',
              provenance: {},
            },
          ],
        }),
      ).success,
    ).toBe(false)

    expect(
      financialProfileInputSchema.safeParse(
        makeProfile({
          mortgages: [
            {
              id: ID(1),
              label: 'Home',
              trackType: 'fixed',
              balance: 1,
              provenance: { source: 'verified' },
            },
          ],
        }),
      ).success,
    ).toBe(false)
  })

  it('rejects negative, non-finite, out-of-range and unknown keys', () => {
    const base = makeProfile()
    const mortgage = (overrides: Record<string, unknown>) =>
      makeProfile({
        mortgages: [{ ...(base.mortgages as Record<string, unknown>[])[0], ...overrides }],
      })

    expect(financialProfileInputSchema.safeParse(mortgage({ balance: -1 })).success).toBe(false)
    expect(financialProfileInputSchema.safeParse(mortgage({ balance: Number.NaN })).success).toBe(false)
    expect(
      financialProfileInputSchema.safeParse(mortgage({ balance: Number.POSITIVE_INFINITY })).success,
    ).toBe(false)
    expect(
      financialProfileInputSchema.safeParse(mortgage({ balance: 1_000_000_001 })).success,
    ).toBe(false)
    expect(
      financialProfileInputSchema.safeParse(mortgage({ annualRatePercent: 101 })).success,
    ).toBe(false)
    expect(
      financialProfileInputSchema.safeParse(mortgage({ trackType: 'not-a-track' })).success,
    ).toBe(false)
    expect(financialProfileInputSchema.safeParse(mortgage({ extra: 'nope' })).success).toBe(false)
    expect(
      financialProfileInputSchema.safeParse({ ...base, savings: [] }).success,
    ).toBe(false)
  })

  it('rejects duplicate entry ids across sections and sections above their cap', () => {
    const duplicate = makeProfile({
      incomes: [
        {
          id: ID(1),
          label: 'Salary',
          monthlyNetAmount: 15000,
          provenance: {},
        },
      ],
    })
    expect(financialProfileInputSchema.safeParse(duplicate).success).toBe(false)

    const tooMany = Array.from({ length: PROFILE_SECTION_LIMITS.properties + 1 }, (_, i) => ({
      id: ID(100 + i),
      label: `Property ${i}`,
      estimatedValue: 1000000,
      provenance: {},
    }))
    expect(
      financialProfileInputSchema.safeParse(makeProfile({ mortgages: [], properties: tooMany }))
        .success,
    ).toBe(false)
  })

  it('stamps the server-controlled manual source and counts entries', () => {
    const parsed = financialProfileInputSchema.safeParse(
      makeProfile({
        incomes: [{ id: ID(3), label: 'Salary', monthlyNetAmount: 15000, provenance: {} }],
      }),
    )
    if (!parsed.success) throw new Error('fixture invalid')
    const body = stampManualProfile(parsed.data as FinancialProfileInput)
    expect(body.mortgages[0].provenance.source).toBe('manual')
    expect(body.incomes[0].provenance.source).toBe('manual')
    expect(profileEntryCounts(body)).toEqual({
      mortgages: 1,
      otherLoans: 0,
      pensions: 0,
      insurances: 0,
      properties: 0,
      incomes: 1,
    })
  })

  it('keeps legacy insurance fields null and false, and validates the new policy fields', () => {
    const legacy = financialProfileInputSchema.safeParse(
      makeProfile({
        insurances: [
          {
            id: ID(10),
            label: 'Old policy',
            provider: 'Insurer',
            monthlyPremium: 120,
            renewalDate: '2027-01-01',
            provenance: {},
          },
        ],
      }),
    )
    expect(legacy.success).toBe(true)
    if (!legacy.success) return
    expect(legacy.data.insurances[0]).toMatchObject({
      policyType: null,
      coverageAmount: null,
      renewalReminder: false,
    })

    const full = financialProfileInputSchema.safeParse(
      makeProfile({
        insurances: [
          {
            id: ID(11),
            label: 'Home policy',
            provider: 'Insurer',
            policyType: 'structure',
            coverageAmount: 750000.126,
            monthlyPremium: 90,
            renewalDate: '2027-01-15',
            renewalReminder: true,
            provenance: {},
          },
        ],
      }),
    )
    expect(full.success).toBe(true)
    if (!full.success) return
    expect(full.data.insurances[0]).toMatchObject({
      policyType: 'structure',
      coverageAmount: 750000.13,
      renewalReminder: true,
    })

    const reminderWithoutDate = financialProfileInputSchema.safeParse(
      makeProfile({
        insurances: [
          {
            id: ID(12),
            label: 'Home policy',
            renewalReminder: true,
            provenance: {},
          },
        ],
      }),
    )
    expect(reminderWithoutDate.success).toBe(false)

    const badPolicyType = financialProfileInputSchema.safeParse(
      makeProfile({
        insurances: [{ id: ID(13), label: 'Home policy', policyType: 'travel', provenance: {} }],
      }),
    )
    expect(badPolicyType.success).toBe(false)
  })
})

describe('financial profile form model', () => {
  it('parses grouped money, blank optional fields and real dates into an entry', () => {
    const draft = {
      values: {
        label: '  Home mortgage  ',
        lender: '',
        trackType: 'prime',
        balance: '1,250,000.5',
        annualRatePercent: '5.25',
        monthlyPayment: '',
        resetDate: '2027-06-30',
        endDate: '',
      },
      asOfDate: '2026-12-01',
      lastVerifiedAt: '',
    }
    const result = draftToEntry('mortgages', draft, ID(9))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.entry).toEqual({
      id: ID(9),
      label: 'Home mortgage',
      lender: null,
      trackType: 'prime',
      balance: 1250000.5,
      annualRatePercent: 5.25,
      monthlyPayment: null,
      resetDate: '2027-06-30',
      resetReminder: false,
      endDate: null,
      provenance: { asOfDate: '2026-12-01', lastVerifiedAt: null },
    })
  })

  it('rejects missing required fields, bad numbers and bad dates with the field name', () => {
    const base = emptyEntryDraft('incomes')
    expect(draftToEntry('incomes', base, ID(1))).toEqual({ ok: false, field: 'label' })
    expect(draftToEntry('incomes', { ...base, values: { ...base.values, label: 'Salary' } }, ID(1))).toEqual(
      { ok: false, field: 'monthlyNetAmount' },
    )
    expect(
      draftToEntry(
        'incomes',
        { ...base, values: { label: 'Salary', monthlyNetAmount: '-50' } },
        ID(1),
      ),
    ).toEqual({ ok: false, field: 'monthlyNetAmount' })
    expect(
      draftToEntry(
        'incomes',
        { ...base, values: { label: 'Salary', monthlyNetAmount: '1000' }, asOfDate: '2026-02-30' },
        ID(1),
      ),
    ).toEqual({ ok: false, field: 'asOfDate' })
    expect(
      draftToEntry(
        'mortgages',
        {
          values: { label: 'Home', trackType: 'fixed', balance: '10', annualRatePercent: '101' },
          asOfDate: '',
          lastVerifiedAt: '',
        },
        ID(1),
      ),
    ).toEqual({ ok: false, field: 'annualRatePercent' })
  })

  it('treats truly blank optional numbers as null but rejects symbol or separator-only text', () => {
    const draft = {
      values: {
        label: 'Home',
        lender: '  ',
        trackType: 'fixed',
        balance: '1000',
        annualRatePercent: '  ',
        monthlyPayment: '   ',
        resetDate: '',
        endDate: '',
      },
      asOfDate: '',
      lastVerifiedAt: '',
    }
    const parsed = draftToEntry('mortgages', draft, ID(1))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.entry).toMatchObject({
      lender: null,
      annualRatePercent: null,
      monthlyPayment: null,
      resetDate: null,
      endDate: null,
    })

    for (const bad of ['₪', '₪,', ',']) {
      expect(
        draftToEntry('mortgages', { ...draft, values: { ...draft.values, balance: bad } }, ID(1)),
      ).toEqual({ ok: false, field: 'balance' })
      expect(
        draftToEntry(
          'mortgages',
          { ...draft, values: { ...draft.values, annualRatePercent: bad } },
          ID(1),
        ),
      ).toEqual({ ok: false, field: 'annualRatePercent' })
    }
    expect(
      draftToEntry('mortgages', { ...draft, values: { ...draft.values, balance: '   ' } }, ID(1)),
    ).toEqual({ ok: false, field: 'balance' })
  })

  it('round-trips an entry through the draft and strips the source for saving', () => {
    const parsed = financialProfileInputSchema.parse(
      makeProfile({
        properties: [
          { id: ID(4), label: 'Flat', estimatedValue: 2000000, provenance: { asOfDate: '2026-11-01' } },
        ],
      }),
    )
    const body = stampManualProfile(parsed)
    const draft = entryToDraft('mortgages', body.mortgages[0])
    expect(draft.values.balance).toBe('800000.13')
    expect(draft.asOfDate).toBe('2026-12-01')
    const reparsed = draftToEntry('mortgages', draft, body.mortgages[0].id)
    expect(reparsed.ok).toBe(true)
    if (!reparsed.ok) return
    expect(reparsed.entry).toEqual(parsed.mortgages[0])

    const profile: FinancialProfile = { ...body, updatedAt: '2026-12-22T10:00:00.000Z' }
    const payload = toProfilePayload(profile)
    expect(payload.mortgages[0].provenance).toEqual({
      asOfDate: '2026-12-01',
      lastVerifiedAt: '2026-12-10',
    })
    expect(payload.mortgages[0].provenance).not.toHaveProperty('source')
    expect(countProfileEntries(payload)).toBe(2)
    expect(countProfileEntries(profile)).toBe(2)

    const replaced = withSection(payload, 'incomes', [])
    expect(replaced.incomes).toEqual([])
    expect(replaced.mortgages).toHaveLength(1)
  })

  it('defines fields for every section in the same order as the profile keys', () => {
    expect(Object.keys(SECTION_FIELDS)).toEqual([...PROFILE_SECTION_KEYS])
    for (const section of PROFILE_SECTION_KEYS) {
      const draft = emptyEntryDraft(section)
      for (const field of SECTION_FIELDS[section]) {
        expect(draft.values[field.key]).toBeDefined()
      }
    }
  })

  it('builds insurance policy fields and requires a renewal date before enabling a reminder', () => {
    const empty = emptyEntryDraft('insurances')
    expect(empty.values.policyType).toBe('')
    expect(empty.values.renewalReminder).toBe('false')

    const base = {
      values: {
        ...empty.values,
        label: 'Home policy',
        provider: 'Insurer',
        policyType: 'structure',
        coverageAmount: '750000',
        monthlyPremium: '90',
        renewalDate: '2027-01-15',
      },
      asOfDate: '',
      lastVerifiedAt: '',
    }
    const withoutReminder = draftToEntry('insurances', base, ID(20))
    expect(withoutReminder.ok).toBe(true)
    if (withoutReminder.ok) {
      expect(withoutReminder.entry).toMatchObject({
        policyType: 'structure',
        coverageAmount: 750000,
        renewalReminder: false,
      })
    }

    const reminderWithoutDate = draftToEntry(
      'insurances',
      {
        ...base,
        values: { ...base.values, renewalDate: '', renewalReminder: 'true' },
      },
      ID(21),
    )
    expect(reminderWithoutDate).toEqual({ ok: false, field: 'renewalDate' })

    const withReminder = draftToEntry(
      'insurances',
      { ...base, values: { ...base.values, renewalReminder: 'true' } },
      ID(22),
    )
    expect(withReminder.ok).toBe(true)
    if (withReminder.ok) {
      expect(withReminder.entry).toMatchObject({
        renewalDate: '2027-01-15',
        renewalReminder: true,
      })
      const draft = entryToDraft('insurances', withReminder.entry)
      expect(draft.values.renewalReminder).toBe('true')
      expect(draft.values.policyType).toBe('structure')
    }

    const blankPolicyType = draftToEntry(
      'insurances',
      { ...base, values: { ...base.values, policyType: '' } },
      ID(23),
    )
    expect(blankPolicyType.ok).toBe(true)
    if (blankPolicyType.ok) expect(blankPolicyType.entry).toMatchObject({ policyType: null })
  })
})
