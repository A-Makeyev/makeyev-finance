import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import {
  analyticsDay,
  isShopAnalyticsEvent,
  recordShopAnalyticsEvent,
  recordShopPurchase,
} from '@/server/shop/analytics'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('shop-analytics-test')
})

beforeEach(async () => {
  await database.db!.collection('shop_analytics_daily').deleteMany({})
  await database.db!.collection('shop_analytics_purchases').deleteMany({})
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

async function counters() {
  return database.db!
    .collection('shop_analytics_daily')
    .find({})
    .sort({ event: 1, productId: 1 })
    .toArray()
}

describe('shop analytics', () => {
  it('uses a UTC day bucket', () => {
    expect(analyticsDay(Date.parse('2026-12-01T23:59:59Z'))).toBe('2026-12-01')
    expect(analyticsDay(Date.parse('2026-12-02T00:00:00Z'))).toBe('2026-12-02')
  })

  it('allowlists only the three client events', () => {
    expect(isShopAnalyticsEvent('product_view')).toBe(true)
    expect(isShopAnalyticsEvent('add_to_bag')).toBe(true)
    expect(isShopAnalyticsEvent('checkout_start')).toBe(true)
    expect(isShopAnalyticsEvent('purchase')).toBe(false)
    expect(isShopAnalyticsEvent('')).toBe(false)
  })

  it('counts the same event and design together and separates the rest', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    await recordShopAnalyticsEvent('product_view', 'stonks-only-go-up', now)
    await recordShopAnalyticsEvent('product_view', 'stonks-only-go-up', now)
    await recordShopAnalyticsEvent('add_to_bag', 'stonks-only-go-up', now)
    await recordShopAnalyticsEvent('product_view', 'bought-the-dip', now)
    await recordShopAnalyticsEvent('checkout_start', null, now)

    const rows = await counters()
    expect(rows).toHaveLength(4)
    expect(rows.find((row) => row.event === 'product_view' && row.productId === 'stonks-only-go-up')?.count).toBe(2)
    expect(rows.find((row) => row.event === 'add_to_bag')?.count).toBe(1)
    expect(rows.find((row) => row.event === 'checkout_start')?.count).toBe(1)
  })

  it('counts a purchase once, even when settlement retries', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    expect(await recordShopPurchase('ref-1', now)).toBe(true)
    expect(await recordShopPurchase('ref-1', now)).toBe(false)
    expect(await recordShopPurchase('ref-2', now)).toBe(true)

    const purchase = (await counters()).find((row) => row.event === 'purchase')
    expect(purchase?.count).toBe(2)
    expect(purchase?.productId).toBeNull()
  })

  it('keeps days separate', async () => {
    await recordShopAnalyticsEvent(
      'checkout_start',
      null,
      Date.parse('2026-12-01T10:00:00Z'),
    )
    await recordShopAnalyticsEvent(
      'checkout_start',
      null,
      Date.parse('2026-12-02T10:00:00Z'),
    )

    const rows = await counters()
    expect(rows.map((row) => row.day).sort()).toEqual(['2026-12-01', '2026-12-02'])
    expect(rows.map((row) => row.count)).toEqual([1, 1])
  })
})
