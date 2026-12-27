import { beforeEach, describe, expect, it, vi } from 'vitest'

const consents = vi.hoisted(() => ({
  claimMarketingRecipients: vi.fn(),
  markMarketingBroadcastSent: vi.fn(),
  releaseMarketingClaim: vi.fn(),
}))
const mail = vi.hoisted(() => ({ sendMail: vi.fn() }))
const mailConfig = vi.hoisted(() => ({ canSendMail: vi.fn() }))

vi.mock('@/server/shop/marketing', () => consents)
vi.mock('@/server/mail/client', () => mail)
vi.mock('@/server/mail/config', () => mailConfig)

import { sendMarketingBroadcast } from '@/server/shop/marketingBroadcast'
import {
  buildMarketingBroadcastEmail,
  buildMarketingConfirmEmail,
} from '@/server/mail/shopMarketing'

function consent(overrides: Record<string, unknown> = {}) {
  return {
    _id: 'consent-1',
    email: 'subscriber@example.com',
    locale: 'en' as const,
    status: 'active' as const,
    unsubscribeToken: 'unsub-1',
    ...overrides,
  }
}

describe('marketing mail builders', () => {
  it('labels the broadcast as an advertisement in the subject and at the start', () => {
    const content = buildMarketingBroadcastEmail({
      locale: 'en',
      subject: 'Sale this week',
      message: 'Twenty percent off everything.',
      shopUrl: 'https://shop.test/en/shop',
      unsubscribeUrl: 'https://shop.test/api/shop/marketing/unsubscribe?token=unsub-1',
    })

    expect(content.subject).toBe('Advertisement: Sale this week')
    expect(content.text.split('\n')[0]).toBe('Advertisement')
    expect(content.text).toContain('Sale this week')
    expect(content.text).toContain('Makeyev Finance')
    expect(content.text).toContain('0527729974')
    expect(content.text).toContain('anatoly.makeyev@gmail.com')
    expect(content.text).toContain(
      'https://shop.test/api/shop/marketing/unsubscribe?token=unsub-1',
    )
    const labelAt = content.html.indexOf('Advertisement</p>')
    const headingAt = content.html.indexOf('<h1')
    expect(labelAt).toBeGreaterThan(-1)
    expect(headingAt).toBeGreaterThan(labelAt)
  })

  it('uses the Hebrew advertisement label in the Hebrew broadcast', () => {
    const content = buildMarketingBroadcastEmail({
      locale: 'he',
      subject: 'מבצע סוף שנה',
      message: 'הכל ב-20% הנחה.',
      shopUrl: 'https://shop.test/shop',
      unsubscribeUrl: 'https://shop.test/api/shop/marketing/unsubscribe?token=unsub-1',
    })

    expect(content.subject).toBe('פרסומת: מבצע סוף שנה')
    expect(content.text.split('\n')[0]).toBe('פרסומת')
  })

  it('does not double the label when the admin already wrote it', () => {
    const content = buildMarketingBroadcastEmail({
      locale: 'en',
      subject: 'Advertisement: Sale',
      message: 'Twenty percent off.',
      shopUrl: 'https://shop.test/en/shop',
      unsubscribeUrl: 'https://shop.test/api/shop/marketing/unsubscribe?token=unsub-1',
    })

    expect(content.subject).toBe('Advertisement: Sale')
  })

  it('escapes admin HTML in the broadcast', () => {
    const content = buildMarketingBroadcastEmail({
      locale: 'en',
      subject: 'Sale <b>now</b>',
      message: 'Click <script>x</script>',
      shopUrl: 'https://shop.test/en/shop',
      unsubscribeUrl: 'https://shop.test/api/shop/marketing/unsubscribe?token=unsub-1',
    })

    expect(content.subject).toContain('<b>')
    expect(content.html).toContain('&lt;script&gt;')
    expect(content.html).not.toContain('<script>')
  })

  it('builds a plain confirmation mail with both links', () => {
    const content = buildMarketingConfirmEmail({
      locale: 'he',
      confirmUrl: 'https://shop.test/api/shop/marketing/confirm?token=confirm-1',
      unsubscribeUrl: 'https://shop.test/api/shop/marketing/unsubscribe?token=unsub-1',
    })

    expect(content.subject).not.toContain('פרסומת')
    expect(content.text).toContain(
      'https://shop.test/api/shop/marketing/confirm?token=confirm-1',
    )
    expect(content.text).toContain(
      'https://shop.test/api/shop/marketing/unsubscribe?token=unsub-1',
    )
  })
})

describe('sendMarketingBroadcast', () => {
  beforeEach(() => {
    consents.claimMarketingRecipients.mockReset()
    consents.markMarketingBroadcastSent.mockReset()
    consents.releaseMarketingClaim.mockReset()
    mail.sendMail.mockReset()
    mailConfig.canSendMail.mockReset()

    mailConfig.canSendMail.mockReturnValue(true)
    mail.sendMail.mockResolvedValue(undefined)
    consents.claimMarketingRecipients.mockResolvedValue([])
    consents.claimMarketingRecipients.mockResolvedValueOnce([consent()])
  })

  it('mails active marketing consent rows with the withdrawal link and records the send', async () => {
    const summary = await sendMarketingBroadcast('Sale this week', 'Everything is 20% off.', {
      origin: 'https://shop.test',
      now: 1_800_000_000_000,
      key: 'marketing:1',
    })

    expect(summary).toEqual({ claimed: 1, sent: 1, failed: 0 })
    const message = mail.sendMail.mock.calls[0][0]
    expect(message.to).toBe('subscriber@example.com')
    expect(message.subject).toBe('Advertisement: Sale this week')
    expect(message.text).toContain('Everything is 20% off.')
    expect(message.text).toContain('https://shop.test/en/shop')
    expect(message.text).toContain('/api/shop/marketing/unsubscribe?token=unsub-1')
    expect(consents.markMarketingBroadcastSent).toHaveBeenCalledWith(
      'consent-1',
      'marketing:1',
      1_800_000_000_000,
    )
  })

  it('writes each recipient in their own language', async () => {
    consents.claimMarketingRecipients.mockReset()
    consents.claimMarketingRecipients.mockResolvedValueOnce([
      consent({ locale: 'he' }),
    ])
    consents.claimMarketingRecipients.mockResolvedValueOnce([])

    await sendMarketingBroadcast('מבצע', 'הכל ב-20% הנחה.', { origin: 'https://shop.test' })

    const message = mail.sendMail.mock.calls[0][0]
    expect(message.subject).toBe('פרסומת: מבצע')
    expect(message.text).toContain('https://shop.test/shop')
  })

  it('sends in batches and stops when the list is empty', async () => {
    consents.claimMarketingRecipients.mockReset()
    consents.claimMarketingRecipients.mockResolvedValueOnce([consent({ _id: 'a' })])
    consents.claimMarketingRecipients.mockResolvedValueOnce([consent({ _id: 'b' })])
    consents.claimMarketingRecipients.mockResolvedValueOnce([])

    const summary = await sendMarketingBroadcast('Sale', 'Twenty percent off.', { limit: 1 })

    expect(summary).toEqual({ claimed: 2, sent: 2, failed: 0 })
    expect(consents.claimMarketingRecipients).toHaveBeenCalledTimes(3)
    expect(consents.claimMarketingRecipients.mock.calls[1][3]).toEqual(['a'])
  })

  it('does nothing when mail is not configured', async () => {
    mailConfig.canSendMail.mockReturnValue(false)

    expect(await sendMarketingBroadcast('Sale', 'Twenty percent off.')).toEqual({
      claimed: 0,
      sent: 0,
      failed: 0,
    })
    expect(consents.claimMarketingRecipients).not.toHaveBeenCalled()
  })

  it('refuses an empty subject or message', async () => {
    expect(await sendMarketingBroadcast('  ', 'Body')).toEqual({
      claimed: 0,
      sent: 0,
      failed: 0,
    })
    expect(await sendMarketingBroadcast('Subject', '   ')).toEqual({
      claimed: 0,
      sent: 0,
      failed: 0,
    })
    expect(consents.claimMarketingRecipients).not.toHaveBeenCalled()
  })

  it('releases a failed send so it stays due', async () => {
    mail.sendMail.mockRejectedValue(new Error('provider down'))

    expect(await sendMarketingBroadcast('Sale', 'Twenty percent off.')).toEqual({
      claimed: 1,
      sent: 0,
      failed: 1,
    })
    expect(consents.markMarketingBroadcastSent).not.toHaveBeenCalled()
    expect(consents.releaseMarketingClaim).toHaveBeenCalled()
  })

  it('attaches the admin image inline when one is given', async () => {
    await sendMarketingBroadcast('Sale', 'Twenty percent off.', {
      image: {
        filename: 'sale.png',
        contentType: 'image/png',
        content: 'aGVsbG8=',
      },
    })

    const message = mail.sendMail.mock.calls[0][0]
    expect(message.html).toContain('cid:broadcast-image')
    expect(message.attachments).toEqual([
      {
        filename: 'sale.png',
        content: 'aGVsbG8=',
        contentType: 'image/png',
        contentId: 'broadcast-image',
      },
    ])
  })
})
