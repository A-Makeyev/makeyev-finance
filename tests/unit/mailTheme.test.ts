import { describe, expect, it } from 'vitest'
import { SITE } from '@/config/siteConfig'
import { buildVerificationEmail } from '@/server/auth/email'
import { buildContactEmail } from '@/server/mail/contact'
import { buildInsuranceReminderEmail } from '@/server/mail/insuranceReminder'
import { buildMortgageResetEmail } from '@/server/mail/mortgageResetEmail'
import { buildRateChangeEmail } from '@/server/mail/rateChangeEmail'
import { buildRateExpiryEmail } from '@/server/mail/rateExpiry'
import { buildCancellationEmail } from '@/server/mail/shopCancellation'
import {
  buildMarketingBroadcastEmail,
  buildMarketingConfirmEmail,
} from '@/server/mail/shopMarketing'
import { buildShippedEmail } from '@/server/mail/shopOrder'
import {
  buildPriceConfirmEmail,
  buildPriceDropEmail,
  buildStockReturnEmail,
} from '@/server/mail/shopPrice'
import { buildReceiptEmail } from '@/server/mail/shopReceipt'
import { buildStockBackEmail, buildStockConfirmationEmail } from '@/server/mail/shopStock'
import { buildSupportTicketEmail } from '@/server/mail/supportTicket'
import { buildTaskReminderEmail } from '@/server/mail/taskReminder'
import {
  MAIL_THEME,
  mailButton,
  mailHeading,
  mailLink,
  mailRule,
  renderMailShell,
} from '@/server/mail/theme'

describe('mail theme shell', () => {
  it('renders the card with direction repeated on html, body, table and cell', () => {
    const hebrew = renderMailShell({
      lang: 'he',
      dir: 'rtl',
      title: '<Title>',
      content: '<p>Body</p>',
    })
    expect(hebrew).toContain('<!doctype html>')
    expect(hebrew).toContain('<html lang="he" dir="rtl">')
    expect(hebrew).toContain('<title>&lt;Title&gt;</title>')
    expect(hebrew).toContain('<body dir="rtl"')
    expect(hebrew).toContain('<table role="presentation" width="100%" dir="rtl"')
    expect(hebrew).toContain('<td dir="rtl"')
    expect(hebrew).toContain('text-align:right')
    expect(hebrew).not.toContain('text-align:start')
    expect(hebrew).toContain(`background-color:${MAIL_THEME.page}`)
    expect(hebrew).toContain('border-radius:16px')
    expect(hebrew).toContain(`>${SITE.name}</span>`)
    expect(hebrew).toContain('<p>Body</p>')

    const english = renderMailShell({ lang: 'en', dir: 'ltr', title: 'T', content: 'C' })
    expect(english).toContain('<html lang="en" dir="ltr">')
    expect(english).toContain('<body dir="ltr"')
    expect(english).toContain('<table role="presentation" width="100%" dir="ltr"')
    expect(english).toContain('<td dir="ltr"')
    expect(english).toContain('text-align:left')
    expect(english).not.toContain('text-align:right')
  })

  it('supports a wider card for digest mails', () => {
    const html = renderMailShell({
      lang: 'en',
      dir: 'ltr',
      title: 'Digest',
      content: '',
      maxWidth: 620,
    })
    expect(html).toContain('max-width:620px;margin:0 auto;')
  })

  it('escapes headings, buttons and links at the shared boundary', () => {
    expect(mailHeading('<b>Hi</b>')).toContain('&lt;b&gt;Hi&lt;/b&gt;')
    expect(mailHeading('<b>Hi</b>')).not.toContain('<b>Hi</b>')

    const block = mailButton('https://x.test/?a="b"', '<Go>', { block: true })
    expect(block).toContain('href="https://x.test/?a=&quot;b&quot;"')
    expect(block).toContain('&lt;Go&gt;')
    expect(block).toContain('display:block;width:100%;box-sizing:border-box')
    expect(block).toContain('text-align:center')

    const inline = mailButton('https://x.test/', 'Open')
    expect(inline).toContain('display:inline-block')
    expect(inline).not.toContain('width:100%')

    const link = mailLink('https://x.test/?a=1&b=2', 'Manage')
    expect(link).toContain('href="https://x.test/?a=1&amp;b=2"')
    expect(link).toContain('rel="noopener noreferrer"')
    expect(link).toContain(`color:${MAIL_THEME.ink}`)
    expect(mailLink('https://x.test/', 'Leave', { muted: true })).toContain(
      `color:${MAIL_THEME.muted}`,
    )
    expect(mailRule()).toContain(`border-top:1px solid ${MAIL_THEME.line}`)
  })
})

describe('every email builder shares the card', () => {
  const samples = [
    buildVerificationEmail('english', 'https://site.test/verify').html,
    buildReceiptEmail({
      locale: 'en',
      referenceId: 'ref-1',
      items: [{ name: 'Design', size: 'M', quantity: 1, unitPrice: 89 }],
      shipping: 0,
      total: 89,
      cancelUrl: 'https://site.test/en/shop/cancellation',
    }).html,
    buildShippedEmail({
      locale: 'he',
      referenceId: 'ref-1',
      items: [{ name: 'Design', size: 'M', quantity: 1 }],
      carrier: null,
      trackingNumber: null,
    }).html,
    buildCancellationEmail({
      locale: 'en',
      referenceId: 'ref-1',
      receivedAt: new Date('2026-12-29T10:00:00Z'),
    }).html,
    buildMarketingConfirmEmail({
      locale: 'he',
      confirmUrl: 'https://site.test/confirm',
      unsubscribeUrl: 'https://site.test/unsubscribe',
    }).html,
    buildMarketingBroadcastEmail({
      locale: 'en',
      subject: 'Sale',
      message: 'Body',
      shopUrl: 'https://site.test/shop',
      unsubscribeUrl: 'https://site.test/unsubscribe',
    }).html,
    buildPriceConfirmEmail({
      locale: 'en',
      confirmUrl: 'https://site.test/confirm',
      unsubscribeUrl: 'https://site.test/unsubscribe',
    }).html,
    buildPriceDropEmail({
      locale: 'en',
      designName: 'Design',
      oldPriceAgorot: 8900,
      newPriceAgorot: 6900,
      productUrl: 'https://site.test/product',
      unsubscribeUrl: 'https://site.test/unsubscribe',
    }).html,
    buildStockReturnEmail({
      locale: 'en',
      size: 'M',
      shopUrl: 'https://site.test/shop',
      unsubscribeUrl: 'https://site.test/unsubscribe',
    }).html,
    buildStockConfirmationEmail({
      locale: 'he',
      designName: 'Design',
      size: 'M',
      confirmUrl: 'https://site.test/confirm',
      unsubscribeUrl: 'https://site.test/unsubscribe',
    }).html,
    buildStockBackEmail({
      locale: 'he',
      designName: 'Design',
      size: 'M',
      productUrl: 'https://site.test/product',
      unsubscribeUrl: 'https://site.test/unsubscribe',
    }).html,
    buildRateExpiryEmail({
      locale: 'he',
      alerts: [
        {
          label: 'Mix',
          issueDate: '2026-12-01',
          expiryDate: '2026-12-25',
          stage: 'expiring',
          daysRemaining: 3,
          link: 'https://site.test/profile',
        },
      ],
      unsubscribeUrl: 'https://site.test/unsubscribe',
    }).html,
    buildRateChangeEmail({
      locale: 'en',
      changes: [
        {
          source: 'prime',
          bucket: null,
          oldValue: 6,
          newValue: 5.75,
          changePp: -0.25,
          asOf: '2026-12-01',
          classification: 'official',
          sourceUrl: 'https://site.test/source',
        },
      ],
      preferencesUrl: 'https://site.test/preferences',
      unsubscribeUrl: 'https://site.test/unsubscribe',
    }).html,
    buildMortgageResetEmail({
      locale: 'he',
      label: 'Mortgage',
      resetDate: '2027-01-15',
      link: 'https://site.test/profile',
      preferencesUrl: 'https://site.test/preferences',
      unsubscribeUrl: 'https://site.test/unsubscribe',
    }).html,
    buildInsuranceReminderEmail({
      locale: 'en',
      label: 'Policy',
      provider: 'Provider',
      policyType: 'life',
      renewalDate: '2027-01-15',
      link: 'https://site.test/profile',
    }).html,
    buildTaskReminderEmail({
      locale: 'en',
      priority: 'high',
      title: 'Call client',
      dueAt: new Date('2026-12-29T10:00:00Z'),
      timeZone: 'Asia/Jerusalem',
      link: 'https://site.test/advisor',
    }).html,
    buildContactEmail({
      name: 'Dana',
      phone: '050-1234567',
      email: 'dana@example.test',
      message: 'Hello',
    }).html,
    buildSupportTicketEmail({
      accountName: 'Dana',
      accountEmail: 'dana@example.test',
      subject: 'Help',
      body: 'Hello',
      sharedCase: null,
    }).html,
  ]

  it('uses the shared page, card and wordmark and drops the old harsh table chrome', () => {
    for (const html of samples) {
      expect(html).toContain(`background-color:${MAIL_THEME.page}`)
      expect(html).toContain('border-radius:16px')
      expect(html).toContain(`>${SITE.name}</span>`)
      expect(html).toMatch(/<html lang="(he|en)" dir="(rtl|ltr)">/)
      expect(html).not.toContain('#555555')
      expect(html).not.toContain('#2A85BE')
    }
  })
})
