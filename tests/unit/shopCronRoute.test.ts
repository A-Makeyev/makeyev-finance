import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const reconcile = vi.hoisted(() => vi.fn())
const stockNotify = vi.hoisted(() => ({ notifyWaitingStockWatchers: vi.fn() }))
vi.mock('@/server/shop/reconcile', () => ({ reconcileShopOrders: reconcile }))
vi.mock('@/server/shop/stockNotify', () => stockNotify)

import { POST } from '@/app/api/cron/shop-reconcile/route'

const summary = { checked: 2, settled: 1, released: 1, skipped: 0, failed: 0 }

function request(authorization?: string) {
  return new Request('http://localhost/api/cron/shop-reconcile', {
    method: 'POST',
    headers: authorization ? { Authorization: authorization } : {},
  })
}

beforeEach(() => {
  reconcile.mockReset()
  stockNotify.notifyWaitingStockWatchers.mockReset()
  reconcile.mockResolvedValue(summary)
  stockNotify.notifyWaitingStockWatchers.mockResolvedValue({
    sizes: 0,
    claimed: 0,
    sent: 0,
    failed: 0,
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('shop reconcile route', () => {
  it('closes the route when no secret is configured', async () => {
    vi.stubEnv('CRON_SECRET', '')
    const response = await POST(request('Bearer anything'))
    expect(response.status).toBe(503)
    expect(reconcile).not.toHaveBeenCalled()
  })

  it('refuses a missing or wrong bearer secret', async () => {
    vi.stubEnv('CRON_SECRET', 'the-real-secret')
    expect((await POST(request())).status).toBe(401)
    expect((await POST(request('Bearer wrong'))).status).toBe(401)
    expect((await POST(request('the-real-secret'))).status).toBe(401)
    expect(reconcile).not.toHaveBeenCalled()
  })

  it('runs the sweep with the right secret and returns only counts', async () => {
    vi.stubEnv('CRON_SECRET', 'the-real-secret')
    const response = await POST(request('Bearer the-real-secret'))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true, ...summary })
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(reconcile).toHaveBeenCalledTimes(1)
    expect(stockNotify.notifyWaitingStockWatchers).toHaveBeenCalledTimes(1)
  })

  it('keeps the reconcile result when the stock notification sweep fails', async () => {
    vi.stubEnv('CRON_SECRET', 'the-real-secret')
    stockNotify.notifyWaitingStockWatchers.mockRejectedValueOnce(new Error('mail down'))
    const response = await POST(request('Bearer the-real-secret'))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true, ...summary })
  })

  it('returns a generic failure without order details when the sweep throws', async () => {
    vi.stubEnv('CRON_SECRET', 'the-real-secret')
    reconcile.mockRejectedValueOnce(new Error('database details'))
    const response = await POST(request('Bearer the-real-secret'))
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ ok: false, error: 'failed' })
    expect(stockNotify.notifyWaitingStockWatchers).not.toHaveBeenCalled()
  })
})
