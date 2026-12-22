import { describe, expect, it } from 'vitest'
import { buildSupportTicketEmail } from '@/server/mail/supportTicket'
import type { SharedCaseSnapshot } from '@/features/advisor/dealOverview'

const SHARED: SharedCaseSnapshot = {
  label: 'First home',
  propertyValue: 2_000_000,
  equity: 500_000,
  equitySource: 'entered',
  income: 25_000,
  requestedLoan: 1_500_000,
  monthlyPayment: 9_200,
  purpose: 'first',
  tracks: [
    { type: 'fixed', amount: 1_000_000, annualRatePercent: 4, years: 20 },
    { type: 'prime', amount: 500_000, annualRatePercent: 5.5, years: 20 },
  ],
}

function labels(html: string): string[] {
  return [...html.matchAll(/<strong>([^<]+)<\/strong>/g)].map((match) => match[1])
}

describe('buildSupportTicketEmail', () => {
  it('renders the ticket rows and every shared case row in order', () => {
    const content = buildSupportTicketEmail({
      accountName: 'Dana Levi',
      accountEmail: 'dana@example.test',
      subject: 'Question about mix',
      body: 'Please check\nthis mix.',
      sharedCase: SHARED,
    })

    expect(content.subject).toBe('[Support] Question about mix')
    expect(labels(content.html)).toEqual([
      'Ticket',
      'Account Name',
      'Account Email',
      'Message',
      'Shared Case Data',
      'Case Label',
      'Property Value',
      'Equity',
      'Net Monthly Income',
      'Mortgage Amount',
      'First Monthly Payment',
      'Purpose',
      'Track 1',
      'Track 2',
    ])
    expect(content.text).toContain('Property Value: 2,000,000 ILS')
    expect(content.text).toContain('Equity: 500,000 ILS')
    expect(content.text).toContain('Mortgage Amount: 1,500,000 ILS')
    expect(content.text).toContain('First Monthly Payment: 9,200 ILS')
    expect(content.text).toContain('Track 2: prime | 500,000 ILS | rate 5.5% | 20 years')
  })

  it('omits the shared case section when the ticket carries no case data', () => {
    const content = buildSupportTicketEmail({
      accountName: '',
      accountEmail: 'dana@example.test',
      subject: 'General',
      body: 'Hello',
      sharedCase: null,
    })

    expect(labels(content.html)).toEqual(['Ticket', 'Account Name', 'Account Email', 'Message'])
    expect(content.html).not.toContain('Shared Case Data')
    expect(content.text).not.toContain('Shared Case Data')
    expect(content.text).toContain('Account Name: not provided')
  })

  it('renders missing values as not provided and marks derived equity', () => {
    const content = buildSupportTicketEmail({
      accountName: 'Dana',
      accountEmail: 'dana@example.test',
      subject: 'Partial',
      body: 'Hello',
      sharedCase: {
        label: 'Old mix',
        propertyValue: null,
        equity: 500_000,
        equitySource: 'derived',
        income: null,
        requestedLoan: 1_500_000,
        monthlyPayment: 0,
        purpose: null,
        tracks: [],
      },
    })

    expect(content.text).toContain('Property Value: not provided')
    expect(content.text).toContain('Equity: 500,000 ILS (derived from property value minus loan)')
    expect(content.text).toContain('Net Monthly Income: not provided')
    expect(content.text).toContain('Purpose: not provided')
  })

  it('escapes every dynamic value and keeps the subject on one line', () => {
    const content = buildSupportTicketEmail({
      accountName: '<script>alert(1)</script>',
      accountEmail: 'a&b@example.test',
      subject: 'Hello\nBcc: x@example.test',
      body: '<b>bold</b>',
      sharedCase: { ...SHARED, label: '<img src=x onerror=1>' },
    })

    expect(content.subject).toBe('[Support] Hello Bcc: x@example.test')
    expect(content.html).not.toContain('<script>')
    expect(content.html).not.toContain('<img')
    expect(content.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(content.html).toContain('&lt;b&gt;bold&lt;/b&gt;')
    expect(content.html).toContain('a&amp;b@example.test')
  })
})
