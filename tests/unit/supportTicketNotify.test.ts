import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SharedCaseSnapshot } from '@/features/advisor/dealOverview'

const mailClient = vi.hoisted(() => ({ sendMail: vi.fn() }))
const mailConfig = vi.hoisted(() => ({
  canSendMail: vi.fn(),
  getMailConfig: vi.fn(),
  contactRecipient: vi.fn(),
}))
const tickets = vi.hoisted(() => ({ markSupportTicketDelivered: vi.fn() }))

vi.mock('@/server/mail/client', () => mailClient)
vi.mock('@/server/mail/config', () => mailConfig)
vi.mock('@/server/cases/tickets', () => tickets)

import { notifySupportTicket } from '@/server/cases/notify'

const TICKET = {
  id: 'ticket-1',
  subject: 'Help',
  body: 'Question',
  sharedCase: null,
  createdAt: new Date('2026-12-21T10:00:00Z'),
  deliveredAt: null,
}

const SHARED: SharedCaseSnapshot = {
  label: 'First home',
  propertyValue: 2_000_000,
  equity: 500_000,
  equitySource: 'entered',
  income: 25_000,
  requestedLoan: 1_500_000,
  monthlyPayment: 9_200,
  purpose: 'first',
  tracks: [{ type: 'fixed', amount: 1_500_000, annualRatePercent: 4, years: 20 }],
}

beforeEach(() => {
  vi.clearAllMocks()
  mailConfig.canSendMail.mockReturnValue(true)
  mailConfig.getMailConfig.mockReturnValue({})
  mailConfig.contactRecipient.mockReturnValue('inbox@example.test')
  mailClient.sendMail.mockResolvedValue(undefined)
  tickets.markSupportTicketDelivered.mockResolvedValue(true)
})

describe('notifySupportTicket', () => {
  it('skips sending and marks nothing when mail is not configured', async () => {
    mailConfig.canSendMail.mockReturnValue(false)

    const result = await notifySupportTicket('user-1', TICKET, {
      name: 'Dana',
      email: 'dana@example.test',
    })

    expect(result).toBe(false)
    expect(mailClient.sendMail).not.toHaveBeenCalled()
    expect(tickets.markSupportTicketDelivered).not.toHaveBeenCalled()
  })

  it('sends to the support inbox with the account as reply-to and stamps delivery', async () => {
    const result = await notifySupportTicket(
      'user-1',
      { ...TICKET, sharedCase: SHARED },
      { name: 'Dana', email: 'dana@example.test' },
    )

    expect(result).toBe(true)
    expect(mailClient.sendMail).toHaveBeenCalledTimes(1)
    const message = mailClient.sendMail.mock.calls[0][0] as {
      to: string
      replyTo?: string
      subject: string
      text: string
      html: string
    }
    expect(message).toMatchObject({
      to: 'inbox@example.test',
      replyTo: 'dana@example.test',
      subject: '[Support] Help',
    })
    expect(message.text).toContain('Property Value: 2,000,000 ILS')
    expect(message.html).toContain('Shared Case Data')
    expect(tickets.markSupportTicketDelivered).toHaveBeenCalledWith('user-1', 'ticket-1')
  })

  it('omits reply-to when the account address is not address-like', async () => {
    await notifySupportTicket('user-1', TICKET, { name: 'Dana', email: 'not-an-email' })

    const message = mailClient.sendMail.mock.calls[0][0] as { replyTo?: string }
    expect(message.replyTo).toBeUndefined()
  })

  it('returns false and does not stamp delivery when the provider fails', async () => {
    mailClient.sendMail.mockRejectedValue(new Error('send failed'))

    const result = await notifySupportTicket('user-1', TICKET, {
      name: 'Dana',
      email: 'dana@example.test',
    })

    expect(result).toBe(false)
    expect(tickets.markSupportTicketDelivered).not.toHaveBeenCalled()
  })
})
