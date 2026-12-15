import { beforeEach, describe, expect, it, vi } from 'vitest'

const alerts = vi.hoisted(() => ({
  claimBroadcastRecipients: vi.fn(),
  markBroadcastSent: vi.fn(),
  releasePriceAlertClaim: vi.fn(),
}))
const mail = vi.hoisted(() => ({ sendMail: vi.fn() }))
const mailConfig = vi.hoisted(() => ({ canSendMail: vi.fn() }))

vi.mock('@/server/shop/priceAlerts', () => alerts)
vi.mock('@/server/mail/client', () => mail)
vi.mock('@/server/mail/config', () => mailConfig)

import { sendPriceBroadcast } from '@/server/shop/priceBroadcast'

function subscriber(overrides: Record<string, unknown> = {}) {
  return {
    _id: 'sub-1',
    email: 'subscriber@example.com',
    locale: 'he' as const,
    status: 'notifying' as const,
    unsubscribeToken: 'unsub-1',
    ...overrides,
  }
}

describe('sendPriceBroadcast', () => {
  beforeEach(() => {
    alerts.claimBroadcastRecipients.mockReset()
    alerts.markBroadcastSent.mockReset()
    alerts.releasePriceAlertClaim.mockReset()
    mail.sendMail.mockReset()
    mailConfig.canSendMail.mockReset()

    mailConfig.canSendMail.mockReturnValue(true)
    mail.sendMail.mockResolvedValue(undefined)
    alerts.claimBroadcastRecipients.mockResolvedValue([])
    alerts.claimBroadcastRecipients.mockResolvedValueOnce([subscriber()])
  })

  it('mails the admin message with an unsubscribe link and records the send', async () => {
    const summary = await sendPriceBroadcast('Sale this week', 'Everything is 20% off.', {
      origin: 'https://shop.test',
      now: 1_800_000_000_000,
      key: 'broadcast:1',
    })

    expect(summary).toEqual({ claimed: 1, sent: 1, failed: 0 })
    const message = mail.sendMail.mock.calls[0][0]
    expect(message.to).toBe('subscriber@example.com')
    expect(message.subject).toBe('Sale this week')
    expect(message.text).toContain('Everything is 20% off.')
    expect(message.text).toContain('https://shop.test/shop')
    expect(message.text).toContain('/api/shop/price-alerts/unsubscribe?token=unsub-1')
    expect(alerts.markBroadcastSent).toHaveBeenCalledWith(
      'sub-1',
      'broadcast:1',
      1_800_000_000_000,
    )
  })

  it('writes each subscriber in their own language', async () => {
    alerts.claimBroadcastRecipients.mockReset()
    alerts.claimBroadcastRecipients.mockResolvedValueOnce([subscriber({ locale: 'en' })])
    alerts.claimBroadcastRecipients.mockResolvedValueOnce([])

    await sendPriceBroadcast('Sale', 'Twenty percent off.', { origin: 'https://shop.test' })

    const message = mail.sendMail.mock.calls[0][0]
    expect(message.text).toContain('Visit the shop: https://shop.test/en/shop')
    expect(message.subject).toBe('Sale')
  })

  it('sends in batches and stops when the list is empty', async () => {
    alerts.claimBroadcastRecipients.mockReset()
    alerts.claimBroadcastRecipients.mockResolvedValueOnce([subscriber({ _id: 'a' })])
    alerts.claimBroadcastRecipients.mockResolvedValueOnce([subscriber({ _id: 'b' })])
    alerts.claimBroadcastRecipients.mockResolvedValueOnce([])

    const summary = await sendPriceBroadcast('Sale', 'Twenty percent off.', { limit: 1 })

    expect(summary).toEqual({ claimed: 2, sent: 2, failed: 0 })
    expect(alerts.claimBroadcastRecipients).toHaveBeenCalledTimes(3)
    expect(alerts.claimBroadcastRecipients.mock.calls[1][3]).toEqual(['a'])
  })

  it('does nothing when mail is not configured', async () => {
    mailConfig.canSendMail.mockReturnValue(false)

    expect(await sendPriceBroadcast('Sale', 'Twenty percent off.')).toEqual({
      claimed: 0,
      sent: 0,
      failed: 0,
    })
    expect(alerts.claimBroadcastRecipients).not.toHaveBeenCalled()
  })

  it('refuses an empty subject or message', async () => {
    expect(await sendPriceBroadcast('  ', 'Body')).toEqual({ claimed: 0, sent: 0, failed: 0 })
    expect(await sendPriceBroadcast('Subject', '   ')).toEqual({
      claimed: 0,
      sent: 0,
      failed: 0,
    })
    expect(alerts.claimBroadcastRecipients).not.toHaveBeenCalled()
  })

  it('releases a failed send so it stays due', async () => {
    mail.sendMail.mockRejectedValue(new Error('provider down'))

    expect(await sendPriceBroadcast('Sale', 'Twenty percent off.')).toEqual({
      claimed: 1,
      sent: 0,
      failed: 1,
    })
    expect(alerts.markBroadcastSent).not.toHaveBeenCalled()
    expect(alerts.releasePriceAlertClaim).toHaveBeenCalled()
  })

  it('attaches the admin image inline when one is given', async () => {
    await sendPriceBroadcast('Sale', 'Twenty percent off.', {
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

  it('sends no image markup or attachment without one', async () => {
    await sendPriceBroadcast('Sale', 'Twenty percent off.')

    const message = mail.sendMail.mock.calls[0][0]
    expect(message.html).not.toContain('cid:broadcast-image')
    expect(message.attachments).toBeUndefined()
  })

  it('escapes admin HTML written in the message', async () => {
    await sendPriceBroadcast('Sale <b>now</b>', 'Click <script>x</script>')

    const message = mail.sendMail.mock.calls[0][0]
    expect(message.subject).toContain('<b>')
    expect(message.html).toContain('&lt;script&gt;')
    expect(message.html).not.toContain('<script>')
  })
})
