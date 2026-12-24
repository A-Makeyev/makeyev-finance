import { describe, expect, it } from 'vitest'
import {
  MAX_PARTNER_RECORDS,
  canManagePartners,
  canUpdateReferralStatus,
  canViewPartnerDirectory,
  canViewReferral,
  canWithdrawReferral,
  isHttpsWebsite,
  partnerInputSchema,
  partnerUpdateInputSchema,
  referralInputSchema,
  referralStatusInputSchema,
  sortPartnersAlphabetically,
} from '@/server/partners/schema'
import {
  INSURANCE_REMINDER_WINDOW_DAYS,
  addDaysToDateOnly,
  insuranceReminderIdempotencyKey,
  isRenewalReminderDue,
  isRenewalReminderPast,
  reminderDateOnly,
} from '@/lib/insuranceReminders'

const PARTNER_ID = '11111111-1111-4111-8111-111111111111'

function partnerInput(overrides: Record<string, unknown> = {}) {
  return {
    name: '  Dana Law  ',
    category: 'mortgage_lawyer',
    serviceRegion: 'Tel Aviv',
    specialty: 'Mortgage refinancing',
    contactEmail: 'Office@Example.test',
    phone: '+972 3 123 4567',
    website: 'https://example.test/office',
    affiliate: true,
    affiliateTerms: 'Referral fee of 1% paid by the provider.',
    internalNotes: 'Approved for referrals.',
    enabled: true,
    ...overrides,
  }
}

describe('partner input schema', () => {
  it('trims and normalizes a valid partner and defaults optional flags', () => {
    const parsed = partnerInputSchema.parse(partnerInput())
    expect(parsed).toMatchObject({
      name: 'Dana Law',
      category: 'mortgage_lawyer',
      contactEmail: 'office@example.test',
      phone: '+972 3 123 4567',
      website: 'https://example.test/office',
      affiliate: true,
      enabled: true,
    })

    const defaults = partnerInputSchema.parse({ name: 'Plain', category: 'realtor' })
    expect(defaults).toMatchObject({
      affiliate: false,
      affiliateTerms: null,
      internalNotes: null,
      enabled: true,
    })
  })

  it('drops affiliate terms when the provider is not an affiliate', () => {
    const parsed = partnerInputSchema.parse(
      partnerInput({ affiliate: false, affiliateTerms: 'Should not be published' }),
    )
    expect(parsed.affiliate).toBe(false)
    expect(parsed.affiliateTerms).toBeNull()
  })

  it('rejects unknown keys, invalid categories and missing affiliate terms', () => {
    expect(
      partnerInputSchema.safeParse(partnerInput({ commissionPercent: 20 })).success,
    ).toBe(false)
    expect(partnerInputSchema.safeParse(partnerInput({ ranking: 1 })).success).toBe(false)
    expect(partnerInputSchema.safeParse(partnerInput({ category: 'bank' })).success).toBe(false)
    expect(
      partnerInputSchema.safeParse(partnerInput({ affiliate: true, affiliateTerms: '   ' }))
        .success,
    ).toBe(false)
    expect(partnerInputSchema.safeParse(partnerInput({ name: '   ' })).success).toBe(false)
    expect(
      partnerInputSchema.safeParse(partnerInput({ name: 'x'.repeat(101) })).success,
    ).toBe(false)
  })

  it('accepts only https websites without credentials and reasonable phone numbers', () => {
    expect(isHttpsWebsite('https://example.test')).toBe(true)
    expect(isHttpsWebsite('https://example.test:443/path?q=1')).toBe(true)
    expect(isHttpsWebsite('http://example.test')).toBe(false)
    expect(isHttpsWebsite('javascript:alert(1)')).toBe(false)
    expect(isHttpsWebsite('https://user@example.test')).toBe(false)
    expect(isHttpsWebsite('https://user:pass@example.test')).toBe(false)
    expect(isHttpsWebsite('not a url')).toBe(false)
    expect(partnerInputSchema.safeParse(partnerInput({ website: '' })).success).toBe(true)
    expect(
      partnerInputSchema.safeParse(partnerInput({ website: 'http://example.test' })).success,
    ).toBe(false)
    expect(
      partnerInputSchema.safeParse(partnerInput({ website: 'https://a:b@example.test' })).success,
    ).toBe(false)
    expect(partnerInputSchema.safeParse(partnerInput({ phone: 'call me' })).success).toBe(false)
    expect(partnerInputSchema.safeParse(partnerInput({ phone: '' })).success).toBe(true)
    expect(
      partnerInputSchema.safeParse(partnerInput({ contactEmail: 'not-an-email' })).success,
    ).toBe(false)
  })

  it('validates partial updates and rejects empty or unknown patches', () => {
    expect(partnerUpdateInputSchema.safeParse({}).success).toBe(false)
    expect(partnerUpdateInputSchema.safeParse({ commission: 5 }).success).toBe(false)
    expect(partnerUpdateInputSchema.safeParse({ enabled: false }).success).toBe(true)
    expect(partnerUpdateInputSchema.safeParse({ affiliateTerms: null }).success).toBe(true)
  })
})

describe('referral input and status schemas', () => {
  it('requires a real partner id, email and explicit consent with no extra fields', () => {
    const valid = referralInputSchema.parse({
      partnerId: PARTNER_ID,
      consent: true,
      contactEmail: 'Client@Example.test',
      phone: null,
      note: 'Please call in the morning',
    })
    expect(valid).toMatchObject({
      partnerId: PARTNER_ID,
      consent: true,
      contactEmail: 'client@example.test',
    })
    expect(
      referralInputSchema.safeParse({
        partnerId: 'partner-1',
        consent: true,
        contactEmail: 'client@example.test',
      }).success,
    ).toBe(false)
    expect(
      referralInputSchema.safeParse({
        partnerId: PARTNER_ID,
        consent: true,
        contactEmail: 'client@example.test',
        userId: 'other-user',
      }).success,
    ).toBe(false)
    expect(
      referralInputSchema.safeParse({
        partnerId: PARTNER_ID,
        consent: true,
        contactEmail: 'client@example.test',
        partnerName: 'Spoofed snapshot',
      }).success,
    ).toBe(false)
    expect(
      referralInputSchema.safeParse({
        partnerId: PARTNER_ID,
        consent: 'yes',
        contactEmail: 'client@example.test',
      }).success,
    ).toBe(false)
    expect(
      referralInputSchema.safeParse({
        partnerId: PARTNER_ID,
        consent: true,
        contactEmail: 'client@example.test',
        note: 'x'.repeat(501),
      }).success,
    ).toBe(false)
  })

  it('allows admins to set only requested, contacted or closed', () => {
    expect(referralStatusInputSchema.safeParse({ status: 'contacted' }).success).toBe(true)
    expect(referralStatusInputSchema.safeParse({ status: 'closed' }).success).toBe(true)
    expect(referralStatusInputSchema.safeParse({ status: 'withdrawn' }).success).toBe(false)
    expect(referralStatusInputSchema.safeParse({ status: 'requested', extra: 1 }).success).toBe(
      false,
    )
  })
})

describe('partner and referral access rules', () => {
  it('lets signed-in roles read the directory and only admins manage it', () => {
    expect(canViewPartnerDirectory('client')).toBe(true)
    expect(canViewPartnerDirectory('advisor')).toBe(true)
    expect(canViewPartnerDirectory('admin')).toBe(true)
    expect(canViewPartnerDirectory(null)).toBe(false)
    expect(canViewPartnerDirectory('unknown')).toBe(false)
    expect(canManagePartners('admin')).toBe(true)
    expect(canManagePartners('advisor')).toBe(false)
    expect(canManagePartners('client')).toBe(false)
  })

  it('keeps referrals owner-scoped and admin-visible, with owner-only withdrawal', () => {
    const referral = { userId: 'client-1', status: 'requested' as const }
    const owner = { id: 'client-1', role: 'client' as const }
    const otherClient = { id: 'client-2', role: 'client' as const }
    const admin = { id: 'admin-1', role: 'admin' as const }

    expect(canViewReferral(owner, referral)).toBe(true)
    expect(canViewReferral(admin, referral)).toBe(true)
    expect(canViewReferral(otherClient, referral)).toBe(false)
    expect(canViewReferral({ id: 'advisor-1', role: 'advisor' }, referral)).toBe(false)

    expect(canWithdrawReferral(owner, referral)).toBe(true)
    expect(canWithdrawReferral(admin, referral)).toBe(false)
    expect(canWithdrawReferral(otherClient, referral)).toBe(false)
    expect(canWithdrawReferral(owner, { userId: 'client-1', status: 'withdrawn' })).toBe(false)
    expect(canUpdateReferralStatus('admin')).toBe(true)
    expect(canUpdateReferralStatus('advisor')).toBe(false)
    expect(canUpdateReferralStatus('client')).toBe(false)
    expect(MAX_PARTNER_RECORDS).toBe(500)
  })
})

describe('alphabetical ordering cannot be bought', () => {
  it('sorts case-insensitively by name with a stable id tie-breaker without mutating input', () => {
    const input = [
      { id: 'b', name: 'beta' },
      { id: 'a2', name: 'Alpha' },
      { id: 'a1', name: 'alpha' },
      { id: 'c', name: 'Gamma' },
    ]
    const sorted = sortPartnersAlphabetically(input)
    expect(sorted.map((item) => item.id)).toEqual(['a1', 'a2', 'b', 'c'])
    expect(input.map((item) => item.id)).toEqual(['b', 'a2', 'a1', 'c'])
    expect(sorted).not.toBe(input)
  })
})

describe('insurance renewal reminder pure rules', () => {
  const now = Date.UTC(2026, 11, 24, 12, 0, 0)

  it('treats today through 30 days ahead as due and everything else as not due', () => {
    expect(reminderDateOnly(now)).toBe('2026-12-24')
    expect(isRenewalReminderDue('2026-12-24', now)).toBe(true)
    expect(isRenewalReminderDue('2026-12-25', now)).toBe(true)
    expect(isRenewalReminderDue(addDaysToDateOnly('2026-12-24', INSURANCE_REMINDER_WINDOW_DAYS)!, now)).toBe(
      true,
    )
    expect(isRenewalReminderDue(addDaysToDateOnly('2026-12-24', 31)!, now)).toBe(false)
    expect(isRenewalReminderDue('2026-12-23', now)).toBe(false)
    expect(isRenewalReminderDue('not-a-date', now)).toBe(false)
    expect(isRenewalReminderDue('2026-02-30', now)).toBe(false)
  })

  it('detects past renewal dates and handles calendar boundaries', () => {
    expect(isRenewalReminderPast('2026-12-23', now)).toBe(true)
    expect(isRenewalReminderPast('2026-12-24', now)).toBe(false)
    expect(isRenewalReminderPast('2026-12-25', now)).toBe(false)
    expect(isRenewalReminderPast('not-a-date', now)).toBe(false)
    expect(addDaysToDateOnly('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDaysToDateOnly('2027-03-01', -1)).toBe('2027-02-28')
    expect(addDaysToDateOnly('bad', 1)).toBeNull()
  })

  it('builds one stable idempotency key per owner, entry and renewal date', () => {
    expect(insuranceReminderIdempotencyKey('user-1', 'entry-1', '2027-01-15')).toBe(
      'insurance-reminder:user-1:entry-1:2027-01-15',
    )
    expect(insuranceReminderIdempotencyKey('user-1', 'entry-1', '2027-01-15')).not.toBe(
      insuranceReminderIdempotencyKey('user-1', 'entry-1', '2027-01-16'),
    )
  })
})
