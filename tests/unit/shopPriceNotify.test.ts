import { beforeEach, describe, expect, it, vi } from 'vitest'

const alerts = vi.hoisted(() => ({
  claimPriceDropRecipients: vi.fn(),
  markPriceAlertSent: vi.fn(),
  releasePriceAlertClaim: vi.fn(),
}))
const mail = vi.hoisted(() => ({ sendMail: vi.fn() }))
const mailConfig = vi.hoisted(() => ({ canSendMail: vi.fn() }))
const products = vi.hoisted(() => ({ getStorefrontDesign: vi.fn() }))

vi.mock('@/server/shop/priceAlerts', () => alerts)
vi.mock('@/server/mail/client', () => mail)
vi.mock('@/server/mail/config', () => mailConfig)
vi.mock('@/server/shop/products', () => products)

import { notifyPriceWatchers } from '@/server/shop/priceNotify'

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

describe('notifyPriceWatchers', () => {
  beforeEach(() => {
    alerts.claimPriceDropRecipients.mockReset()
    alerts.markPriceAlertSent.mockReset()
    alerts.releasePriceAlertClaim.mockReset()
    mail.sendMail.mockReset()
    mailConfig.canSendMail.mockReset()

    mailConfig.canSendMail.mockReturnValue(true)
    mail.sendMail.mockResolvedValue(undefined)
    alerts.claimPriceDropRecipients.mockResolvedValue([])
    alerts.claimPriceDropRecipients.mockResolvedValueOnce([subscriber()])
    alerts.claimPriceDropRecipients.mockResolvedValueOnce([])
    products.getStorefrontDesign.mockResolvedValue(null)
  })

  it('mails one subscriber with both prices and records the drop', async () => {
    const summary = await notifyPriceWatchers('are-you-gonna-short-that', 6900, {
      origin: 'https://shop.test',
      now: 1_800_000_000_000,
      previousPriceAgorot: 8900,
    })

    expect(summary).toEqual({ claimed: 1, sent: 1, failed: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    const message = mail.sendMail.mock.calls[0][0]
    expect(message.to).toBe('subscriber@example.com')
    expect(message.subject).toContain('המחיר של')
    expect(message.text).toMatch(/89/)
    expect(message.text).toMatch(/69/)
    expect(message.text).toContain(
      'https://shop.test/shop/products/are-you-gonna-short-that',
    )
    expect(message.text).toContain('/api/shop/price-alerts/unsubscribe?token=unsub-1')
    expect(alerts.markPriceAlertSent).toHaveBeenCalledWith(
      'sub-1',
      'are-you-gonna-short-that:8900:6900',
      1_800_000_000_000,
    )
    expect(alerts.claimPriceDropRecipients).toHaveBeenCalledWith(
      'are-you-gonna-short-that:8900:6900',
      1_800_000_000_000,
      50,
      [],
    )
  })

  it('writes English mail for an English subscriber', async () => {
    alerts.claimPriceDropRecipients.mockReset()
    alerts.claimPriceDropRecipients.mockResolvedValueOnce([subscriber({ locale: 'en' })])
    alerts.claimPriceDropRecipients.mockResolvedValueOnce([])

    await notifyPriceWatchers('are-you-gonna-short-that', 6900, {
      origin: 'https://shop.test',
      previousPriceAgorot: 8900,
    })

    const message = mail.sendMail.mock.calls[0][0]
    expect(message.subject).toContain('The price of')
    expect(message.text).toContain('down from')
    expect(message.text).toContain('https://shop.test/en/shop/products/are-you-gonna-short-that')
  })

  it('mails without a previous price only when the drop is known', async () => {
    const summary = await notifyPriceWatchers('are-you-gonna-short-that', 6900)

    expect(summary).toEqual({ claimed: 0, sent: 0, failed: 0 })
    expect(alerts.claimPriceDropRecipients).not.toHaveBeenCalled()
    expect(mail.sendMail).not.toHaveBeenCalled()
  })

  it('does nothing when mail is not configured', async () => {
    mailConfig.canSendMail.mockReturnValue(false)

    expect(
      await notifyPriceWatchers('are-you-gonna-short-that', 6900, {
        previousPriceAgorot: 8900,
      }),
    ).toEqual({ claimed: 0, sent: 0, failed: 0 })
    expect(alerts.claimPriceDropRecipients).not.toHaveBeenCalled()
    expect(mail.sendMail).not.toHaveBeenCalled()
  })

  it('refuses a price that is not a positive amount', async () => {
    expect(
      await notifyPriceWatchers('are-you-gonna-short-that', 0, { previousPriceAgorot: 8900 }),
    ).toEqual({ claimed: 0, sent: 0, failed: 0 })
    expect(alerts.claimPriceDropRecipients).not.toHaveBeenCalled()
  })

  it('does nothing when the design no longer exists', async () => {
    const summary = await notifyPriceWatchers('gone-design', 6900, {
      previousPriceAgorot: 8900,
    })

    expect(summary).toEqual({ claimed: 0, sent: 0, failed: 0 })
    expect(mail.sendMail).not.toHaveBeenCalled()
  })

  it('keeps reading batches until the list is exhausted', async () => {
    alerts.claimPriceDropRecipients.mockReset()
    alerts.claimPriceDropRecipients.mockResolvedValueOnce([subscriber({ _id: 'a' })])
    alerts.claimPriceDropRecipients.mockResolvedValueOnce([subscriber({ _id: 'b' })])
    alerts.claimPriceDropRecipients.mockResolvedValueOnce([])

    const summary = await notifyPriceWatchers('are-you-gonna-short-that', 6900, {
      previousPriceAgorot: 8900,
      limit: 1,
    })

    expect(summary).toEqual({ claimed: 2, sent: 2, failed: 0 })
    expect(alerts.claimPriceDropRecipients).toHaveBeenCalledTimes(3)
    // The second batch excludes the address already tried in the first one.
    expect(alerts.claimPriceDropRecipients.mock.calls[1][3]).toEqual(['a'])
  })

  it('uses a database design when it is not built in', async () => {
    products.getStorefrontDesign.mockResolvedValue({
      slug: 'custom-design',
      name: 'Custom Design',
    })

    expect(
      (await notifyPriceWatchers('custom-design', 6900, { previousPriceAgorot: 8900 })).sent,
    ).toBe(1)
    expect(mail.sendMail.mock.calls[0][0].subject).toContain('Custom Design')
  })

  it('returns a failed send to the pool and does not record the drop', async () => {
    mail.sendMail.mockRejectedValue(new Error('provider down'))

    expect(
      await notifyPriceWatchers('are-you-gonna-short-that', 6900, {
        previousPriceAgorot: 8900,
      }),
    ).toEqual({ claimed: 1, sent: 0, failed: 1 })
    expect(alerts.markPriceAlertSent).not.toHaveBeenCalled()
    expect(alerts.releasePriceAlertClaim).toHaveBeenCalledWith('sub-1', expect.any(Number))
  })
})
