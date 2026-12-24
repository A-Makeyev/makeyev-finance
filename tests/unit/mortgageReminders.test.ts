import { describe, expect, it } from 'vitest'
import {
  MORTGAGE_REMINDER_WINDOW_DAYS,
  addDaysToMortgageDate,
  isMortgageResetDue,
  isMortgageResetPast,
  mortgageReminderDateOnly,
  mortgageReminderIdempotencyKey,
} from '@/lib/mortgageReminders'
import { buildMortgageResetEmail } from '@/server/mail/mortgageResetEmail'
import { buildRateChangeEmail } from '@/server/mail/rateChangeEmail'
import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { formatDateOnly } from '@/lib/rateValidity'

const ORIGIN = 'https://site.test'
const NOW = new Date('2026-12-24T12:00:00.000Z')

describe('mortgage reset reminder rules', () => {
  it('is due from today through today plus 30 days, inclusive', () => {
    const today = mortgageReminderDateOnly(NOW.getTime())
    const lastDay = addDaysToMortgageDate(today, MORTGAGE_REMINDER_WINDOW_DAYS)!
    expect(today).toBe('2026-12-24')
    expect(lastDay).toBe('2027-01-23')
    expect(isMortgageResetDue('2026-12-24', NOW.getTime())).toBe(true)
    expect(isMortgageResetDue('2027-01-23', NOW.getTime())).toBe(true)
    expect(isMortgageResetDue('2027-01-24', NOW.getTime())).toBe(false)
    expect(isMortgageResetDue('2026-12-23', NOW.getTime())).toBe(false)
    expect(isMortgageResetDue('2026-02-30', NOW.getTime())).toBe(false)
    expect(isMortgageResetDue('', NOW.getTime())).toBe(false)
  })

  it('marks yesterday and older as past without touching today', () => {
    expect(isMortgageResetPast('2026-12-23', NOW.getTime())).toBe(true)
    expect(isMortgageResetPast('2026-12-24', NOW.getTime())).toBe(false)
    expect(isMortgageResetPast('2027-05-01', NOW.getTime())).toBe(false)
    expect(isMortgageResetPast('not-a-date', NOW.getTime())).toBe(false)
  })

  it('adds days across month and year boundaries and rejects invalid dates', () => {
    expect(addDaysToMortgageDate('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDaysToMortgageDate('2026-02-28', 1)).toBe('2026-03-01')
    expect(addDaysToMortgageDate('2026-02-30', 1)).toBeNull()
  })

  it('builds a stable idempotency key per user, entry and reset date', () => {
    expect(mortgageReminderIdempotencyKey('user-1', 'entry-1', '2027-01-15')).toBe(
      'mortgage-reset:user-1:entry-1:2027-01-15',
    )
  })
})

describe('mortgage reset reminder email', () => {
  const params = {
    label: 'Home <b>mortgage</b>',
    resetDate: '2027-01-15',
    link: `${ORIGIN}/en/profile#profile-finances`,
    preferencesUrl: `${ORIGIN}/en/profile#profile-alerts`,
    unsubscribeUrl: `${ORIGIN}/api/mortgage-reminders/unsubscribe?token=t1`,
  }

  it('builds an English LTR email with escaped label, date and links only', () => {
    const content = buildMortgageResetEmail({ locale: 'en', ...params })
    const copy = en.translation.alerts.mortgageEmail
    expect(content.subject).toBe(copy.subject.replace('{{label}}', 'Home <b>mortgage</b>'))
    expect(content.html).toContain('dir="ltr"')
    expect(content.html).toContain('&lt;b&gt;mortgage&lt;/b&gt;')
    expect(content.html).not.toContain('<b>mortgage</b>')
    expect(content.html).toContain(formatDateOnly('2027-01-15', 'en-US'))
    expect(content.html).toContain(`href="${params.link}"`)
    expect(content.html).toContain(`href="${params.preferencesUrl}"`)
    expect(content.html).toContain(`href="${params.unsubscribeUrl}"`)
    expect(content.text).toContain(`Mortgage record: Home <b>mortgage</b>`)
    expect(content.text).toContain(`Reset date: ${formatDateOnly('2027-01-15', 'en-US')}`)
    expect(content.text).toContain(params.unsubscribeUrl)
    expect(content.text).not.toContain('900000')
    expect(content.html).not.toContain('4.5%')
    expect(content.text).not.toContain('Monthly payment')
  })

  it('builds a Hebrew RTL email and strips CR/LF from the subject', () => {
    const content = buildMortgageResetEmail({
      locale: 'he',
      ...params,
      label: 'משכנתא\r\nBcc: someone@example.test',
      link: `${ORIGIN}/profile#profile-finances`,
    })
    const copy = he.translation.alerts.mortgageEmail
    expect(content.html).toContain('dir="rtl"')
    expect(content.html).toContain('lang="he"')
    expect(content.subject).not.toMatch(/[\r\n]/)
    expect(content.subject).toBe(
      copy.subject.replace('{{label}}', 'משכנתא Bcc: someone@example.test'),
    )
    expect(content.text).toContain(formatDateOnly('2027-01-15', 'he-IL'))
  })
})

describe('verified rate-change email', () => {
  const change = {
    source: 'average_indexed' as const,
    bucket: 'over25' as const,
    oldValue: 4.25,
    newValue: 4.75,
    changePp: 0.5,
    asOf: '2026-12-01',
    classification: 'official' as const,
    sourceUrl: 'https://www.boi.org.il/information/interestrates/mortgage/',
  }
  const common = {
    preferencesUrl: `${ORIGIN}/en/profile#profile-alerts`,
    unsubscribeUrl: `${ORIGIN}/api/rate-subscriptions/unsubscribe?token=t4`,
  }

  it('shows old/new values, points, as-of date, source and disclaimer in English', () => {
    const content = buildRateChangeEmail({ locale: 'en', changes: [change], ...common })
    const copy = en.translation.alerts.rateEmail
    expect(content.subject).toContain('Verified rate update:')
    expect(content.subject).toContain(en.translation.rates.buckets.over25)
    expect(content.html).toContain('dir="ltr"')
    expect(content.html).toContain(en.translation.alerts.sources.average_indexed)
    expect(content.html).toContain(en.translation.rates.buckets.over25)
    expect(content.html).toContain('4.25%')
    expect(content.html).toContain('4.75%')
    expect(content.html).toContain('+0.50 pp')
    expect(content.html).toContain(formatDateOnly('2026-12-01', 'en-US'))
    expect(content.html).toContain(copy.officialLabel)
    expect(content.html).toContain(change.sourceUrl)
    expect(content.html).toContain(copy.disclaimer)
    expect(content.html).toContain(common.preferencesUrl)
    expect(content.html).toContain(common.unsubscribeUrl)
    expect(content.text).toContain(common.unsubscribeUrl)
  })

  it('uses a digest subject and Hebrew RTL layout for several changes', () => {
    const content = buildRateChangeEmail({
      locale: 'he',
      changes: [
        change,
        {
          ...change,
          source: 'prime',
          bucket: null,
          oldValue: 6,
          newValue: 5.75,
          changePp: -0.25,
          sourceUrl: 'https://www.boi.org.il/prime',
        },
      ],
      preferencesUrl: `${ORIGIN}/profile#profile-alerts`,
      unsubscribeUrl: `${ORIGIN}/api/rate-subscriptions/unsubscribe?token=t5`,
    })
    const copy = he.translation.alerts.rateEmail
    expect(content.subject).toBe(copy.subjectDigest.replace('{{count}}', '2'))
    expect(content.html).toContain('dir="rtl"')
    expect(content.html).toContain(copy.primeTrack)
    expect(content.html).toContain('-0.25 pp')
    expect(content.text).toContain(
      `${copy.unsubscribeLink}: ${ORIGIN}/api/rate-subscriptions/unsubscribe?token=t5`,
    )
  })
})
