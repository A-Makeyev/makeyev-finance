import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const contact = vi.hoisted(() => ({ clientIp: vi.fn() }))
const settle = vi.hoisted(() => ({ settleOrderCapture: vi.fn() }))
const stock = vi.hoisted(() => ({ releaseOrderHold: vi.fn() }))
const config = vi.hoisted(() => ({ getPayPalConfig: vi.fn() }))

vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/contact/request', () => contact)
vi.mock('@/server/shop/settle', () => settle)
vi.mock('@/server/shop/stock', () => stock)
vi.mock('@/server/shop/config', () => config)

import { GET as paypalReturn } from '@/app/api/shop/paypal/return/route'
import { GET as paypalCancel } from '@/app/api/shop/paypal/cancel/route'

beforeEach(() => {
  vi.resetAllMocks()
  rate.consumeRateLimit.mockResolvedValue(true)
  contact.clientIp.mockReturnValue('203.0.113.7')
  settle.settleOrderCapture.mockResolvedValue({ ok: true })
  stock.releaseOrderHold.mockResolvedValue(undefined)
  config.getPayPalConfig.mockReturnValue({ clientId: 'id', clientSecret: 'secret' })
})

describe('GET /api/shop/paypal/return rate limit', () => {
  it('allows a request under the limit and settles the capture', async () => {
    const response = await paypalReturn(
      new NextRequest('https://shop.test/api/shop/paypal/return?token=ORDER-1&locale=en'),
    )

    expect(response.status).toBe(303)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'shop-paypal-return',
      key: '203.0.113.7',
      windowSeconds: 600,
      max: 60,
    })
    expect(settle.settleOrderCapture).toHaveBeenCalledWith({
      config: { clientId: 'id', clientSecret: 'secret' },
      orderId: 'ORDER-1',
    })
  })

  it('refuses over the limit before settling', async () => {
    rate.consumeRateLimit.mockResolvedValue(false)

    const response = await paypalReturn(
      new NextRequest('https://shop.test/api/shop/paypal/return?token=ORDER-1&locale=he'),
    )

    expect(response.status).toBe(429)
    expect(await response.json()).toEqual({ ok: false, error: 'rate_limited' })
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(settle.settleOrderCapture).not.toHaveBeenCalled()
  })
})

describe('GET /api/shop/paypal/cancel rate limit', () => {
  it('allows a request under the limit and releases the hold', async () => {
    const response = await paypalCancel(
      new NextRequest('https://shop.test/api/shop/paypal/cancel?ref=REF-1&locale=he'),
    )

    expect(response.status).toBe(303)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'shop-paypal-cancel',
      key: '203.0.113.7',
      windowSeconds: 600,
      max: 60,
    })
    expect(stock.releaseOrderHold).toHaveBeenCalledWith('REF-1')
  })

  it('refuses over the limit before releasing stock', async () => {
    rate.consumeRateLimit.mockResolvedValue(false)

    const response = await paypalCancel(
      new NextRequest('https://shop.test/api/shop/paypal/cancel?ref=REF-1&locale=he'),
    )

    expect(response.status).toBe(429)
    expect(await response.json()).toEqual({ ok: false, error: 'rate_limited' })
    expect(stock.releaseOrderHold).not.toHaveBeenCalled()
  })
})
