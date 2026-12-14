import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const contact = vi.hoisted(() => ({ clientIp: vi.fn() }))
const mail = vi.hoisted(() => ({ canSendMail: vi.fn(), sendMail: vi.fn() }))
const storage = vi.hoisted(() => ({
  subscribeToPriceAlerts: vi.fn(),
  confirmPriceAlert: vi.fn(),
  unsubscribePriceAlerts: vi.fn(),
}))

vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/contact/request', () => contact)
vi.mock('@/server/mail/config', () => ({ canSendMail: mail.canSendMail }))
vi.mock('@/server/mail/client', () => ({ sendMail: mail.sendMail }))
vi.mock('@/server/shop/priceAlerts', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, ...storage }
})

import { POST } from '@/app/api/shop/price-alerts/route'
import { GET as confirm } from '@/app/api/shop/price-alerts/confirm/route'
import { GET as unsubscribe } from '@/app/api/shop/price-alerts/unsubscribe/route'

const validBody = {
  email: ' Watcher@Example.COM ',
  locale: 'he',
  consent: true,
}

function request(body: unknown = validBody, raw = false) {
  return new Request('https://shop.test/api/shop/price-alerts', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: raw ? (body as string) : JSON.stringify(body),
  })
}

function link(path: string, token?: string) {
  const url = new URL(`https://shop.test/api/shop/price-alerts/${path}`)
  if (token !== undefined) url.searchParams.set('token', token)
  return new NextRequest(url)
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
  storage.subscribeToPriceAlerts.mockReset()
  storage.confirmPriceAlert.mockReset()
  storage.unsubscribePriceAlerts.mockReset()

  rate.consumeRateLimit.mockResolvedValue(true)
  contact.clientIp.mockReturnValue('203.0.113.9')
  mail.canSendMail.mockReturnValue(true)
  mail.sendMail.mockResolvedValue(undefined)
  storage.subscribeToPriceAlerts.mockResolvedValue({
    confirmToken: 'confirm-1',
    unsubscribeToken: 'unsub-1',
  })
})

describe('POST /api/shop/price-alerts', () => {
  it('rate-limits by client IP before reading the form', async () => {
    rate.consumeRateLimit.mockResolvedValue(false)

    const response = await POST(request())

    expect(response.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'shop-price-alerts',
      windowSeconds: 3600,
      max: 5,
      key: '203.0.113.9',
    })
    expect(storage.subscribeToPriceAlerts).not.toHaveBeenCalled()
  })

  it('rejects malformed JSON and invalid fields', async () => {
    expect((await POST(request('{', true))).status).toBe(400)
    expect((await POST(request(null))).status).toBe(400)

    const invalid = [
      { ...validBody, consent: false },
      { ...validBody, consent: 'yes' },
      { ...validBody, email: 'not-an-email' },
      { ...validBody, locale: 'fr' },
      { email: 'watcher@example.com', locale: 'he' },
    ]
    for (const body of invalid) {
      const response = await POST(request(body))
      expect(response.status, JSON.stringify(body)).toBe(400)
    }
    expect(storage.subscribeToPriceAlerts).not.toHaveBeenCalled()
  })

  it('is unavailable when mail is not configured', async () => {
    mail.canSendMail.mockReturnValue(false)

    expect((await POST(request())).status).toBe(503)
    expect(storage.subscribeToPriceAlerts).not.toHaveBeenCalled()
  })

  it('stores one pending subscription and sends one confirmation mail', async () => {
    const response = await POST(request())

    expect(response.status).toBe(202)
    expect(storage.subscribeToPriceAlerts).toHaveBeenCalledWith({
      email: 'watcher@example.com',
      locale: 'he',
    })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    const message = mail.sendMail.mock.calls[0][0]
    expect(message.to).toBe('watcher@example.com')
    expect(message.text).toContain(
      'https://shop.test/api/shop/price-alerts/confirm?token=confirm-1',
    )
  })

  it('reports a provider failure without dropping the pending row', async () => {
    mail.sendMail.mockRejectedValue(new Error('provider down'))

    expect((await POST(request())).status).toBe(502)
  })
})

describe('price alert links', () => {
  it('redirects a confirmed token to the wishlist notice', async () => {
    storage.confirmPriceAlert.mockResolvedValue({ ok: true, locale: 'en' })

    const response = await confirm(link('confirm', 'confirm-1'))

    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe(
      'https://shop.test/en/shop/wishlist?notify=price_confirmed',
    )
  })

  it('redirects an invalid token to the invalid notice', async () => {
    storage.confirmPriceAlert.mockResolvedValue({ ok: false, locale: 'he' })

    const response = await confirm(link('confirm', 'bad'))

    expect(response.headers.get('location')).toBe(
      'https://shop.test/shop/wishlist?notify=invalid',
    )
  })

  it('unsubscribes by token', async () => {
    storage.unsubscribePriceAlerts.mockResolvedValue('he')

    const response = await unsubscribe(link('unsubscribe', 'unsub-1'))

    expect(response.headers.get('location')).toBe(
      'https://shop.test/shop/wishlist?notify=price_unsubscribed',
    )
    expect(storage.unsubscribePriceAlerts).toHaveBeenCalledWith('unsub-1')
  })
})
