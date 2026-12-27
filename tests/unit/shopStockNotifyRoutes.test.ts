import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const contact = vi.hoisted(() => ({ clientIp: vi.fn() }))
const mail = vi.hoisted(() => ({ canSendMail: vi.fn(), sendMail: vi.fn() }))
const stock = vi.hoisted(() => ({ getStockSnapshot: vi.fn() }))
const storage = vi.hoisted(() => ({
  subscribeToStockNotifications: vi.fn(),
  confirmStockNotification: vi.fn(),
  unsubscribeStockNotifications: vi.fn(),
}))

vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/contact/request', () => contact)
vi.mock('@/server/mail/config', () => ({ canSendMail: mail.canSendMail }))
vi.mock('@/server/mail/client', () => ({ sendMail: mail.sendMail }))
vi.mock('@/server/shop/stock', () => stock)
vi.mock('@/server/shop/stockNotifications', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, ...storage }
})

import { POST } from '@/app/api/shop/stock-notifications/route'
import { GET as confirm } from '@/app/api/shop/stock-notifications/confirm/route'
import { GET as unsubscribe } from '@/app/api/shop/stock-notifications/unsubscribe/route'

const stockAll = { S: 0, M: 0, L: 1, XL: 1, XXL: 1 }

const validBody = {
  email: ' Buyer@Example.COM ',
  productId: 'stonks-only-go-up',
  size: 'M',
  locale: 'he',
  consent: true,
}

function request(body: unknown = validBody, raw = false) {
  return new Request('https://shop.test/api/shop/stock-notifications', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: raw ? (body as string) : JSON.stringify(body),
  })
}

beforeAll(() => {
  vi.stubEnv('SITE_URL', 'https://shop.test')
})

afterAll(() => {
  vi.unstubAllEnvs()
})

beforeEach(() => {
  rate.consumeRateLimit.mockReset()
  contact.clientIp.mockReset()
  mail.canSendMail.mockReset()
  mail.sendMail.mockReset()
  stock.getStockSnapshot.mockReset()
  storage.subscribeToStockNotifications.mockReset()
  storage.confirmStockNotification.mockReset()
  storage.unsubscribeStockNotifications.mockReset()

  rate.consumeRateLimit.mockResolvedValue(true)
  contact.clientIp.mockReturnValue('203.0.113.9')
  mail.canSendMail.mockReturnValue(true)
  mail.sendMail.mockResolvedValue(undefined)
  stock.getStockSnapshot.mockResolvedValue(stockAll)
  storage.subscribeToStockNotifications.mockResolvedValue({
    confirmToken: 'confirm-1',
    unsubscribeToken: 'unsub-1',
  })
})

describe('POST /api/shop/stock-notifications', () => {
  it('rate-limits by client IP before reading the form', async () => {
    rate.consumeRateLimit.mockResolvedValue(false)

    const response = await POST(request())

    expect(response.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'shop-stock-notify',
      windowSeconds: 3600,
      max: 5,
      key: '203.0.113.9',
    })
    expect(storage.subscribeToStockNotifications).not.toHaveBeenCalled()
  })

  it('rejects malformed JSON and invalid fields', async () => {
    const malformed = await POST(request('{', true))
    expect(malformed.status).toBe(400)

    const invalid = [
      { ...validBody, consent: false },
      { ...validBody, consent: 'yes' },
      { ...validBody, email: 'not-an-email' },
      { ...validBody, productId: 'missing-design' },
      { ...validBody, size: 'XXXL' },
      { ...validBody, locale: 'fr' },
    ]
    for (const body of invalid) {
      const response = await POST(request(body))
      expect(response.status, JSON.stringify(body)).toBe(400)
    }
    expect(storage.subscribeToStockNotifications).not.toHaveBeenCalled()
  })

  it('is unavailable when mail is not configured', async () => {
    mail.canSendMail.mockReturnValue(false)

    expect((await POST(request())).status).toBe(503)
    expect(stock.getStockSnapshot).not.toHaveBeenCalled()
    expect(storage.subscribeToStockNotifications).not.toHaveBeenCalled()
  })

  it('is unavailable when stock is not configured', async () => {
    stock.getStockSnapshot.mockResolvedValue(null)

    expect((await POST(request())).status).toBe(503)
    expect(storage.subscribeToStockNotifications).not.toHaveBeenCalled()
  })

  it('rejects a size that is already in stock', async () => {
    const response = await POST(request({ ...validBody, size: 'L' }))

    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toEqual({ ok: false, error: 'in_stock' })
    expect(storage.subscribeToStockNotifications).not.toHaveBeenCalled()
    expect(mail.sendMail).not.toHaveBeenCalled()
  })

  it('stores a pending row and sends the confirmation mail', async () => {
    const response = await POST(request())

    expect(response.status).toBe(202)
    const body = await response.json()
    expect(body).toEqual({ ok: true })
    expect(JSON.stringify(body)).not.toContain('buyer@example.com')
    expect(storage.subscribeToStockNotifications).toHaveBeenCalledWith({
      email: 'buyer@example.com',
      productId: 'stonks-only-go-up',
      size: 'M',
      locale: 'he',
    })

    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    const message = mail.sendMail.mock.calls[0][0]
    expect(message.to).toBe('buyer@example.com')
    expect(message.html).toContain(
      'https://shop.test/api/shop/stock-notifications/confirm?token=confirm-1',
    )
    expect(message.html).toContain(
      'https://shop.test/api/shop/stock-notifications/unsubscribe?token=unsub-1',
    )
    expect(message.html).toContain('dir="rtl"')
    expect(message.text).toContain('אישור ההתראה')
  })

  it('reports a failed confirmation mail without activating the alert', async () => {
    mail.sendMail.mockRejectedValue(new Error('mail down'))

    const response = await POST(request())

    expect(response.status).toBe(502)
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: 'send_failed',
    })
    expect(storage.subscribeToStockNotifications).toHaveBeenCalledTimes(1)
  })
})

describe('GET /api/shop/stock-notifications/confirm', () => {
  it('redirects a valid token to the wishlist in its language', async () => {
    storage.confirmStockNotification.mockResolvedValue({ ok: true, locale: 'en' })

    const response = await confirm(
      new NextRequest(
        'https://shop.test/api/shop/stock-notifications/confirm?token=confirm-1',
      ),
    )

    expect(storage.confirmStockNotification).toHaveBeenCalledWith('confirm-1')
    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe(
      'https://shop.test/en/shop/wishlist?notify=confirmed',
    )
  })

  it('redirects an invalid or expired token with a Hebrew default', async () => {
    storage.confirmStockNotification.mockResolvedValue({ ok: false, locale: null })

    const response = await confirm(
      new NextRequest(
        'https://shop.test/api/shop/stock-notifications/confirm?token=expired',
      ),
    )

    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe(
      'https://shop.test/shop/wishlist?notify=invalid',
    )
  })

  it('rate-limits token confirm and unsubscribe links by IP', async () => {
    rate.consumeRateLimit.mockResolvedValue(false)

    expect(
      (
        await confirm(
          new NextRequest('https://shop.test/api/shop/stock-notifications/confirm?token=confirm-1'),
        )
      ).status,
    ).toBe(429)
    expect(
      (
        await unsubscribe(
          new NextRequest(
            'https://shop.test/api/shop/stock-notifications/unsubscribe?token=unsub-1',
          ),
        )
      ).status,
    ).toBe(429)

    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'shop-stock-notify-token',
      key: '203.0.113.9',
      windowSeconds: 600,
      max: 30,
    })
    expect(storage.confirmStockNotification).not.toHaveBeenCalled()
    expect(storage.unsubscribeStockNotifications).not.toHaveBeenCalled()
  })
})

describe('GET /api/shop/stock-notifications/unsubscribe', () => {
  it('unsubscribes and redirects in the stored language', async () => {
    storage.unsubscribeStockNotifications.mockResolvedValue('he')

    const response = await unsubscribe(
      new NextRequest(
        'https://shop.test/api/shop/stock-notifications/unsubscribe?token=unsub-1',
      ),
    )

    expect(storage.unsubscribeStockNotifications).toHaveBeenCalledWith('unsub-1')
    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe(
      'https://shop.test/shop/wishlist?notify=unsubscribed',
    )
  })

  it('reports an unknown or missing token as invalid', async () => {
    storage.unsubscribeStockNotifications.mockResolvedValue(null)

    const response = await unsubscribe(
      new NextRequest(
        'https://shop.test/api/shop/stock-notifications/unsubscribe?token=missing',
      ),
    )

    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe(
      'https://shop.test/shop/wishlist?notify=invalid',
    )
  })

  it('rate-limits token confirm and unsubscribe links by IP', async () => {
    rate.consumeRateLimit.mockResolvedValue(false)

    expect(
      (
        await confirm(
          new NextRequest('https://shop.test/api/shop/stock-notifications/confirm?token=confirm-1'),
        )
      ).status,
    ).toBe(429)
    expect(
      (
        await unsubscribe(
          new NextRequest(
            'https://shop.test/api/shop/stock-notifications/unsubscribe?token=unsub-1',
          ),
        )
      ).status,
    ).toBe(429)

    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'shop-stock-notify-token',
      key: '203.0.113.9',
      windowSeconds: 600,
      max: 30,
    })
    expect(storage.confirmStockNotification).not.toHaveBeenCalled()
    expect(storage.unsubscribeStockNotifications).not.toHaveBeenCalled()
  })
})
