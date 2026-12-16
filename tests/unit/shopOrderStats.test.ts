import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import { getShopOrderStats, getShopSoldUnitsByProduct } from '@/server/shop/repo'

let mongo: MongoMemoryServer
let client: MongoClient

let sequence = 0

async function insertOrder(input: {
  status: string
  total: number
  paidAt: Date | null
  fulfillmentStatus?: string
  items: Array<{ productId: string; quantity: number }>
}) {
  sequence += 1
  await database.db!.collection('shop_orders').insertOne({
    referenceId: `ref-${sequence}`,
    paypalOrderId: `paypal-${sequence}`,
    items: input.items.map((item) => ({ ...item, size: 'M', unitPrice: 100 })),
    shipping: 0,
    total: input.total,
    currency: 'ILS',
    status: input.status,
    stockReserved: 1,
    holdExpiresAt: null,
    buyerEmail: null,
    shippingAddress: null,
    createdAt: input.paidAt ?? new Date('2026-12-01T00:00:00.000Z'),
    paidAt: input.paidAt,
    ...(input.fulfillmentStatus ? { fulfillmentStatus: input.fulfillmentStatus } : {}),
  })
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('shop-order-stats-test')
}, 120_000)

beforeEach(async () => {
  await database.db!.collection('shop_orders').deleteMany({})
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

describe('shop order stats', () => {
  it('sums revenue, orders, average value, status split and daily buckets', async () => {
    await insertOrder({
      status: 'paid',
      total: 100,
      paidAt: new Date('2026-12-01T10:00:00.000Z'),
      items: [{ productId: 'a', quantity: 2 }],
    })
    await insertOrder({
      status: 'paid',
      total: 200,
      paidAt: new Date('2026-12-02T23:59:00.000Z'),
      fulfillmentStatus: 'packed',
      items: [{ productId: 'b', quantity: 1 }],
    })
    await insertOrder({
      status: 'paid',
      total: 300,
      paidAt: new Date('2026-12-03T08:30:00.000Z'),
      fulfillmentStatus: 'shipped',
      items: [{ productId: 'a', quantity: 1 }],
    })
    // Unpaid orders never reach revenue or the status split.
    await insertOrder({
      status: 'created',
      total: 999,
      paidAt: null,
      items: [{ productId: 'c', quantity: 5 }],
    })

    const stats = await getShopOrderStats('2026-12-01', '2026-12-03')

    expect(stats.orders).toBe(3)
    expect(stats.revenue).toBe(600)
    expect(stats.averageOrderValue).toBe(200)
    expect(stats.statusCounts).toEqual({ unfulfilled: 1, packed: 1, shipped: 1 })
    expect(stats.daily).toEqual([
      { day: '2026-12-01', orders: 1, revenue: 100 },
      { day: '2026-12-02', orders: 1, revenue: 200 },
      { day: '2026-12-03', orders: 1, revenue: 300 },
    ])
  })

  it('emits every day in the window, including days with no sales', async () => {
    await insertOrder({
      status: 'paid',
      total: 50,
      paidAt: new Date('2026-12-02T12:00:00.000Z'),
      items: [{ productId: 'a', quantity: 1 }],
    })
    const stats = await getShopOrderStats('2026-12-01', '2026-12-04')
    expect(stats.daily.map((row) => row.day)).toEqual([
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
    ])
    expect(stats.daily[0]).toEqual({ day: '2026-12-01', orders: 0, revenue: 0 })
    expect(stats.daily[1]).toEqual({ day: '2026-12-02', orders: 1, revenue: 50 })
  })

  it('reports zeroes rather than NaN for a window with no orders', async () => {
    const stats = await getShopOrderStats('2026-12-01', '2026-12-01')
    expect(stats.orders).toBe(0)
    expect(stats.revenue).toBe(0)
    expect(stats.averageOrderValue).toBe(0)
    expect(Number.isNaN(stats.averageOrderValue)).toBe(false)
  })
})

describe('sold units per design', () => {
  it('counts quantities from paid orders and skips the rest', async () => {
    await insertOrder({
      status: 'paid',
      total: 100,
      paidAt: new Date('2026-12-01T10:00:00.000Z'),
      items: [
        { productId: 'a', quantity: 2 },
        { productId: 'b', quantity: 1 },
      ],
    })
    await insertOrder({
      status: 'paid',
      total: 100,
      paidAt: new Date('2026-12-02T10:00:00.000Z'),
      items: [{ productId: 'a', quantity: 3 }],
    })
    await insertOrder({
      status: 'created',
      total: 100,
      paidAt: null,
      items: [{ productId: 'c', quantity: 9 }],
    })

    expect(await getShopSoldUnitsByProduct()).toEqual({ a: 5, b: 1 })
  })

  it('counts only recent paid units when a since date is given', async () => {
    await insertOrder({
      status: 'paid',
      total: 100,
      paidAt: new Date('2026-11-01T10:00:00.000Z'),
      items: [{ productId: 'a', quantity: 4 }],
    })
    await insertOrder({
      status: 'paid',
      total: 100,
      paidAt: new Date('2026-12-10T10:00:00.000Z'),
      items: [{ productId: 'a', quantity: 2 }],
    })

    expect(await getShopSoldUnitsByProduct(new Date('2026-11-16T00:00:00.000Z'))).toEqual({ a: 2 })
    expect(await getShopSoldUnitsByProduct()).toEqual({ a: 6 })
  })
})
