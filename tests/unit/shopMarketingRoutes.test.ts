import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const contact = vi.hoisted(() => ({ clientIp: vi.fn() }))
const mail = vi.hoisted(() => ({ canSendMail: vi.fn(), sendMail: vi.fn() }))
const storage = vi.hoisted(() => ({
  subscribeToMarketing: vi.fn(),
  confirmMarketingConsent: vi.fn(),
  withdrawMarketingConsent: vi.fn(),
}))

vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/contact/request', () => contact)
vi.mock('@/server/mail/config', () => ({ canSendMail: mail.canSendMail }))
vi.mock('@/server/mail/client', () => ({ sendMail: mail.sendMail }))
vi.mock('@/server/shop/marketing', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, ...storage }
})

import { POST } from '@/app/api/shop/marketing/route'
import { GET as confirm } from '@/app/api/shop/marketing/confirm/route'
import {
  GET as unsubscribe,
  POST as unsubscribePost,
} from '@/app/api/shop/marketing/unsubscribe/route'

const validBody = {
  email: ' Buyer@Example.COM ',
  locale: 'he',
  consent: true,
}

function request(body: unknown = validBody, raw = false) {
  return new Request('https://shop.test/api/shop/marketing', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: raw ? (body as string) : JSON.stringify(body),
  })
}

function link(path: string, token?: string) {
  const url = new URL(`https://shop.test/api/shop/marketing/${path}`)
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
  storage.subscribeToMarketing.mockReset()
  storage.confirmMarketingConsent.mockReset()
  storage.withdrawMarketingConsent.mockReset()

  rate.consumeRateLimit.mockResolvedValue(true)
  contact.clientIp.mockReturnValue('203.0.113.9')
  mail.canSendMail.mockReturnValue(true)
  mail.sendMail.mockResolvedValue(undefined)
  storage.subscribeToMarketing.mockResolvedValue({
    confirmToken: 'confirm-1',
    unsubscribeToken: 'unsub-1',
  })
})

describe('POST /api/shop/marketing', () => {
  it('rate-limits by client IP before reading the form', async () => {
    rate.consumeRateLimit.mockResolvedValueOnce(false)

    const response = await POST(request())

    expect(response.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'shop-marketing-ip',
      windowSeconds: 3600,
      max: 5,
      key: '203.0.113.9',
    })
    expect(storage.subscribeToMarketing).not.toHaveBeenCalled()
  })

  it('rejects malformed JSON, unknown keys and invalid fields', async () => {
    expect((await POST(request('{', true))).status).toBe(400)
    expect((await POST(request(null))).status).toBe(400)

    const invalid = [
      { ...validBody, consent: false },
      { ...validBody, consent: 'yes' },
      { ...validBody, email: 'not-an-email' },
      { ...validBody, locale: 'fr' },
      { ...validBody, extra: 'x' },
      { ...validBody, userId: 'user-1' },
    ]
    for (const body of invalid) {
      const response = await POST(request(body))
      expect(response.status, JSON.stringify(body)).toBe(400)
    }
    expect(storage.subscribeToMarketing).not.toHaveBeenCalled()
    expect(mail.sendMail).not.toHaveBeenCalled()
  })

  it('rate-limits per normalised address after validation', async () => {
    rate.consumeRateLimit.mockResolvedValueOnce(true).mockResolvedValueOnce(false)

    const response = await POST(request())

    expect(response.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenNthCalledWith(2, {
      bucket: 'shop-marketing-email',
      windowSeconds: 3600,
      max: 3,
      key: 'buyer@example.com',
    })
    expect(storage.subscribeToMarketing).not.toHaveBeenCalled()
  })

  it('is unavailable when mail is not configured', async () => {
    mail.canSendMail.mockReturnValue(false)

    expect((await POST(request())).status).toBe(503)
    expect(storage.subscribeToMarketing).not.toHaveBeenCalled()
  })

  it('stores one pending consent and sends one confirmation mail', async () => {
    const response = await POST(request())

    expect(response.status).toBe(202)
    expect(storage.subscribeToMarketing).toHaveBeenCalledWith({
      email: 'buyer@example.com',
      locale: 'he',
    })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    const message = mail.sendMail.mock.calls[0][0]
    expect(message.to).toBe('buyer@example.com')
    expect(message.text).toContain(
      'https://shop.test/api/shop/marketing/confirm?token=confirm-1',
    )
    expect(message.text).toContain(
      'https://shop.test/api/shop/marketing/unsubscribe?token=unsub-1',
    )
    expect(await response.json()).toEqual({ ok: true, unsubscribeToken: 'unsub-1' })
  })

  it('does not send another mail or return a token for an already active address', async () => {
    storage.subscribeToMarketing.mockResolvedValue({
      confirmToken: 'confirm-1',
      unsubscribeToken: 'unsub-1',
      alreadyActive: true,
    })

    const response = await POST(request())

    expect(response.status).toBe(202)
    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(await response.json()).toEqual({ ok: true })
  })

  it('reports a provider failure without dropping the pending row', async () => {
    mail.sendMail.mockRejectedValue(new Error('provider down'))

    expect((await POST(request())).status).toBe(502)
  })
})

describe('marketing consent links', () => {
  it('redirects a confirmed token to the bag notice', async () => {
    storage.confirmMarketingConsent.mockResolvedValue({ ok: true, locale: 'en' })

    const response = await confirm(link('confirm', 'confirm-1'))

    expect(response.status).toBe(303)
    const location = response.headers.get('location') ?? ''
    expect(location).toBe('https://shop.test/en/shop/bag?notify=marketing_confirmed')
    expect(location).not.toContain('confirm-1')
  })

  it('redirects an invalid confirmation token to the invalid notice', async () => {
    storage.confirmMarketingConsent.mockResolvedValue({ ok: false, locale: 'he' })

    const response = await confirm(link('confirm', 'bad'))

    expect(response.headers.get('location')).toBe(
      'https://shop.test/shop/bag?notify=marketing_invalid',
    )
  })

  it('withdraws by link token', async () => {
    storage.withdrawMarketingConsent.mockResolvedValue('he')

    const response = await unsubscribe(link('unsubscribe', 'unsub-1'))

    expect(response.headers.get('location')).toBe(
      'https://shop.test/shop/bag?notify=marketing_unsubscribed',
    )
    expect(storage.withdrawMarketingConsent).toHaveBeenCalledWith('unsub-1')
  })

  it('withdraws from the shop button with the saved token', async () => {
    storage.withdrawMarketingConsent.mockResolvedValue('he')

    const response = await unsubscribePost(
      new Request('https://shop.test/api/shop/marketing/unsubscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: 'unsub-1' }),
      }),
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true, locale: 'he' })
    expect(storage.withdrawMarketingConsent).toHaveBeenCalledWith('unsub-1')
  })

  it('refuses a browser withdrawal without a token', async () => {
    const response = await unsubscribePost(
      new Request('https://shop.test/api/shop/marketing/unsubscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      }),
    )

    expect(response.status).toBe(400)
    expect(storage.withdrawMarketingConsent).not.toHaveBeenCalled()
  })

  it('rate-limits token confirm and withdrawal links by IP', async () => {
    rate.consumeRateLimit.mockResolvedValue(false)

    expect((await confirm(link('confirm', 'confirm-1'))).status).toBe(429)
    expect((await unsubscribe(link('unsubscribe', 'unsub-1'))).status).toBe(429)
    expect(
      (
        await unsubscribePost(
          new Request('https://shop.test/api/shop/marketing/unsubscribe', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ token: 'unsub-1' }),
          }),
        )
      ).status,
    ).toBe(429)

    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'shop-marketing-token',
      key: '203.0.113.9',
      windowSeconds: 600,
      max: 30,
    })
    expect(storage.confirmMarketingConsent).not.toHaveBeenCalled()
    expect(storage.withdrawMarketingConsent).not.toHaveBeenCalled()
  })
})
