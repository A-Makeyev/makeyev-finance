import { describe, expect, it, vi } from 'vitest'
import { PayPalError, type PayPalCaptureResult } from '@/server/shop/paypal'
import { reconcileStaleOrder, type ReconcileDeps } from '@/server/shop/reconcile'
import type { ShopOrderDoc } from '@/server/shop/types'

const NOW = Date.parse('2026-12-01T12:00:00Z')
const config = {
  clientId: 'client-id',
  clientSecret: 'client-secret',
  baseUrl: 'https://paypal.example',
  webhookId: null,
}

function order(overrides: Partial<ShopOrderDoc> = {}): ShopOrderDoc {
  return {
    referenceId: 'ref-1',
    paypalOrderId: 'ORDER-1',
    paypalCaptureId: null,
    userId: null,
    items: [{ productId: 'stonks-only-go-up', size: 'M', quantity: 1, unitPrice: 129 }],
    shipping: 19,
    total: 148,
    currency: 'ILS',
    status: 'created',
    stockReserved: 1,
    holdExpiresAt: new Date(NOW - 1000),
    buyerEmail: null,
    shippingAddress: null,
    createdAt: new Date(NOW - 10 * 60 * 1000),
    paidAt: null,
    ...overrides,
  }
}

function capture(overrides: Partial<PayPalCaptureResult> = {}): PayPalCaptureResult {
  return {
    orderId: 'ORDER-1',
    status: 'APPROVED',
    captureId: null,
    amount: null,
    currency: null,
    payerEmail: null,
    shippingAddress: null,
    ...overrides,
  }
}

function deps(overrides: Partial<ReconcileDeps> = {}): ReconcileDeps {
  return {
    config,
    now: NOW,
    getOrder: vi.fn(async () => capture()),
    settle: vi.fn(async () => ({ ok: true as const, order: order({ status: 'paid' }) })),
    release: vi.fn(async () => true),
    ...overrides,
  }
}

describe('reconcileStaleOrder', () => {
  it('settles a completed payment through the normal settlement path', async () => {
    const settle = vi.fn(async () => ({ ok: true as const, order: order({ status: 'paid' }) }))
    const outcome = await reconcileStaleOrder(
      order(),
      deps({ getOrder: vi.fn(async () => capture({ status: 'COMPLETED' })), settle }),
    )

    expect(outcome).toBe('settled')
    expect(settle).toHaveBeenCalledWith({ config, orderId: 'ORDER-1' })
  })

  it('reports a completed payment that settlement refuses as failed', async () => {
    const outcome = await reconcileStaleOrder(
      order(),
      deps({
        getOrder: vi.fn(async () => capture({ status: 'COMPLETED' })),
        settle: vi.fn(async () => ({ ok: false as const, reason: 'sold_out' as const })),
      }),
    )
    expect(outcome).toBe('failed')
  })

  it('releases an expired hold when PayPal says the order is not completed', async () => {
    const release = vi.fn(async () => true)
    const outcome = await reconcileStaleOrder(
      order({ holdExpiresAt: new Date(NOW - 1) }),
      deps({ release }),
    )
    expect(outcome).toBe('released')
    expect(release).toHaveBeenCalledWith('ref-1')
  })

  it('leaves an active hold alone so the buyer can still pay', async () => {
    const release = vi.fn(async () => true)
    const outcome = await reconcileStaleOrder(
      order({ holdExpiresAt: new Date(NOW + 60 * 60 * 1000) }),
      deps({ release }),
    )
    expect(outcome).toBe('skipped')
    expect(release).not.toHaveBeenCalled()
  })

  it('releases an expired hold when PayPal no longer knows the order', async () => {
    const release = vi.fn(async () => true)
    const outcome = await reconcileStaleOrder(
      order(),
      deps({
        getOrder: vi.fn(async () => {
          throw new PayPalError(404)
        }),
        release,
      }),
    )
    expect(outcome).toBe('released')
    expect(release).toHaveBeenCalled()
  })

  it('retries on a PayPal or network failure without releasing stock', async () => {
    const release = vi.fn(async () => true)
    const outcome = await reconcileStaleOrder(
      order(),
      deps({
        getOrder: vi.fn(async () => {
          throw new PayPalError(500)
        }),
        release,
      }),
    )
    expect(outcome).toBe('failed')
    expect(release).not.toHaveBeenCalled()
  })

  it('skips a paid order and a missing PayPal configuration', async () => {
    const getOrder = vi.fn(async () => capture({ status: 'COMPLETED' }))
    expect(await reconcileStaleOrder(order({ status: 'paid' }), deps({ getOrder }))).toBe(
      'skipped',
    )
    expect(getOrder).not.toHaveBeenCalled()
    expect(await reconcileStaleOrder(order(), deps({ config: null }))).toBe('skipped')
  })
})
