import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ShopOrderDoc } from '@/server/shop/types'

const repo = vi.hoisted(() => ({
  markShopOrderPaid: vi.fn(),
}))
const stock = vi.hoisted(() => ({
  beginCapture: vi.fn(),
  abandonCapture: vi.fn(),
}))
const notify = vi.hoisted(() => ({ notifyPaidOrder: vi.fn() }))
const analytics = vi.hoisted(() => ({ recordShopPurchase: vi.fn() }))

vi.mock('@/server/shop/repo', () => repo)
vi.mock('@/server/shop/stock', () => stock)
vi.mock('@/server/shop/notify', () => notify)
vi.mock('@/server/shop/analytics', () => analytics)

import { checkCapturedOrder, settleOrderCapture } from '@/server/shop/settle'
import type { PayPalCaptureResult } from '@/server/shop/paypal'

const order: ShopOrderDoc = {
  referenceId: 'ref-1',
  paypalOrderId: 'ORDER-1',
  paypalCaptureId: null,
  userId: null,
  items: [{ productId: 'stonks-only-go-up', size: 'M', quantity: 1, unitPrice: 89 }],
  shipping: 15,
  total: 104,
  currency: 'ILS',
  status: 'created',
  stockReserved: 1,
  holdExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
  buyerEmail: null,
  shippingAddress: null,
  createdAt: new Date('2026-11-28T10:00:00Z'),
  paidAt: null,
}

const capture: PayPalCaptureResult = {
  orderId: 'ORDER-1',
  status: 'COMPLETED',
  captureId: 'CAPTURE-1',
  amount: 104,
  currency: 'ILS',
  payerEmail: 'buyer@example.com',
  shippingAddress: null,
}

describe('checkCapturedOrder', () => {
  it('accepts only a completed capture of the exact stored amount and currency', () => {
    expect(checkCapturedOrder(order, capture)).toBeNull()
    // Sub-agora noise is tolerated; one agora short is a real mismatch.
    expect(checkCapturedOrder(order, { ...capture, amount: 104.004 })).toBeNull()
    expect(checkCapturedOrder(order, { ...capture, amount: 103.99 })).toBe('amount_mismatch')
    expect(checkCapturedOrder(order, { ...capture, amount: 105 })).toBe('amount_mismatch')
    expect(checkCapturedOrder(order, { ...capture, currency: 'USD' })).toBe('currency_mismatch')
    expect(checkCapturedOrder(order, { ...capture, status: 'APPROVED' })).toBe('not_completed')
    expect(checkCapturedOrder(order, { ...capture, captureId: null })).toBe('missing_capture')
    expect(checkCapturedOrder(order, { ...capture, orderId: 'OTHER' })).toBe('not_found')
  })
})

describe('settleOrderCapture', () => {
  const config = {
    clientId: 'settle-client',
    clientSecret: 'secret',
    baseUrl: 'https://api-m.sandbox.paypal.com',
    webhookId: 'WH-1',
  }

  function fetchReturning(captureBody: unknown, status = 200) {
    return vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith('/v1/oauth2/token')) {
        return new Response(JSON.stringify({ access_token: 'token', expires_in: 3600 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify(captureBody), {
        status,
        headers: { 'Content-Type': 'application/json' },
      })
    })
  }

  const completedBody = {
    id: 'ORDER-1',
    status: 'COMPLETED',
    purchase_units: [
      {
        payments: {
          captures: [
            { id: 'CAPTURE-1', amount: { currency_code: 'ILS', value: '104.00' } },
          ],
        },
      },
    ],
    payer: { email_address: 'buyer@example.com' },
  }

  beforeEach(() => {
    repo.markShopOrderPaid.mockReset()
    stock.beginCapture.mockReset()
    stock.abandonCapture.mockReset()
    notify.notifyPaidOrder.mockReset()
    analytics.recordShopPurchase.mockReset()
    analytics.recordShopPurchase.mockResolvedValue(true)
    stock.abandonCapture.mockResolvedValue(undefined)
    stock.beginCapture.mockResolvedValue({ ok: true, order, alreadyPaid: false })
    repo.markShopOrderPaid.mockResolvedValue({ ...order, status: 'paid' })
    notify.notifyPaidOrder.mockResolvedValue('sent')
  })

  it('marks the order paid with the captured identifiers', async () => {
    const result = await settleOrderCapture({
      config,
      orderId: 'ORDER-1',
      fetchImpl: fetchReturning(completedBody),
    })

    expect(result.ok).toBe(true)
    expect(repo.markShopOrderPaid).toHaveBeenCalledWith('ref-1', {
      captureId: 'CAPTURE-1',
      buyerEmail: 'buyer@example.com',
      shippingAddress: null,
      total: 104,
      currency: 'ILS',
    })
    expect(notify.notifyPaidOrder).toHaveBeenCalledWith('ref-1')
    expect(analytics.recordShopPurchase).toHaveBeenCalledWith('ref-1')
  })

  it('does not let a failed receipt undo a completed payment', async () => {
    notify.notifyPaidOrder.mockRejectedValue(new Error('repo down'))

    const result = await settleOrderCapture({
      config,
      orderId: 'ORDER-1',
      fetchImpl: fetchReturning(completedBody),
    })

    expect(result).toMatchObject({ ok: true })
    expect(repo.markShopOrderPaid).toHaveBeenCalled()
  })

  it('does not mark a mismatched or incomplete capture paid', async () => {
    const wrongAmount = await settleOrderCapture({
      config,
      orderId: 'ORDER-1',
      fetchImpl: fetchReturning({
        ...completedBody,
        purchase_units: [
          { payments: { captures: [{ id: 'CAPTURE-1', amount: { currency_code: 'ILS', value: '1.00' } }] } },
        ],
      }),
    })
    expect(wrongAmount).toEqual({ ok: false, reason: 'amount_mismatch' })
    // A completed but wrong amount may have moved money: keep the hold.
    expect(stock.abandonCapture).not.toHaveBeenCalled()

    const notComplete = await settleOrderCapture({
      config,
      orderId: 'ORDER-1',
      fetchImpl: fetchReturning({ ...completedBody, status: 'APPROVED' }),
    })
    expect(notComplete).toEqual({ ok: false, reason: 'not_completed' })
    expect(stock.abandonCapture).toHaveBeenCalledWith('ref-1')
    expect(repo.markShopOrderPaid).not.toHaveBeenCalled()
    expect(notify.notifyPaidOrder).not.toHaveBeenCalled()
  })

  it('reports an unknown order before calling PayPal', async () => {
    stock.beginCapture.mockResolvedValue({ ok: false, reason: 'not_found' })
    const fetchImpl = vi.fn()

    await expect(
      settleOrderCapture({ config, orderId: 'ORDER-404', fetchImpl }),
    ).resolves.toEqual({ ok: false, reason: 'not_found' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('never captures when the expired hold cannot take fresh stock', async () => {
    stock.beginCapture.mockResolvedValue({ ok: false, reason: 'sold_out' })
    const fetchImpl = vi.fn()

    await expect(
      settleOrderCapture({ config, orderId: 'ORDER-1', fetchImpl }),
    ).resolves.toEqual({ ok: false, reason: 'sold_out' })
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(repo.markShopOrderPaid).not.toHaveBeenCalled()
  })

  it('does not recapture an order that is already paid', async () => {
    stock.beginCapture.mockResolvedValue({
      ok: true,
      order: { ...order, status: 'paid' },
      alreadyPaid: true,
    })
    const fetchImpl = vi.fn()

    await expect(
      settleOrderCapture({ config, orderId: 'ORDER-1', fetchImpl }),
    ).resolves.toMatchObject({ ok: true })
    expect(fetchImpl).not.toHaveBeenCalled()
    // The retry still tries the receipt: a paid order with no stamp may have
    // lost its mail to a crash.
    expect(notify.notifyPaidOrder).toHaveBeenCalledWith('ref-1')
    expect(analytics.recordShopPurchase).toHaveBeenCalledWith('ref-1')
  })
})
