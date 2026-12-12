import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import {
  clampAnalyticsDays,
  getShopAnalyticsSummary,
  recordShopAnalyticsEvent,
  recordShopPurchase,
} from '@/server/shop/analytics'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('shop-analytics-summary-test')
})

beforeEach(async () => {
  await database.db!.collection('shop_analytics_daily').deleteMany({})
  await database.db!.collection('shop_analytics_purchases').deleteMany({})
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

const NOW = Date.parse('2026-12-10T12:00:00Z')

describe('shop analytics summary', () => {
  it('clamps the requested window to 1-90 days', () => {
    expect(clampAnalyticsDays(7)).toBe(7)
    expect(clampAnalyticsDays(0)).toBe(1)
    expect(clampAnalyticsDays(200)).toBe(90)
    expect(clampAnalyticsDays(Number.NaN)).toBe(7)
  })

  it('returns an empty, zeroed summary when nothing was recorded', async () => {
    const summary = await getShopAnalyticsSummary(7, NOW)
    expect(summary).toMatchObject({
      days: 7,
      since: '2026-12-04',
      until: '2026-12-10',
      totals: { product_view: 0, add_to_bag: 0, checkout_start: 0, purchase: 0 },
      topDesigns: [],
    })
  })

  it('sums only the window and ranks designs by views, then add-to-bag', async () => {
    await recordShopAnalyticsEvent('product_view', 'stonks-only-go-up', NOW)
    await recordShopAnalyticsEvent('product_view', 'stonks-only-go-up', NOW)
    await recordShopAnalyticsEvent(
      'product_view',
      'stonks-only-go-up',
      Date.parse('2026-12-09T10:00:00Z'),
    )
    await recordShopAnalyticsEvent('product_view', 'stonks-only-go-up', NOW)
    await recordShopAnalyticsEvent('product_view', 'bought-the-dip', NOW)
    await recordShopAnalyticsEvent('product_view', 'bought-the-dip', NOW)
    await recordShopAnalyticsEvent(
      'product_view',
      'bought-the-dip',
      Date.parse('2026-12-10T08:00:00Z'),
    )
    await recordShopAnalyticsEvent('add_to_bag', 'bought-the-dip', NOW)
    await recordShopAnalyticsEvent('checkout_start', null, NOW)
    await recordShopAnalyticsEvent('checkout_start', null, NOW)
    await recordShopPurchase('ref-1', NOW)
    await recordShopPurchase('ref-1', NOW)

    // Outside the 7-day window, and must not affect any total.
    await recordShopAnalyticsEvent(
      'product_view',
      'stonks-only-go-up',
      Date.parse('2026-12-03T10:00:00Z'),
    )
    await recordShopPurchase('ref-old', Date.parse('2026-11-30T10:00:00Z'))

    const summary = await getShopAnalyticsSummary(7, NOW)
    expect(summary.totals).toEqual({
      product_view: 7,
      add_to_bag: 1,
      checkout_start: 2,
      purchase: 1,
    })
    expect(summary.topDesigns).toEqual([
      { productId: 'stonks-only-go-up', views: 4, addToBag: 0 },
      { productId: 'bought-the-dip', views: 3, addToBag: 1 },
    ])
  })

  it('returns one row per day, oldest first, including days with no activity', async () => {
    await recordShopAnalyticsEvent('product_view', 'bought-the-dip', NOW)
    await recordShopAnalyticsEvent('product_view', 'bought-the-dip', NOW)
    await recordShopAnalyticsEvent('add_to_bag', 'bought-the-dip', NOW)
    await recordShopAnalyticsEvent(
      'checkout_start',
      null,
      Date.parse('2026-12-09T10:00:00Z'),
    )
    await recordShopPurchase('ref-daily', Date.parse('2026-12-08T10:00:00Z'))

    const summary = await getShopAnalyticsSummary(7, NOW)
    expect(summary.daily.map((row) => row.day)).toEqual([
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
    ])
    expect(summary.daily.at(-1)).toEqual({
      day: '2026-12-10',
      product_view: 2,
      add_to_bag: 1,
      checkout_start: 0,
      purchase: 0,
    })
    expect(summary.daily[4]).toEqual({
      day: '2026-12-08',
      product_view: 0,
      add_to_bag: 0,
      checkout_start: 0,
      purchase: 1,
    })
    expect(summary.daily[3]).toEqual({
      day: '2026-12-07',
      product_view: 0,
      add_to_bag: 0,
      checkout_start: 0,
      purchase: 0,
    })
    // The per-day rows must add up to the totals the page shows.
    expect(
      summary.daily.reduce((sum, row) => sum + row.product_view, 0),
    ).toBe(summary.totals.product_view)
    expect(summary.daily.reduce((sum, row) => sum + row.purchase, 0)).toBe(
      summary.totals.purchase,
    )
  })

  it('uses a single day when one day is requested', async () => {
    await recordShopAnalyticsEvent('product_view', 'bought-the-dip', NOW)
    const summary = await getShopAnalyticsSummary(1, NOW)
    expect(summary.since).toBe('2026-12-10')
    expect(summary.until).toBe('2026-12-10')
    expect(summary.totals.product_view).toBe(1)
  })
})
