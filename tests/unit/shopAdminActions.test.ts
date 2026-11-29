import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({ requireAdminSession: vi.fn() }))
const repo = vi.hoisted(() => ({ setShopOrderFulfillment: vi.fn() }))
const notify = vi.hoisted(() => ({ notifyShippedOrder: vi.fn() }))
const stock = vi.hoisted(() => ({ addStock: vi.fn() }))
const cache = vi.hoisted(() => ({ revalidatePath: vi.fn() }))

vi.mock('@/server/auth/admin', () => auth)
vi.mock('@/server/shop/repo', () => repo)
vi.mock('@/server/shop/notify', () => notify)
vi.mock('@/server/shop/stock', () => stock)
vi.mock('next/cache', () => cache)

import { restockSize, updateFulfillmentStatus } from '@/server/shop/adminActions'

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
      updateFulfillmentStatus(form({ referenceId: 'ref-1', status: 'shipped' })),
    ).rejects.toThrow('admin access required')
    expect(repo.setShopOrderFulfillment).not.toHaveBeenCalled()
    expect(notify.notifyShippedOrder).not.toHaveBeenCalled()
  })

  it('rejects a missing reference and an unknown status', async () => {
    await expect(updateFulfillmentStatus(form({ status: 'shipped' }))).rejects.toThrow(
      'missing order reference',
    )
    await expect(
      updateFulfillmentStatus(form({ referenceId: 'ref-1', status: 'delivered' })),
    ).rejects.toThrow('invalid fulfilment status')
    expect(repo.setShopOrderFulfillment).not.toHaveBeenCalled()
  })

  it('rejects tracking details that cannot be stored', async () => {
    await expect(
      updateFulfillmentStatus(
        form({ referenceId: 'ref-1', status: 'shipped', trackingNumber: 'x'.repeat(65) }),
      ),
    ).rejects.toThrow('invalid tracking details')
    expect(repo.setShopOrderFulfillment).not.toHaveBeenCalled()
  })

  it('refuses to update an order the store does not consider paid', async () => {
    repo.setShopOrderFulfillment.mockResolvedValue(false)

    await expect(
      updateFulfillmentStatus(form({ referenceId: 'created-1', status: 'packed' })),
    ).rejects.toThrow('paid order not found')
    expect(cache.revalidatePath).not.toHaveBeenCalled()
    expect(notify.notifyShippedOrder).not.toHaveBeenCalled()
  })

  it('stores tracking with the status and refreshes both locales', async () => {
    await updateFulfillmentStatus(
      form({
        referenceId: 'ref-1',
        status: 'packed',
        carrier: ' Israel Post ',
        trackingNumber: ' IL123 ',
      }),
    )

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
    await updateFulfillmentStatus(form({ referenceId: 'ref-1', status: 'shipped' }))
    expect(notify.notifyShippedOrder).toHaveBeenCalledWith('ref-1')
  })

  it('keeps the saved status when the notification fails', async () => {
    notify.notifyShippedOrder.mockRejectedValue(new Error('boom'))

    await expect(
      updateFulfillmentStatus(form({ referenceId: 'ref-1', status: 'shipped' })),
    ).resolves.toBeUndefined()
    expect(repo.setShopOrderFulfillment).toHaveBeenCalled()
  })
})

describe('restockSize', () => {
  beforeEach(() => {
    auth.requireAdminSession.mockReset()
    stock.addStock.mockReset()
    cache.revalidatePath.mockReset()
    auth.requireAdminSession.mockResolvedValue({
      ok: true,
      session: { user: { email: 'admin@example.com' } },
    })
    stock.addStock.mockResolvedValue(12)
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
    expect(cache.revalidatePath).toHaveBeenCalledWith('/admin/orders')
    expect(cache.revalidatePath).toHaveBeenCalledWith('/en/admin/orders')
  })

  it('refuses when inventory has not been configured', async () => {
    stock.addStock.mockResolvedValue(null)

    await expect(restockSize(form({ size: 'M', quantity: '5' }))).rejects.toThrow(
      'inventory not configured',
    )
    expect(cache.revalidatePath).not.toHaveBeenCalled()
  })
})
