import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoServerError } from 'mongodb'

const auth = vi.hoisted(() => ({ requireAdminSession: vi.fn() }))
const shipping = vi.hoisted(() => ({
  createShopShippingRate: vi.fn(),
  updateShopShippingRate: vi.fn(),
  setShopShippingRateActive: vi.fn(),
  deleteShopShippingRate: vi.fn(),
}))
const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))
const cache = vi.hoisted(() => ({ revalidatePath: vi.fn() }))

vi.mock('@/server/auth/admin', () => auth)
vi.mock('@/server/shop/shipping', () => shipping)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))
vi.mock('next/cache', () => cache)

import { EMPTY_SHIPPING_ACTION_STATE } from '@/features/shop/shippingAdmin'
import {
  createShippingRateAction,
  deleteShippingRateAction,
  setShippingRateActiveAction,
  updateShippingRateAction,
} from '@/server/shop/shippingActions'

function form(fields: Record<string, string>) {
  const data = new FormData()
  for (const [key, value] of Object.entries(fields)) data.set(key, value)
  return data
}

const RATE_ID = '507f1f77bcf86cd799439011'

beforeEach(() => {
  auth.requireAdminSession.mockReset()
  shipping.createShopShippingRate.mockReset()
  shipping.updateShopShippingRate.mockReset()
  shipping.setShopShippingRateActive.mockReset()
  shipping.deleteShopShippingRate.mockReset()
  audit.recordAuditEvent.mockReset()
  audit.recordAuditEvent.mockResolvedValue(undefined)
  cache.revalidatePath.mockReset()

  auth.requireAdminSession.mockResolvedValue({
    ok: true,
    session: {
      user: { id: 'admin-1', email: 'admin@example.test', role: 'admin' },
    },
  })
  shipping.createShopShippingRate.mockResolvedValue({ _id: 'new-id' })
  shipping.updateShopShippingRate.mockResolvedValue(true)
  shipping.setShopShippingRateActive.mockResolvedValue(true)
  shipping.deleteShopShippingRate.mockResolvedValue(true)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('shipping rate admin actions', () => {
  it('refuses a signed-out or non-admin caller before touching rates', async () => {
    auth.requireAdminSession.mockResolvedValue({ ok: false, reason: 'forbidden' })

    await expect(
      createShippingRateAction(
        EMPTY_SHIPPING_ACTION_STATE,
        form({ countryCode: 'US', rate: '25' }),
      ),
    ).resolves.toEqual({ ok: false, message: 'forbidden' })
    await expect(
      updateShippingRateAction(
        EMPTY_SHIPPING_ACTION_STATE,
        form({ id: RATE_ID, rate: '25' }),
      ),
    ).resolves.toEqual({ ok: false, message: 'forbidden' })
    await expect(
      setShippingRateActiveAction(
        EMPTY_SHIPPING_ACTION_STATE,
        form({ id: RATE_ID, active: 'false' }),
      ),
    ).resolves.toEqual({ ok: false, message: 'forbidden' })
    await expect(
      deleteShippingRateAction(EMPTY_SHIPPING_ACTION_STATE, form({ id: RATE_ID })),
    ).resolves.toEqual({ ok: false, message: 'forbidden' })

    expect(shipping.createShopShippingRate).not.toHaveBeenCalled()
    expect(shipping.updateShopShippingRate).not.toHaveBeenCalled()
    expect(shipping.setShopShippingRateActive).not.toHaveBeenCalled()
    expect(shipping.deleteShopShippingRate).not.toHaveBeenCalled()
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
  })

  it('rejects Israel, unknown countries and invalid rates on create', async () => {
    for (const countryCode of ['', 'il', 'ZZ', 'IL', 'USA']) {
      await expect(
        createShippingRateAction(
          EMPTY_SHIPPING_ACTION_STATE,
          form({ countryCode, rate: '25' }),
        ),
        countryCode,
      ).resolves.toEqual({ ok: false, message: 'invalid_country' })
    }
    for (const rate of ['', ' ', '-1', '1.234', 'abc', '1000000.01']) {
      await expect(
        createShippingRateAction(
          EMPTY_SHIPPING_ACTION_STATE,
          form({ countryCode: 'US', rate }),
        ),
        rate,
      ).resolves.toEqual({ ok: false, message: 'invalid_rate' })
    }

    expect(shipping.createShopShippingRate).not.toHaveBeenCalled()
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
  })

  it('creates a rate, audits it and refreshes the admin and shop pages', async () => {
    await expect(
      createShippingRateAction(
        EMPTY_SHIPPING_ACTION_STATE,
        form({ countryCode: 'US', rate: ' 39.9 ' }),
      ),
    ).resolves.toEqual({ ok: true, message: 'created' })

    expect(shipping.createShopShippingRate).toHaveBeenCalledWith({
      countryCode: 'US',
      rateAgorot: 3990,
      updatedBy: 'admin@example.test',
    })
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'shop.shipping.create',
        targetType: 'shop_shipping_rate',
        targetId: 'US',
        metadata: { rateAgorot: 3990, active: true },
      }),
    )
    expect(cache.revalidatePath.mock.calls.map(([path]) => path)).toEqual([
      '/admin/shipping',
      '/en/admin/shipping',
      '/shop',
      '/en/shop',
      '/shop/bag',
      '/en/shop/bag',
    ])
  })

  it('accepts a free shipping rate and does not merge it with an empty field', async () => {
    await expect(
      createShippingRateAction(
        EMPTY_SHIPPING_ACTION_STATE,
        form({ countryCode: 'GB', rate: '0' }),
      ),
    ).resolves.toEqual({ ok: true, message: 'created' })
    expect(shipping.createShopShippingRate).toHaveBeenCalledWith(
      expect.objectContaining({ countryCode: 'GB', rateAgorot: 0 }),
    )
  })

  it('maps a duplicate country and an unexpected create failure', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const duplicate = new MongoServerError({ message: 'duplicate', code: 11000 })
    shipping.createShopShippingRate.mockRejectedValueOnce(duplicate)

    await expect(
      createShippingRateAction(
        EMPTY_SHIPPING_ACTION_STATE,
        form({ countryCode: 'US', rate: '25' }),
      ),
    ).resolves.toEqual({ ok: false, message: 'duplicate_country' })
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
    expect(cache.revalidatePath).not.toHaveBeenCalled()

    shipping.createShopShippingRate.mockRejectedValueOnce(new Error('db down'))
    await expect(
      createShippingRateAction(
        EMPTY_SHIPPING_ACTION_STATE,
        form({ countryCode: 'US', rate: '25' }),
      ),
    ).resolves.toEqual({ ok: false, message: 'error' })
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
    expect(cache.revalidatePath).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalled()
  })

  it('updates a rate and audits the new value', async () => {
    await expect(
      updateShippingRateAction(
        EMPTY_SHIPPING_ACTION_STATE,
        form({ id: RATE_ID, rate: '0' }),
      ),
    ).resolves.toEqual({ ok: true, message: 'updated' })

    expect(shipping.updateShopShippingRate).toHaveBeenCalledWith(RATE_ID, {
      rateAgorot: 0,
      updatedBy: 'admin@example.test',
    })
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'shop.shipping.update',
        targetType: 'shop_shipping_rate',
        targetId: RATE_ID,
        metadata: { rateAgorot: 0 },
      }),
    )
    expect(cache.revalidatePath).toHaveBeenCalledWith('/admin/shipping')
    expect(cache.revalidatePath).toHaveBeenCalledWith('/en/admin/shipping')
  })

  it('rejects an invalid update rate and reports a missing row or failure', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    await expect(
      updateShippingRateAction(
        EMPTY_SHIPPING_ACTION_STATE,
        form({ id: RATE_ID, rate: '' }),
      ),
    ).resolves.toEqual({ ok: false, message: 'invalid_rate' })
    expect(shipping.updateShopShippingRate).not.toHaveBeenCalled()

    shipping.updateShopShippingRate.mockResolvedValueOnce(false)
    await expect(
      updateShippingRateAction(
        EMPTY_SHIPPING_ACTION_STATE,
        form({ id: 'missing', rate: '25' }),
      ),
    ).resolves.toEqual({ ok: false, message: 'not_found' })
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()

    shipping.updateShopShippingRate.mockRejectedValueOnce(new Error('db down'))
    await expect(
      updateShippingRateAction(
        EMPTY_SHIPPING_ACTION_STATE,
        form({ id: RATE_ID, rate: '25' }),
      ),
    ).resolves.toEqual({ ok: false, message: 'error' })
    expect(errorSpy).toHaveBeenCalled()
  })

  it('pauses and resumes a rate with audit metadata', async () => {
    await expect(
      setShippingRateActiveAction(
        EMPTY_SHIPPING_ACTION_STATE,
        form({ id: RATE_ID, active: 'false' }),
      ),
    ).resolves.toEqual({ ok: true, message: 'paused' })
    expect(shipping.setShopShippingRateActive).toHaveBeenLastCalledWith(RATE_ID, false)
    expect(audit.recordAuditEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'shop.shipping.set_active',
        targetType: 'shop_shipping_rate',
        targetId: RATE_ID,
        metadata: { active: false },
      }),
    )

    await expect(
      setShippingRateActiveAction(
        EMPTY_SHIPPING_ACTION_STATE,
        form({ id: RATE_ID, active: 'true' }),
      ),
    ).resolves.toEqual({ ok: true, message: 'resumed' })
    expect(shipping.setShopShippingRateActive).toHaveBeenLastCalledWith(RATE_ID, true)
    expect(audit.recordAuditEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'shop.shipping.set_active',
        metadata: { active: true },
      }),
    )
    expect(cache.revalidatePath).toHaveBeenCalledWith('/shop/bag')
  })

  it('reports a missing or failing status update', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    shipping.setShopShippingRateActive.mockResolvedValueOnce(false)
    await expect(
      setShippingRateActiveAction(
        EMPTY_SHIPPING_ACTION_STATE,
        form({ id: 'missing', active: 'true' }),
      ),
    ).resolves.toEqual({ ok: false, message: 'not_found' })
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()

    shipping.setShopShippingRateActive.mockRejectedValueOnce(new Error('db down'))
    await expect(
      setShippingRateActiveAction(
        EMPTY_SHIPPING_ACTION_STATE,
        form({ id: RATE_ID, active: 'true' }),
      ),
    ).resolves.toEqual({ ok: false, message: 'error' })
    expect(errorSpy).toHaveBeenCalled()
  })

  it('deletes a rate with an audit record and reports missing or failing deletes', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    await expect(
      deleteShippingRateAction(EMPTY_SHIPPING_ACTION_STATE, form({ id: RATE_ID })),
    ).resolves.toEqual({ ok: true, message: 'deleted' })
    expect(shipping.deleteShopShippingRate).toHaveBeenCalledWith(RATE_ID)
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'shop.shipping.delete',
        targetType: 'shop_shipping_rate',
        targetId: RATE_ID,
      }),
    )

    shipping.deleteShopShippingRate.mockResolvedValueOnce(false)
    await expect(
      deleteShippingRateAction(EMPTY_SHIPPING_ACTION_STATE, form({ id: 'missing' })),
    ).resolves.toEqual({ ok: false, message: 'not_found' })

    shipping.deleteShopShippingRate.mockRejectedValueOnce(new Error('db down'))
    await expect(
      deleteShippingRateAction(EMPTY_SHIPPING_ACTION_STATE, form({ id: RATE_ID })),
    ).resolves.toEqual({ ok: false, message: 'error' })
    expect(errorSpy).toHaveBeenCalled()
  })
})
