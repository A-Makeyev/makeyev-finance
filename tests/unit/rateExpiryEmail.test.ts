import { describe, expect, it } from 'vitest'
import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { buildRateExpiryEmail, type RateExpiryEmailAlert } from '@/server/mail/rateExpiry'
import { formatDateOnly } from '@/lib/rateValidity'

const expiring: RateExpiryEmailAlert = {
  label: 'First home',
  issueDate: '2026-01-01',
  expiryDate: '2026-01-25',
  stage: 'expiring',
  daysRemaining: 3,
  link: 'https://site.test/en/profile#saved-mixes',
}

const expired: RateExpiryEmailAlert = {
  label: 'Bank <A>',
  issueDate: '2025-12-28',
  expiryDate: '2026-01-21',
  stage: 'expired',
  daysRemaining: -1,
  link: 'https://site.test/profile#saved-comparisons',
}

function fill(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{{${key}}}`, value),
    template,
  )
}

describe('rate-expiry email', () => {
  it('renders the expiring mail in English with dates, action and link', () => {
    const content = buildRateExpiryEmail({
      locale: 'en',
      alerts: [expiring],
      unsubscribeUrl: 'https://site.test/api/rate-alerts/unsubscribe?token=t1',
    })
    const issue = formatDateOnly(expiring.issueDate, 'en-US')
    const expiry = formatDateOnly(expiring.expiryDate, 'en-US')
    const copy = en.translation.rateAlerts.email

    expect(content.subject).toBe(copy.subjectExpiring)
    expect(content.html).toContain('<html lang="en" dir="ltr">')
    expect(content.html).toContain(copy.heading)
    expect(content.html).toContain(expiring.label)
    expect(content.html).toContain(`${copy.issueDate}:</strong> ${issue}`)
    expect(content.html).toContain(`${copy.expiryDate}:</strong> ${expiry}`)
    expect(content.html).toContain(`${copy.daysRemaining}:</strong> 3 days`)
    expect(content.html).toContain(
      fill(en.translation.calculator.warnings.rateExpiring, { date: expiry }),
    )
    expect(content.html).toContain('https://site.test/en/profile#saved-mixes')
    expect(content.html).toContain(copy.footer)
    expect(content.text).toContain(`${copy.issueDate}: ${issue}`)
    expect(content.text).toContain(copy.openLabel)
  })

  it('renders the expired mail in Hebrew RTL and escapes user labels and URLs', () => {
    const content = buildRateExpiryEmail({
      locale: 'he',
      alerts: [expired],
      unsubscribeUrl: 'https://site.test/api/rate-alerts/unsubscribe?token=t2',
    })
    const issue = formatDateOnly(expired.issueDate, 'he-IL')
    const expiry = formatDateOnly(expired.expiryDate, 'he-IL')
    const copy = he.translation.rateAlerts.email

    expect(content.subject).toBe(copy.subjectExpired)
    expect(content.html).toContain('<html lang="he" dir="rtl">')
    expect(content.html).not.toContain('Bank <A>')
    expect(content.html).toContain('Bank &lt;A&gt;')
    expect(content.html).toContain(issue)
    expect(content.html).toContain(expiry)
    expect(content.html).toContain(`${copy.daysOverdue}:</strong> 1 ימים`)
    expect(content.html).toContain(
      fill(he.translation.calculator.warnings.rateExpired, { date: expiry }),
    )
    expect(content.html).toContain('https://site.test/profile#saved-comparisons')
  })

  it('uses the mixed subject when the digest contains both stages', () => {
    const content = buildRateExpiryEmail({
      locale: 'en',
      alerts: [expiring, expired],
      unsubscribeUrl: 'https://site.test/api/rate-alerts/unsubscribe?token=t3',
    })
    expect(content.subject).toBe(en.translation.rateAlerts.email.subjectMixed)
    expect(content.html).toContain('First home')
    expect(content.html).toContain('Bank &lt;A&gt;')
    expect(content.text).toContain('Bank <A>')
    expect(content.html.match(/First home/g)?.length).toBeGreaterThanOrEqual(1)
  })

  it('escapes dangerous link values instead of interpolating raw HTML', () => {
    const content = buildRateExpiryEmail({
      locale: 'en',
      alerts: [
        {
          ...expiring,
          link: 'https://site.test/?x="><script>alert(1)</script>',
        },
      ],
      unsubscribeUrl: 'https://site.test/api/rate-alerts/unsubscribe?token=t4',
    })
    expect(content.html).not.toContain('<script>')
    expect(content.html).toContain('&lt;script&gt;')
  })
})
