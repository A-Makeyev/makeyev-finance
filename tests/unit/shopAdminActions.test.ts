import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({ requireAdminSession: vi.fn() }))
const repo = vi.hoisted(() => ({
  setShopOrderFulfillment: vi.fn(),
  findShopOrderByReference: vi.fn(),
  recordShopOrderRefund: vi.fn(),
}))
const notify = vi.hoisted(() => ({
  notifyShippedOrder: vi.fn(),
  notifyPaidOrder: vi.fn(),
}))
const stock = vi.hoisted(() => ({
  addStock: vi.fn(),
  removeStock: vi.fn(),
  getStockSnapshot: vi.fn(),
}))
const stockNotify = vi.hoisted(() => ({ notifyStockWatchers: vi.fn() }))
const priceNotify = vi.hoisted(() => ({ notifyStockReturnWatchers: vi.fn() }))
const paypal = vi.hoisted(() => ({ refundPayPalCapture: vi.fn() }))
const config = vi.hoisted(() => ({ getPayPalConfig: vi.fn() }))
const cache = vi.hoisted(() => ({ revalidatePath: vi.fn() }))
const reviewStore = vi.hoisted(() => ({
  hideShopReview: vi.fn(),
  hideShopReviewsForOrder: vi.fn(),
  softDeleteShopReview: vi.fn(),
  unhideShopReview: vi.fn(),
}))

const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))
vi.mock('@/server/auth/admin', () => auth)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))
vi.mock('@/server/shop/repo', () => repo)
vi.mock('@/server/shop/notify', () => notify)
vi.mock('@/server/shop/stock', () => stock)
vi.mock('@/server/shop/stockNotify', () => stockNotify)
vi.mock('@/server/shop/priceNotify', () => priceNotify)
vi.mock('@/server/shop/paypal', () => paypal)
vi.mock('@/server/shop/config', () => config)
vi.mock('@/server/shop/reviews', () => reviewStore)
vi.mock('next/cache', () => cache)

import { EMPTY_FULFILLMENT_ACTION_STATE } from '@/features/shop/fulfillmentForm'
import { EMPTY_MODERATION_ACTION_STATE } from '@/features/shop/moderationForm'
import { EMPTY_REFUND_ACTION_STATE } from '@/features/shop/refundForm'
import {
  deleteShopReviewAction,
  hideShopReviewAction,
  refundShopOrder,
  removeStockUnit,
  resendOrderReceipt,
  restockSize,
  unhideShopReviewAction,
  updateFulfillmentStatus,
} from '@/server/shop/adminActions'

function form(fields: Record<string, string>) {
  const data = new FormData()
  for (const [key, value] of Object.entries(fields)) data.set(key, value)
  return data
}

describe('updateFulfillmentStatus', () => {
  beforeEach(() => {
    auth.requireAdminSession.mockReset()
    repo.setShopOrderFulfillment.mockReset()
    notify.notifyShippedOrder.mockReset()
    cache.revalidatePath.mockReset()
    auth.requireAdminSession.mockResolvedValue({
      ok: true,
      session: { user: { email: 'admin@example.com' } },
    })
    repo.setShopOrderFulfillment.mockResolvedValue(true)
    notify.notifyShippedOrder.mockResolvedValue('sent')
  })

  it('refuses a signed-out or non-admin caller before touching an order', async () => {
    auth.requireAdminSession.mockResolvedValue({ ok: false, reason: 'forbidden' })

    await expect(
      updateFulfillmentStatus(
        EMPTY_FULFILLMENT_ACTION_STATE,
        form({ referenceId: 'ref-1', status: 'shipped' }),
      ),
    ).resolves.toEqual({ ok: false, message: 'forbidden' })
    expect(repo.setShopOrderFulfillment).not.toHaveBeenCalled()
    expect(notify.notifyShippedOrder).not.toHaveBeenCalled()
  })

  it('rejects a missing reference and an unknown status', async () => {
    await expect(
      updateFulfillmentStatus(EMPTY_FULFILLMENT_ACTION_STATE, form({ status: 'shipped' })),
    ).resolves.toEqual({ ok: false, message: 'invalid' })
    await expect(
      updateFulfillmentStatus(
        EMPTY_FULFILLMENT_ACTION_STATE,
        form({ referenceId: 'ref-1', status: 'delivered' }),
      ),
    ).resolves.toEqual({ ok: false, message: 'invalid' })
    expect(repo.setShopOrderFulfillment).not.toHaveBeenCalled()
  })

  it('rejects tracking details that cannot be stored', async () => {
    await expect(
      updateFulfillmentStatus(
        EMPTY_FULFILLMENT_ACTION_STATE,
        form({ referenceId: 'ref-1', status: 'shipped', trackingNumber: 'x'.repeat(65) }),
      ),
    ).resolves.toEqual({ ok: false, message: 'invalid' })
    expect(repo.setShopOrderFulfillment).not.toHaveBeenCalled()
  })

  it('refuses to update an order the store does not consider paid', async () => {
    repo.setShopOrderFulfillment.mockResolvedValue(false)

    await expect(
      updateFulfillmentStatus(
        EMPTY_FULFILLMENT_ACTION_STATE,
        form({ referenceId: 'created-1', status: 'packed' }),
      ),
    ).resolves.toEqual({ ok: false, message: 'not_found' })
    expect(cache.revalidatePath).not.toHaveBeenCalled()
    expect(notify.notifyShippedOrder).not.toHaveBeenCalled()
  })

  it('stores tracking with the status and refreshes both locales', async () => {
    await expect(
      updateFulfillmentStatus(
        EMPTY_FULFILLMENT_ACTION_STATE,
        form({
          referenceId: 'ref-1',
          status: 'packed',
          carrier: ' Israel Post ',
          trackingNumber: ' IL123 ',
        }),
      ),
    ).resolves.toEqual({ ok: true, message: '' })

    expect(repo.setShopOrderFulfillment).toHaveBeenCalledWith('ref-1', {
      status: 'packed',
      carrier: 'Israel Post',
      trackingNumber: 'IL123',
      byEmail: 'admin@example.com',
    })
    expect(cache.revalidatePath).toHaveBeenCalledWith('/admin/orders')
    expect(cache.revalidatePath).toHaveBeenCalledWith('/en/admin/orders')
    expect(notify.notifyShippedOrder).not.toHaveBeenCalled()
  })

  it('notifies the buyer only when the order is marked shipped', async () => {
    await updateFulfillmentStatus(
      EMPTY_FULFILLMENT_ACTION_STATE,
      form({ referenceId: 'ref-1', status: 'shipped' }),
    )
    expect(notify.notifyShippedOrder).toHaveBeenCalledWith('ref-1')
  })

  it('keeps the saved status when the notification fails', async () => {
    notify.notifyShippedOrder.mockRejectedValue(new Error('boom'))

    await expect(
      updateFulfillmentStatus(
        EMPTY_FULFILLMENT_ACTION_STATE,
        form({ referenceId: 'ref-1', status: 'shipped' }),
      ),
    ).resolves.toEqual({ ok: true, message: '' })
    expect(repo.setShopOrderFulfillment).toHaveBeenCalled()
  })
})

describe('refundShopOrder', () => {
  const attemptId = 'attempt-12345678'
  const requestId = 'refund-CAPTURE-1-attempt-12345678'
  const refundForm = (fields: Record<string, string> = {}) =>
    form({
      referenceId: 'ref-1',
      confirm: 'yes',
      amount: '50',
      attemptId,
      ...fields,
    })
  const paidOrder = {
    referenceId: 'ref-1',
    status: 'paid',
    paypalCaptureId: 'CAPTURE-1',
    refundId: null,
    refunds: [],
    total: 148,
    currency: 'ILS',
  }
  const previousRefund = {
    refundId: 'REFUND-0',
    status: 'COMPLETED',
    amount: 48,
    currency: 'ILS',
    requestId: 'refund-CAPTURE-1-attempt-older12',
    refundedAt: new Date('2026-12-20T09:00:00Z'),
    byEmail: 'admin@example.com',
  }

  beforeEach(() => {
    auth.requireAdminSession.mockReset()
    repo.findShopOrderByReference.mockReset()
    repo.recordShopOrderRefund.mockReset()
    paypal.refundPayPalCapture.mockReset()
    config.getPayPalConfig.mockReset()
    cache.revalidatePath.mockReset()
    reviewStore.hideShopReviewsForOrder.mockReset()
    audit.recordAuditEvent.mockReset()
    auth.requireAdminSession.mockResolvedValue({
      ok: true,
      session: { user: { email: 'admin@example.com' } },
    })
    repo.findShopOrderByReference.mockResolvedValue(paidOrder)
    repo.recordShopOrderRefund.mockResolvedValue({
      ok: true,
      fullyRefunded: false,
      alreadyRecorded: false,
    })
    reviewStore.hideShopReviewsForOrder.mockResolvedValue(1)
    config.getPayPalConfig.mockReturnValue({ clientId: 'id', clientSecret: 'secret' })
    paypal.refundPayPalCapture.mockResolvedValue({
      id: 'REFUND-1',
      status: 'COMPLETED',
      amount: 50,
      currency: 'ILS',
    })
  })

  it('refuses a non-admin caller before reading the order', async () => {
    auth.requireAdminSession.mockResolvedValue({ ok: false, reason: 'forbidden' })
    await expect(
      refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm()),
    ).resolves.toEqual({ ok: false, message: 'forbidden' })
    expect(repo.findShopOrderByReference).not.toHaveBeenCalled()
    expect(paypal.refundPayPalCapture).not.toHaveBeenCalled()
  })

  it('requires a reference, confirmation, attempt id and valid positive amount', async () => {
    await expect(
      refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm({ referenceId: '' })),
    ).resolves.toEqual({ ok: false, message: 'invalid' })
    await expect(
      refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm({ confirm: '' })),
    ).resolves.toEqual({ ok: false, message: 'invalid' })
    await expect(
      refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm({ attemptId: 'short' })),
    ).resolves.toEqual({ ok: false, message: 'invalid' })
    for (const invalid of ['', '0', '-5', '50.123', 'abc']) {
      await expect(
        refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm({ amount: invalid })),
      ).resolves.toEqual({ ok: false, message: 'invalid' })
    }
    expect(repo.findShopOrderByReference).not.toHaveBeenCalled()
    expect(paypal.refundPayPalCapture).not.toHaveBeenCalled()
  })

  it('refuses an unpaid order or one without a capture id', async () => {
    repo.findShopOrderByReference.mockResolvedValueOnce({ ...paidOrder, status: 'created' })
    await expect(
      refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm()),
    ).resolves.toEqual({ ok: false, message: 'not_found' })

    repo.findShopOrderByReference.mockResolvedValueOnce({
      ...paidOrder,
      paypalCaptureId: null,
    })
    await expect(
      refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm()),
    ).resolves.toEqual({ ok: false, message: 'no_capture' })
    expect(paypal.refundPayPalCapture).not.toHaveBeenCalled()
  })

  it('issues a partial refund with an explicit amount and per-attempt idempotency key', async () => {
    await expect(
      refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm({ amount: '50' })),
    ).resolves.toEqual({ ok: true, message: '' })

    expect(paypal.refundPayPalCapture).toHaveBeenCalledWith({
      config: { clientId: 'id', clientSecret: 'secret' },
      captureId: 'CAPTURE-1',
      amount: 50,
      requestId,
    })
    expect(repo.recordShopOrderRefund).toHaveBeenCalledWith('ref-1', {
      refundId: 'REFUND-1',
      status: 'COMPLETED',
      amount: 50,
      currency: 'ILS',
      requestId,
      byEmail: 'admin@example.com',
    })
    expect(reviewStore.hideShopReviewsForOrder).not.toHaveBeenCalled()
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'shop.order.refund',
        targetId: 'ref-1',
        metadata: { refundStatus: 'COMPLETED', fullyRefunded: false },
      }),
    )
    expect(cache.revalidatePath).toHaveBeenCalledWith('/admin/orders')
    expect(cache.revalidatePath).toHaveBeenCalledWith('/en/admin/orders')
  })

  it('hides reviews only when cumulative refunds complete the full total', async () => {
    repo.findShopOrderByReference.mockResolvedValue({
      ...paidOrder,
      refunds: [previousRefund],
    })
    paypal.refundPayPalCapture.mockResolvedValue({
      id: 'REFUND-2',
      status: 'COMPLETED',
      amount: 100,
      currency: 'ILS',
    })
    repo.recordShopOrderRefund.mockResolvedValue({
      ok: true,
      fullyRefunded: true,
      alreadyRecorded: false,
    })

    await expect(
      refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm({ amount: '100' })),
    ).resolves.toEqual({ ok: true, message: '' })

    expect(paypal.refundPayPalCapture).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 100, requestId }),
    )
    expect(repo.recordShopOrderRefund).toHaveBeenCalledWith(
      'ref-1',
      expect.objectContaining({ amount: 100, requestId }),
    )
    expect(reviewStore.hideShopReviewsForOrder).toHaveBeenCalledWith('ref-1')
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: { refundStatus: 'COMPLETED', fullyRefunded: true },
      }),
    )
  })

  it('refuses an amount above the remaining unrefunded total', async () => {
    repo.findShopOrderByReference.mockResolvedValue({
      ...paidOrder,
      refunds: [previousRefund],
    })
    await expect(
      refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm({ amount: '100.01' })),
    ).resolves.toEqual({ ok: false, message: 'exceeds_remaining' })
    expect(paypal.refundPayPalCapture).not.toHaveBeenCalled()
    expect(repo.recordShopOrderRefund).not.toHaveBeenCalled()
  })

  it('is a no-op for an order that is already fully refunded', async () => {
    repo.findShopOrderByReference.mockResolvedValue({
      ...paidOrder,
      refundId: 'REFUND-0',
    })

    await expect(
      refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm()),
    ).resolves.toEqual({ ok: true, message: '' })
    expect(paypal.refundPayPalCapture).not.toHaveBeenCalled()
    expect(repo.recordShopOrderRefund).not.toHaveBeenCalled()
    // A retry still reconciles reviews left published by an earlier failure.
    expect(reviewStore.hideShopReviewsForOrder).toHaveBeenCalledWith('ref-1')
  })

  it('treats a repeated partial attempt id as a no-op', async () => {
    repo.findShopOrderByReference.mockResolvedValue({
      ...paidOrder,
      refunds: [
        {
          ...previousRefund,
          requestId,
        },
      ],
    })

    await expect(
      refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm({ amount: '25' })),
    ).resolves.toEqual({ ok: true, message: '' })
    expect(paypal.refundPayPalCapture).not.toHaveBeenCalled()
    expect(repo.recordShopOrderRefund).not.toHaveBeenCalled()
    expect(reviewStore.hideShopReviewsForOrder).not.toHaveBeenCalled()
    expect(cache.revalidatePath).toHaveBeenCalledWith('/admin/orders')
  })

  it('falls back to the requested amount and order currency when PayPal omits them', async () => {
    paypal.refundPayPalCapture.mockResolvedValue({
      id: 'REFUND-3',
      status: 'PENDING',
      amount: null,
      currency: null,
    })

    await refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm({ amount: '25.50' }))
    expect(repo.recordShopOrderRefund).toHaveBeenCalledWith(
      'ref-1',
      expect.objectContaining({
        amount: 25.5,
        currency: 'ILS',
        status: 'PENDING',
      }),
    )
  })

  it('refuses when PayPal is not configured and leaves the order untouched', async () => {
    config.getPayPalConfig.mockReturnValue(null)
    await expect(
      refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm()),
    ).resolves.toEqual({ ok: false, message: 'not_configured' })
    expect(paypal.refundPayPalCapture).not.toHaveBeenCalled()
    expect(repo.recordShopOrderRefund).not.toHaveBeenCalled()
  })

  it('does not record a refund when PayPal refuses or the store write fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    paypal.refundPayPalCapture.mockRejectedValueOnce(new Error('paypal down'))
    await expect(
      refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm()),
    ).resolves.toEqual({ ok: false, message: 'failed' })
    expect(consoleError).toHaveBeenCalledWith('[shop] refund request failed: paypal down')
    consoleError.mockRestore()
    expect(repo.recordShopOrderRefund).not.toHaveBeenCalled()
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()

    repo.recordShopOrderRefund.mockResolvedValueOnce({
      ok: false,
      fullyRefunded: false,
      alreadyRecorded: false,
    })
    await expect(
      refundShopOrder(EMPTY_REFUND_ACTION_STATE, refundForm()),
    ).resolves.toEqual({ ok: false, message: 'failed' })
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
    expect(reviewStore.hideShopReviewsForOrder).not.toHaveBeenCalled()
  })
})

describe('resendOrderReceipt', () => {
  const paidOrder = {
    referenceId: 'ref-1',
    status: 'paid',
    receiptNotifiedAt: null,
  }
  const empty = { ok: false, message: '' as const }

  beforeEach(() => {
    auth.requireAdminSession.mockReset()
    repo.findShopOrderByReference.mockReset()
    notify.notifyPaidOrder.mockReset()
    audit.recordAuditEvent.mockReset()
    cache.revalidatePath.mockReset()
    auth.requireAdminSession.mockResolvedValue({
      ok: true,
      session: { user: { id: 'admin-1', email: 'admin@example.com', role: 'admin' } },
    })
    repo.findShopOrderByReference.mockResolvedValue(paidOrder)
    notify.notifyPaidOrder.mockResolvedValue('sent')
  })

  it('refuses a non-admin caller before reading the order', async () => {
    auth.requireAdminSession.mockResolvedValue({ ok: false, reason: 'forbidden' })

    await expect(
      resendOrderReceipt(empty, form({ referenceId: 'ref-1', confirm: 'yes' })),
    ).resolves.toEqual({ ok: false, message: 'forbidden' })
    expect(repo.findShopOrderByReference).not.toHaveBeenCalled()
    expect(notify.notifyPaidOrder).not.toHaveBeenCalled()
  })

  it('requires a reference and an explicit confirmation', async () => {
    await expect(
      resendOrderReceipt(empty, form({ confirm: 'yes' })),
    ).resolves.toEqual({ ok: false, message: 'invalid' })
    await expect(
      resendOrderReceipt(empty, form({ referenceId: 'ref-1' })),
    ).resolves.toEqual({ ok: false, message: 'invalid' })
    expect(repo.findShopOrderByReference).not.toHaveBeenCalled()
    expect(notify.notifyPaidOrder).not.toHaveBeenCalled()
  })

  it('refuses a missing or unpaid order', async () => {
    repo.findShopOrderByReference.mockResolvedValueOnce(null)
    await expect(
      resendOrderReceipt(empty, form({ referenceId: 'ref-1', confirm: 'yes' })),
    ).resolves.toEqual({ ok: false, message: 'not_found' })

    repo.findShopOrderByReference.mockResolvedValueOnce({ ...paidOrder, status: 'created' })
    await expect(
      resendOrderReceipt(empty, form({ referenceId: 'ref-1', confirm: 'yes' })),
    ).resolves.toEqual({ ok: false, message: 'not_found' })
    expect(notify.notifyPaidOrder).not.toHaveBeenCalled()
  })

  it('sends one receipt, audits the reference and refreshes both locales', async () => {
    await expect(
      resendOrderReceipt(empty, form({ referenceId: 'ref-1', confirm: 'yes' })),
    ).resolves.toEqual({ ok: true, message: '' })

    expect(notify.notifyPaidOrder).toHaveBeenCalledWith('ref-1')
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'shop.order.receipt',
        targetType: 'shop_order',
        targetId: 'ref-1',
        metadata: { source: 'admin' },
      }),
    )
    expect(cache.revalidatePath).toHaveBeenCalledWith('/admin/orders')
    expect(cache.revalidatePath).toHaveBeenCalledWith('/en/admin/orders')
  })

  it('does not send again when the receipt was already accepted', async () => {
    repo.findShopOrderByReference.mockResolvedValue({
      ...paidOrder,
      receiptNotifiedAt: new Date('2026-11-04T09:00:00Z'),
    })

    await expect(
      resendOrderReceipt(empty, form({ referenceId: 'ref-1', confirm: 'yes' })),
    ).resolves.toEqual({ ok: true, message: '' })
    expect(notify.notifyPaidOrder).not.toHaveBeenCalled()
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
    expect(cache.revalidatePath).not.toHaveBeenCalled()
  })

  it('reports a failed send as a message without audit or refresh', async () => {
    notify.notifyPaidOrder.mockResolvedValue('skipped')
    await expect(
      resendOrderReceipt(empty, form({ referenceId: 'ref-1', confirm: 'yes' })),
    ).resolves.toEqual({ ok: false, message: 'failed' })
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
    expect(cache.revalidatePath).not.toHaveBeenCalled()

    notify.notifyPaidOrder.mockResolvedValue('not_found')
    await expect(
      resendOrderReceipt(empty, form({ referenceId: 'ref-1', confirm: 'yes' })),
    ).resolves.toEqual({ ok: false, message: 'not_found' })
  })
})

describe('restockSize', () => {
  beforeEach(() => {
    auth.requireAdminSession.mockReset()
    stock.addStock.mockReset()
    stock.getStockSnapshot.mockReset()
    stockNotify.notifyStockWatchers.mockReset()
    priceNotify.notifyStockReturnWatchers.mockReset()
    cache.revalidatePath.mockReset()
    auth.requireAdminSession.mockResolvedValue({
      ok: true,
      session: { user: { email: 'admin@example.com' } },
    })
    stock.getStockSnapshot.mockResolvedValue({ S: 0, M: 0, L: 0, XL: 0, XXL: 0 })
    stock.addStock.mockResolvedValue(12)
    stockNotify.notifyStockWatchers.mockResolvedValue({ claimed: 0, sent: 0, failed: 0 })
    priceNotify.notifyStockReturnWatchers.mockResolvedValue({ claimed: 0, sent: 0, failed: 0 })
  })

  it('refuses a non-admin caller', async () => {
    auth.requireAdminSession.mockResolvedValue({ ok: false, reason: 'signed_out' })

    await expect(restockSize(form({ size: 'M', quantity: '5' }))).rejects.toThrow(
      'admin access required',
    )
    expect(stock.addStock).not.toHaveBeenCalled()
  })

  it('rejects an unknown size and invalid quantities', async () => {
    await expect(restockSize(form({ size: 'XXXL', quantity: '5' }))).rejects.toThrow(
      'invalid size',
    )
    for (const quantity of ['0', '-1', '1.5', '501', 'many', '']) {
      await expect(
        restockSize(form({ size: 'M', quantity })),
        quantity,
      ).rejects.toThrow('invalid restock quantity')
    }
    expect(stock.addStock).not.toHaveBeenCalled()
  })

  it('adds the units and refreshes both admin pages', async () => {
    await restockSize(form({ size: 'M', quantity: '5' }))

    expect(stock.addStock).toHaveBeenCalledWith('M', 5)
    expect(stockNotify.notifyStockWatchers).toHaveBeenCalledWith('M')
    expect(priceNotify.notifyStockReturnWatchers).toHaveBeenCalledWith('M')
    expect(cache.revalidatePath).toHaveBeenCalledWith('/admin/orders')
    expect(cache.revalidatePath).toHaveBeenCalledWith('/en/admin/orders')
  })

  it('does not send a stock-return alert when the size was already in stock', async () => {
    stock.getStockSnapshot.mockResolvedValue({ S: 0, M: 4, L: 0, XL: 0, XXL: 0 })

    await restockSize(form({ size: 'M', quantity: '5' }))

    expect(priceNotify.notifyStockReturnWatchers).not.toHaveBeenCalled()
  })

  it('refuses when inventory has not been configured', async () => {
    stock.addStock.mockResolvedValue(null)

    await expect(restockSize(form({ size: 'M', quantity: '5' }))).rejects.toThrow(
      'inventory not configured',
    )
    expect(stockNotify.notifyStockWatchers).not.toHaveBeenCalled()
    expect(cache.revalidatePath).not.toHaveBeenCalled()
  })

  it('still saves the restock when the notification run fails', async () => {
    stockNotify.notifyStockWatchers.mockRejectedValue(new Error('mail down'))

    await expect(restockSize(form({ size: 'M', quantity: '5' }))).resolves.toBeUndefined()
    expect(stock.addStock).toHaveBeenCalledWith('M', 5)
    expect(cache.revalidatePath).toHaveBeenCalledWith('/admin/orders')
  })
})

describe('removeStockUnit', () => {
  beforeEach(() => {
    auth.requireAdminSession.mockReset()
    stock.addStock.mockReset()
    stock.removeStock.mockReset()
    stockNotify.notifyStockWatchers.mockReset()
    cache.revalidatePath.mockReset()
    auth.requireAdminSession.mockResolvedValue({
      ok: true,
      session: { user: { email: 'admin@example.com' } },
    })
    stock.removeStock.mockResolvedValue(11)
  })

  it('refuses a non-admin caller', async () => {
    auth.requireAdminSession.mockResolvedValue({ ok: false, reason: 'signed_out' })

    await expect(removeStockUnit(form({ size: 'M' }))).rejects.toThrow('admin access required')
    expect(stock.removeStock).not.toHaveBeenCalled()
  })

  it('rejects an unknown size', async () => {
    await expect(removeStockUnit(form({ size: 'XXXL' }))).rejects.toThrow('invalid size')
    expect(stock.removeStock).not.toHaveBeenCalled()
  })

  it('removes one unit and refreshes both admin pages', async () => {
    await removeStockUnit(form({ size: 'M' }))

    expect(stock.removeStock).toHaveBeenCalledWith('M', 1)
    expect(stockNotify.notifyStockWatchers).not.toHaveBeenCalled()
    expect(cache.revalidatePath).toHaveBeenCalledWith('/admin/orders')
    expect(cache.revalidatePath).toHaveBeenCalledWith('/en/admin/orders')
  })

  it('removes a requested quantity', async () => {
    await removeStockUnit(form({ size: 'M', quantity: '4' }))

    expect(stock.removeStock).toHaveBeenCalledWith('M', 4)
  })

  it('rejects an invalid removal quantity', async () => {
    for (const quantity of ['0', '1.5', '501', 'many']) {
      await expect(
        removeStockUnit(form({ size: 'M', quantity })),
        quantity,
      ).rejects.toThrow('invalid restock quantity')
    }
    expect(stock.removeStock).not.toHaveBeenCalled()
  })

  it('refuses when the size does not have enough stock', async () => {
    stock.removeStock.mockResolvedValue(null)

    await expect(removeStockUnit(form({ size: 'M' }))).rejects.toThrow('insufficient stock')
    expect(cache.revalidatePath).not.toHaveBeenCalled()
  })
})

describe('review moderation actions', () => {
  beforeEach(() => {
    auth.requireAdminSession.mockReset()
    reviewStore.hideShopReview.mockReset()
    reviewStore.unhideShopReview.mockReset()
    reviewStore.softDeleteShopReview.mockReset()
    cache.revalidatePath.mockReset()
    auth.requireAdminSession.mockResolvedValue({
      ok: true,
      session: { user: { email: 'admin@example.com' } },
    })
    reviewStore.hideShopReview.mockResolvedValue(true)
    reviewStore.unhideShopReview.mockResolvedValue(true)
    reviewStore.softDeleteShopReview.mockResolvedValue(true)
  })

  it('refuses a non-admin caller before touching a review', async () => {
    auth.requireAdminSession.mockResolvedValue({ ok: false, reason: 'forbidden' })

    await expect(
      hideShopReviewAction(EMPTY_MODERATION_ACTION_STATE, form({ id: 'review-1' })),
    ).resolves.toEqual({ ok: false, message: 'forbidden' })
    await expect(
      unhideShopReviewAction(EMPTY_MODERATION_ACTION_STATE, form({ id: 'review-1' })),
    ).resolves.toEqual({ ok: false, message: 'forbidden' })
    await expect(
      deleteShopReviewAction(EMPTY_MODERATION_ACTION_STATE, form({ id: 'review-1' })),
    ).resolves.toEqual({ ok: false, message: 'forbidden' })
    expect(reviewStore.hideShopReview).not.toHaveBeenCalled()
    expect(reviewStore.unhideShopReview).not.toHaveBeenCalled()
    expect(reviewStore.softDeleteShopReview).not.toHaveBeenCalled()
  })

  it('rejects a missing id and reports a review that no longer matches', async () => {
    await expect(
      hideShopReviewAction(EMPTY_MODERATION_ACTION_STATE, form({})),
    ).resolves.toEqual({ ok: false, message: 'invalid' })
    await expect(
      unhideShopReviewAction(EMPTY_MODERATION_ACTION_STATE, form({})),
    ).resolves.toEqual({ ok: false, message: 'invalid' })
    await expect(
      deleteShopReviewAction(EMPTY_MODERATION_ACTION_STATE, form({})),
    ).resolves.toEqual({ ok: false, message: 'invalid' })

    reviewStore.hideShopReview.mockResolvedValue(false)
    await expect(
      hideShopReviewAction(EMPTY_MODERATION_ACTION_STATE, form({ id: 'review-1' })),
    ).resolves.toEqual({ ok: false, message: 'not_found' })
    reviewStore.unhideShopReview.mockResolvedValue(false)
    await expect(
      unhideShopReviewAction(EMPTY_MODERATION_ACTION_STATE, form({ id: 'review-1' })),
    ).resolves.toEqual({ ok: false, message: 'not_found' })
    reviewStore.softDeleteShopReview.mockResolvedValue(false)
    await expect(
      deleteShopReviewAction(EMPTY_MODERATION_ACTION_STATE, form({ id: 'review-1' })),
    ).resolves.toEqual({ ok: false, message: 'not_found' })
    expect(cache.revalidatePath).not.toHaveBeenCalled()
  })

  it('hides with a trimmed reason and refreshes both admin pages', async () => {
    await expect(
      hideShopReviewAction(
        EMPTY_MODERATION_ACTION_STATE,
        form({ id: 'review-1', reason: '  spam  ' }),
      ),
    ).resolves.toEqual({ ok: true, message: '' })

    expect(reviewStore.hideShopReview).toHaveBeenCalledWith(
      'review-1',
      'admin@example.com',
      'spam',
    )
    expect(cache.revalidatePath).toHaveBeenCalledWith('/admin/reviews')
    expect(cache.revalidatePath).toHaveBeenCalledWith('/en/admin/reviews')
  })

  it('restores and soft-deletes through the same admin guard', async () => {
    await expect(
      unhideShopReviewAction(EMPTY_MODERATION_ACTION_STATE, form({ id: 'review-1' })),
    ).resolves.toEqual({ ok: true, message: '' })
    await expect(
      deleteShopReviewAction(EMPTY_MODERATION_ACTION_STATE, form({ id: 'review-1' })),
    ).resolves.toEqual({ ok: true, message: '' })

    expect(reviewStore.unhideShopReview).toHaveBeenCalledWith('review-1')
    expect(reviewStore.softDeleteShopReview).toHaveBeenCalledWith(
      'review-1',
      'admin@example.com',
    )
    expect(cache.revalidatePath).toHaveBeenCalledWith('/admin/reviews')
    expect(cache.revalidatePath).toHaveBeenCalledWith('/en/admin/reviews')
  })
})
