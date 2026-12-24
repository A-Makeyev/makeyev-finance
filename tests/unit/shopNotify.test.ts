import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ShopOrderDoc } from '@/server/shop/types'

const repo = vi.hoisted(() => ({
  findShopOrderByReference: vi.fn(),
  markShopOrderShippedNotified: vi.fn(),
  markShopOrderReceiptNotified: vi.fn(),
}))
const mail = vi.hoisted(() => ({ sendMail: vi.fn() }))
const mailConfig = vi.hoisted(() => ({ canSendMail: vi.fn() }))
const products = vi.hoisted(() => ({ getProductDoc: vi.fn() }))

vi.mock('@/server/shop/repo', () => repo)
vi.mock('@/server/mail/client', () => mail)
vi.mock('@/server/mail/config', () => mailConfig)
vi.mock('@/server/shop/products', () => products)

import {
  notifyCancellationReceived,
  notifyPaidOrder,
  notifyShippedOrder,
} from '@/server/shop/notify'
import { buildShippedEmail } from '@/server/mail/shopOrder'

function order(overrides: Partial<ShopOrderDoc> = {}): ShopOrderDoc {
  return {
    referenceId: 'ref-1',
    paypalOrderId: 'ORDER-1',
    paypalCaptureId: 'CAPTURE-1',
    userId: null,
    items: [
      { productId: 'stonks-only-go-up', size: 'M', quantity: 2, unitPrice: 89 },
      { productId: 'bought-the-dip', size: 'XL', quantity: 1, unitPrice: 89 },
    ],
    shipping: 15,
    total: 282,
    currency: 'ILS',
    status: 'paid',
    stockReserved: 3,
    holdExpiresAt: null,
    fulfillmentStatus: 'shipped',
    carrier: 'Israel Post',
    trackingNumber: 'IL123456789',
    locale: 'he',
    buyerEmail: 'buyer@example.com',
    shippingAddress: null,
    createdAt: new Date('2026-11-01T08:00:00Z'),
    paidAt: new Date('2026-11-02T10:30:00Z'),
    ...overrides,
  }
}

describe('notifyShippedOrder', () => {
  beforeEach(() => {
    repo.findShopOrderByReference.mockReset()
    repo.markShopOrderShippedNotified.mockReset()
    repo.markShopOrderReceiptNotified.mockReset()
    mail.sendMail.mockReset()
    mailConfig.canSendMail.mockReset()
    products.getProductDoc.mockReset()
    repo.findShopOrderByReference.mockResolvedValue(order())
    repo.markShopOrderShippedNotified.mockResolvedValue(true)
    repo.markShopOrderReceiptNotified.mockResolvedValue(true)
    mail.sendMail.mockResolvedValue(undefined)
    mailConfig.canSendMail.mockReturnValue(true)
    products.getProductDoc.mockImplementation(async (slug: string) => {
      if (slug === 'stonks-only-go-up') return { name: 'Stonks Only Go Up' }
      if (slug === 'bought-the-dip') return { name: 'Bought the Dip' }
      return null
    })
  })

  it('sends one localized mail and records it', async () => {
    expect(await notifyShippedOrder('ref-1')).toBe('sent')

    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    const message = mail.sendMail.mock.calls[0][0]
    expect(message.to).toBe('buyer@example.com')
    expect(message.subject).toContain('ההזמנה שלכם נשלחה')
    expect(message.text).toContain('Stonks Only Go Up | M | 2')
    expect(message.text).toContain('Bought the Dip | XL | 1')
    expect(message.text).toContain('Israel Post')
    expect(message.text).toContain('IL123456789')
    expect(repo.markShopOrderShippedNotified).toHaveBeenCalledWith('ref-1')
  })

  it('uses the buyer order language, not the admin language', async () => {
    repo.findShopOrderByReference.mockResolvedValue(order({ locale: 'en' }))

    expect(await notifyShippedOrder('ref-1')).toBe('sent')
    const message = mail.sendMail.mock.calls[0][0]
    expect(message.subject).toContain('Your order has shipped')
    expect(message.text).toContain('Thank you for shopping')
  })

  it('is idempotent once the buyer was notified', async () => {
    repo.findShopOrderByReference.mockResolvedValue(
      order({ shippedNotifiedAt: new Date('2026-11-03T09:00:00Z') }),
    )

    expect(await notifyShippedOrder('ref-1')).toBe('skipped')
    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(repo.markShopOrderShippedNotified).not.toHaveBeenCalled()
  })

  it('does nothing for an unpaid, unshipped or unknown order', async () => {
    repo.findShopOrderByReference.mockResolvedValue(order({ status: 'created' }))
    expect(await notifyShippedOrder('ref-1')).toBe('not_found')

    repo.findShopOrderByReference.mockResolvedValue(order({ fulfillmentStatus: 'packed' }))
    expect(await notifyShippedOrder('ref-1')).toBe('skipped')

    repo.findShopOrderByReference.mockResolvedValue(order({ buyerEmail: null }))
    expect(await notifyShippedOrder('ref-1')).toBe('skipped')

    mail.sendMail.mockClear()
    expect(mail.sendMail).not.toHaveBeenCalled()
  })

  it('skips a buyer address that does not look like an address', async () => {
    repo.findShopOrderByReference.mockResolvedValue(order({ buyerEmail: 'not-an-address' }))

    expect(await notifyShippedOrder('ref-1')).toBe('skipped')
    expect(mail.sendMail).not.toHaveBeenCalled()
  })

  it('skips when mail is not configured and does not mark it sent', async () => {
    mailConfig.canSendMail.mockReturnValue(false)

    expect(await notifyShippedOrder('ref-1')).toBe('skipped')
    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(repo.markShopOrderShippedNotified).not.toHaveBeenCalled()
  })

  it('leaves the notification unmarked when the provider fails', async () => {
    mail.sendMail.mockRejectedValue(new Error('provider down'))

    expect(await notifyShippedOrder('ref-1')).toBe('skipped')
    expect(repo.markShopOrderShippedNotified).not.toHaveBeenCalled()
  })
})

describe('notifyPaidOrder', () => {
  beforeEach(() => {
    repo.findShopOrderByReference.mockReset()
    repo.markShopOrderReceiptNotified.mockReset()
    mail.sendMail.mockReset()
    mailConfig.canSendMail.mockReset()
    products.getProductDoc.mockReset()
    repo.findShopOrderByReference.mockResolvedValue(order())
    repo.markShopOrderReceiptNotified.mockResolvedValue(true)
    mail.sendMail.mockResolvedValue(undefined)
    mailConfig.canSendMail.mockReturnValue(true)
    products.getProductDoc.mockImplementation(async (slug: string) => {
      if (slug === 'stonks-only-go-up') return { name: 'Stonks Only Go Up' }
      if (slug === 'bought-the-dip') return { name: 'Bought the Dip' }
      return null
    })
  })

  it('sends one receipt for a paid order and records it', async () => {
    expect(await notifyPaidOrder('ref-1')).toBe('sent')

    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    const message = mail.sendMail.mock.calls[0][0]
    expect(message.to).toBe('buyer@example.com')
    expect(message.subject).toContain('אושרה')
    expect(message.text).toContain('Stonks Only Go Up | M | 2')
    expect(message.text).toContain('Bought the Dip | XL | 1')
    expect(message.text).toContain('282')
    expect(repo.markShopOrderReceiptNotified).toHaveBeenCalledWith('ref-1')
  })

  it('uses the buyer order language, not the admin language', async () => {
    repo.findShopOrderByReference.mockResolvedValue(order({ locale: 'en' }))

    expect(await notifyPaidOrder('ref-1')).toBe('sent')
    const message = mail.sendMail.mock.calls[0][0]
    expect(message.subject).toContain('confirmed')
    expect(message.text).toContain('Thank you for shopping')
  })

  it('adds the cancellation link in the buyer language to the receipt', async () => {
    repo.findShopOrderByReference.mockResolvedValue(order({ locale: 'en' }))
    expect(await notifyPaidOrder('ref-1')).toBe('sent')
    expect(mail.sendMail.mock.calls[0][0].text).toContain('/en/shop/cancellation')

    mail.sendMail.mockClear()
    repo.findShopOrderByReference.mockResolvedValue(order({ locale: 'he' }))
    expect(await notifyPaidOrder('ref-1')).toBe('sent')
    const hebrew = mail.sendMail.mock.calls[0][0].text
    expect(hebrew).toContain('/shop/cancellation')
    expect(hebrew).not.toContain('/en/shop/cancellation')
  })

  it('is idempotent once the receipt was sent', async () => {
    repo.findShopOrderByReference.mockResolvedValue(
      order({ receiptNotifiedAt: new Date('2026-11-02T10:31:00Z') }),
    )

    expect(await notifyPaidOrder('ref-1')).toBe('skipped')
    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(repo.markShopOrderReceiptNotified).not.toHaveBeenCalled()
  })

  it('does nothing for an unpaid or unknown order', async () => {
    repo.findShopOrderByReference.mockResolvedValue(order({ status: 'created' }))
    expect(await notifyPaidOrder('ref-1')).toBe('not_found')

    repo.findShopOrderByReference.mockResolvedValue(null)
    expect(await notifyPaidOrder('ref-404')).toBe('not_found')

    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(repo.markShopOrderReceiptNotified).not.toHaveBeenCalled()
  })

  it('skips a buyer address that does not look like an address', async () => {
    repo.findShopOrderByReference.mockResolvedValue(order({ buyerEmail: 'not-an-address' }))

    expect(await notifyPaidOrder('ref-1')).toBe('skipped')
    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(repo.markShopOrderReceiptNotified).not.toHaveBeenCalled()
  })

  it('skips when mail is not configured and does not mark it sent', async () => {
    mailConfig.canSendMail.mockReturnValue(false)

    expect(await notifyPaidOrder('ref-1')).toBe('skipped')
    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(repo.markShopOrderReceiptNotified).not.toHaveBeenCalled()
  })

  it('leaves the receipt unmarked when the provider fails', async () => {
    mail.sendMail.mockRejectedValue(new Error('provider down'))

    expect(await notifyPaidOrder('ref-1')).toBe('skipped')
    expect(repo.markShopOrderReceiptNotified).not.toHaveBeenCalled()
  })
})

describe('notifyCancellationReceived', () => {
  const receivedAt = new Date('2026-12-24T09:15:00Z')

  beforeEach(() => {
    repo.findShopOrderByReference.mockReset()
    mail.sendMail.mockReset()
    mailConfig.canSendMail.mockReset()
    repo.findShopOrderByReference.mockResolvedValue(order())
    mail.sendMail.mockResolvedValue(undefined)
    mailConfig.canSendMail.mockReturnValue(true)
  })

  it('emails the stored buyer in the order language', async () => {
    expect(await notifyCancellationReceived('ref-1', receivedAt)).toBe('sent')

    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    const message = mail.sendMail.mock.calls[0][0]
    expect(message.to).toBe('buyer@example.com')
    expect(message.subject).toContain('ביטול')
    expect(message.text).toContain('ref-1')
    expect(message.text).toContain('14')
    expect(message.html).toContain('dir="rtl"')
  })

  it('uses English when the order is English', async () => {
    repo.findShopOrderByReference.mockResolvedValue(order({ locale: 'en' }))

    expect(await notifyCancellationReceived('ref-1', receivedAt)).toBe('sent')
    const message = mail.sendMail.mock.calls[0][0]
    expect(message.subject).toContain('Cancellation notice received')
    expect(message.html).toContain('dir="ltr"')
    expect(message.text).toContain('14 days')
  })

  it('does nothing for an unpaid or unknown order', async () => {
    repo.findShopOrderByReference.mockResolvedValue(order({ status: 'created' }))
    expect(await notifyCancellationReceived('ref-1', receivedAt)).toBe('not_found')

    repo.findShopOrderByReference.mockResolvedValue(null)
    expect(await notifyCancellationReceived('ref-404', receivedAt)).toBe('not_found')

    expect(mail.sendMail).not.toHaveBeenCalled()
  })

  it('skips a missing address, missing mail setup and a provider failure', async () => {
    repo.findShopOrderByReference.mockResolvedValue(order({ buyerEmail: 'not-an-address' }))
    expect(await notifyCancellationReceived('ref-1', receivedAt)).toBe('skipped')

    repo.findShopOrderByReference.mockResolvedValue(order())
    mailConfig.canSendMail.mockReturnValue(false)
    expect(await notifyCancellationReceived('ref-1', receivedAt)).toBe('skipped')

    mailConfig.canSendMail.mockReturnValue(true)
    mail.sendMail.mockRejectedValue(new Error('provider down'))
    expect(await notifyCancellationReceived('ref-1', receivedAt)).toBe('skipped')
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
  })
})

describe('buildShippedEmail', () => {
  const items = [{ name: 'Stonks Only Go Up', size: 'M', quantity: 2 }]

  it('renders every line and both tracking fields', () => {
    const content = buildShippedEmail({
      locale: 'en',
      referenceId: 'ref-1',
      items: [...items, { name: 'FAFO', size: 'XL', quantity: 1 }],
      carrier: 'Israel Post',
      trackingNumber: 'IL123',
    })

    expect(content.subject).toContain('shipped')
    expect(content.html).toContain('dir="ltr"')
    expect(content.html).toContain('Stonks Only Go Up')
    expect(content.html).toContain('FAFO')
    expect(content.html).toContain('Israel Post')
    expect(content.html).toContain('IL123')
    expect(content.text).toContain('Quantity')
  })

  it('omits tracking rows that were not provided', () => {
    const content = buildShippedEmail({
      locale: 'he',
      referenceId: 'ref-1',
      items,
      carrier: null,
      trackingNumber: null,
    })

    expect(content.html).toContain('dir="rtl"')
    expect(content.html).not.toContain('מספר מעקב')
    expect(content.text).not.toContain('מספר מעקב')
  })

  it('escapes every value, even ones the admin UI would have refused', () => {
    const content = buildShippedEmail({
      locale: 'en',
      referenceId: '<ref>',
      items: [{ name: '<b>Design</b>', size: '<M>', quantity: 1 }],
      carrier: 'A&B',
      trackingNumber: '<script>',
    })

    expect(content.html).not.toContain('<script>')
    expect(content.html).not.toContain('<b>Design</b>')
    expect(content.html).toContain('&lt;script&gt;')
    expect(content.html).toContain('&lt;b&gt;Design&lt;/b&gt;')
    expect(content.html).toContain('A&amp;B')
  })
})
