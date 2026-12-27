import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ShopOrderDoc } from '@/server/shop/types'

const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const contact = vi.hoisted(() => ({ clientIp: vi.fn() }))
const repo = vi.hoisted(() => ({
  findShopOrderByReference: vi.fn(),
  addShopCancellationRequest: vi.fn(),
}))
const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))
const notify = vi.hoisted(() => ({ notifyCancellationReceived: vi.fn() }))

vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/contact/request', () => contact)
vi.mock('@/server/shop/repo', () => repo)
vi.mock('@/server/audit/log', () => audit)
vi.mock('@/server/shop/notify', () => notify)

import { POST } from '@/app/api/shop/cancellation/route'

const REFERENCE = '123e4567-e89b-12d3-a456-426614174000'

function order(overrides: Partial<ShopOrderDoc> = {}): ShopOrderDoc {
  return {
    referenceId: REFERENCE,
    paypalOrderId: 'ORDER-1',
    paypalCaptureId: 'CAPTURE-1',
    userId: null,
    items: [{ productId: 'stonks-only-go-up', size: 'M', quantity: 1, unitPrice: 89 }],
    shipping: 15,
    total: 104,
    currency: 'ILS',
    status: 'paid',
    stockReserved: 1,
    holdExpiresAt: null,
    buyerEmail: 'buyer@example.com',
    shippingAddress: null,
    createdAt: new Date('2026-12-20T09:00:00Z'),
    paidAt: new Date('2026-12-20T09:05:00Z'),
    ...overrides,
  }
}

function request(body: unknown, raw = false) {
  return new Request('https://shop.test/api/shop/cancellation', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': '203.0.113.7',
    },
    body: raw ? (body as string) : JSON.stringify(body),
  })
}

const VALID = {
  name: 'Dana Levi',
  idNumber: '012-345-678',
  referenceId: REFERENCE,
  reason: 'Wrong size',
  locale: 'he',
}

beforeEach(() => {
  vi.resetAllMocks()
  rate.consumeRateLimit.mockResolvedValue(true)
  contact.clientIp.mockReturnValue('203.0.113.7')
  repo.findShopOrderByReference.mockResolvedValue(order())
  repo.addShopCancellationRequest.mockResolvedValue(true)
  audit.recordAuditEvent.mockResolvedValue(undefined)
  notify.notifyCancellationReceived.mockResolvedValue('sent')
})

describe('POST /api/shop/cancellation', () => {
  it('rate-limits by client IP before reading the body', async () => {
    rate.consumeRateLimit.mockResolvedValue(false)

    const response = await POST(request(VALID))

    expect(response.status).toBe(429)
    expect(await response.json()).toEqual({ ok: false, error: 'rate_limited' })
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'shop-cancellation',
      windowSeconds: 3600,
      max: 10,
      key: '203.0.113.7',
    })
    expect(repo.findShopOrderByReference).not.toHaveBeenCalled()
    expect(repo.addShopCancellationRequest).not.toHaveBeenCalled()
  })

  it('rejects malformed JSON and invalid fields before touching the store', async () => {
    expect((await POST(request('{not json', true))).status).toBe(400)
    const oversized = await POST(request(`{"name":"${'x'.repeat(17000)}"}`, true))
    expect(oversized.status).toBe(413)
    expect(await oversized.json()).toEqual({ ok: false, error: 'too_large' })

    const invalid = [
      { ...VALID, name: 'A' },
      { ...VALID, idNumber: '1234' },
      { ...VALID, idNumber: '1234567890' },
      { ...VALID, referenceId: 'short' },
      { ...VALID, reason: 'x'.repeat(501) },
      { ...VALID, locale: 'fr' },
      { ...VALID, extra: 'x' },
    ]
    for (const body of invalid) {
      const response = await POST(request(body))
      expect(response.status, JSON.stringify(body)).toBe(400)
      expect(await response.json()).toEqual({ ok: false, error: 'invalid' })
    }
    expect(repo.findShopOrderByReference).not.toHaveBeenCalled()
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
    expect(notify.notifyCancellationReceived).not.toHaveBeenCalled()
  })

  it('answers a honeypot hit with silent success and stores nothing', async () => {
    const response = await POST(request({ ...VALID, website: 'http://spam.example' }))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
    expect(repo.findShopOrderByReference).not.toHaveBeenCalled()
    expect(repo.addShopCancellationRequest).not.toHaveBeenCalled()
    expect(notify.notifyCancellationReceived).not.toHaveBeenCalled()
  })

  it('returns order_not_found for a missing or unpaid order', async () => {
    repo.findShopOrderByReference.mockResolvedValueOnce(null)
    let response = await POST(request(VALID))
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ ok: false, error: 'order_not_found' })

    repo.findShopOrderByReference.mockResolvedValueOnce(order({ status: 'created' }))
    response = await POST(request(VALID))
    expect(response.status).toBe(404)
    expect(repo.addShopCancellationRequest).not.toHaveBeenCalled()
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
  })

  it('returns already_refunded without storing another notice', async () => {
    repo.findShopOrderByReference.mockResolvedValueOnce(order({ refundId: 'REFUND-1' }))

    const response = await POST(request(VALID))

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ ok: false, error: 'already_refunded' })
    expect(repo.addShopCancellationRequest).not.toHaveBeenCalled()
    expect(notify.notifyCancellationReceived).not.toHaveBeenCalled()
  })

  it('stores the notice on the paid order, audits reference-only metadata and emails the buyer', async () => {
    const response = await POST(request(VALID))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
    expect(repo.addShopCancellationRequest).toHaveBeenCalledWith(REFERENCE, {
      receivedAt: expect.any(Date),
      name: 'Dana Levi',
      idNumber: '012345678',
      reason: 'Wrong size',
      locale: 'he',
    })

    const auditInput = audit.recordAuditEvent.mock.calls[0][0]
    expect(auditInput).toEqual({
      actorId: null,
      actorRole: null,
      action: 'shop.order.cancellation',
      targetType: 'shop_order',
      targetId: REFERENCE,
      metadata: { source: 'online' },
    })
    const auditText = JSON.stringify(auditInput)
    expect(auditText).not.toContain('Dana')
    expect(auditText).not.toContain('012345678')
    expect(auditText).not.toContain('Wrong size')

    expect(notify.notifyCancellationReceived).toHaveBeenCalledWith(REFERENCE, expect.any(Date))
  })

  it('stores an empty reason as null', async () => {
    await POST(request({ ...VALID, reason: '   ' }))

    expect(repo.addShopCancellationRequest).toHaveBeenCalledWith(
      REFERENCE,
      expect.objectContaining({ reason: null }),
    )
  })

  it('maps a lost write race to already_refunded or order_not_found', async () => {
    repo.addShopCancellationRequest.mockResolvedValueOnce(false)
    repo.findShopOrderByReference
      .mockResolvedValueOnce(order())
      .mockResolvedValueOnce(order({ refundId: 'REFUND-1' }))
    let response = await POST(request(VALID))
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ ok: false, error: 'already_refunded' })

    repo.addShopCancellationRequest.mockResolvedValueOnce(false)
    repo.findShopOrderByReference
      .mockResolvedValueOnce(order())
      .mockResolvedValueOnce(order())
    response = await POST(request(VALID))
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ ok: false, error: 'order_not_found' })
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
    expect(notify.notifyCancellationReceived).not.toHaveBeenCalled()
  })

  it('answers 503 when the lookup or the store fails, without logging personal details', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    repo.findShopOrderByReference.mockRejectedValueOnce(
      new Error(`lookup failed for ${VALID.name} ${VALID.idNumber}`),
    )

    let response = await POST(request(VALID))
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ ok: false, error: 'unavailable' })
    const logged = errorSpy.mock.calls.flat().join(' ')
    expect(logged).not.toContain(VALID.name)
    expect(logged).not.toContain(VALID.idNumber)

    repo.findShopOrderByReference.mockResolvedValue(order())
    repo.addShopCancellationRequest.mockRejectedValueOnce(new Error('store failed'))
    response = await POST(request(VALID))
    expect(response.status).toBe(503)
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
    expect(notify.notifyCancellationReceived).not.toHaveBeenCalled()
    errorSpy.mockRestore()
  })

  it('still records the notice when the confirmation email fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    notify.notifyCancellationReceived.mockRejectedValueOnce(new Error('mail down'))

    const response = await POST(request(VALID))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
    expect(audit.recordAuditEvent).toHaveBeenCalledTimes(1)
    expect(errorSpy).toHaveBeenCalledWith('[shop] cancellation confirmation failed')
    errorSpy.mockRestore()
  })
})
