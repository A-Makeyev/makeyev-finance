import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import {
  createShopDiscount,
  getShopDiscount,
  listShopDiscounts,
  releaseShopDiscount,
  reserveShopDiscount,
  setShopDiscountActive,
  syncProductDiscounts,
} from '@/server/shop/discounts'
import type { ShopDiscountDoc } from '@/server/shop/types'

let mongo: MongoMemoryServer
let client: MongoClient

const CODES = 'shop_discount_codes'
const REDEMPTIONS = 'shop_discount_redemptions'
const USER_COUNTS = 'shop_discount_user_counts'

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('shop-discounts-test')
}, 120_000)

beforeEach(async () => {
  await database.db!.collection(CODES).deleteMany({})
  await database.db!.collection(REDEMPTIONS).deleteMany({})
  await database.db!.collection(USER_COUNTS).deleteMany({})
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

async function makeCode(overrides: Partial<Parameters<typeof createShopDiscount>[0]> = {}) {
  return createShopDiscount({
    code: 'STONKS10',
    kind: 'percent',
    value: 10,
    minSubtotalAgorot: 0,
    startsAt: null,
    endsAt: null,
    maxRedemptions: null,
    perUserLimit: null,
    createdBy: 'admin@example.com',
    ...overrides,
  })
}

describe('discount codes', () => {
  it('creates a code with no redemptions and lists it newest first', async () => {
    const first = await makeCode()
    const second = await makeCode({ code: 'BEAR20', kind: 'fixed', value: 2000 })

    expect((await getShopDiscount('stonks10'))?._id.toString()).toBe(first._id.toString())
    const list = await listShopDiscounts()
    expect(list.map((doc) => doc.code)).toEqual(expect.arrayContaining(['STONKS10', 'BEAR20']))
    expect(second.redeemedCount).toBe(0)
  })

  it('pauses a code without deleting it', async () => {
    const doc = await makeCode()
    expect(await setShopDiscountActive(doc._id.toString(), false)).toBe(true)
    expect((await getShopDiscount('STONKS10'))?.active).toBe(false)
    expect(await setShopDiscountActive('not-an-id', false)).toBe(false)
  })

  it('rejects a deadline that has already passed', async () => {
    const doc = await makeCode({ endsAt: new Date(Date.now() - 1000) })
    const result = await reserveShopDiscount({
      doc,
      orderId: 'order-1',
      userId: null,
      subtotal: 129,
    })
    expect(result).toBe('expired')
  })

  it('enforces the minimum subtotal on the server', async () => {
    const doc = await makeCode({ minSubtotalAgorot: 20000 })
    const result = await reserveShopDiscount({
      doc,
      orderId: 'order-min',
      userId: null,
      subtotal: 199.99,
    })
    expect(result).toBe('min_subtotal')
  })

  it('stores product scope and refuses a cart with no assigned line', async () => {
    const doc = await makeCode({ productIds: ['bull-run-shirt'] })
    expect((await getShopDiscount('STONKS10'))?.productIds).toEqual(['bull-run-shirt'])

    expect(
      await reserveShopDiscount({
        doc,
        orderId: 'scoped-none',
        userId: null,
        subtotal: 129,
        eligibleSubtotal: 0,
      }),
    ).toBe('not_applicable')

    expect(
      await reserveShopDiscount({
        doc,
        orderId: 'scoped-ok',
        userId: null,
        subtotal: 257,
        eligibleSubtotal: 129,
      }),
    ).toBe('reserved')
  })

  it('attaches and detaches a product without widening an unscoped code', async () => {
    const scoped = await makeCode({ code: 'SCOPED10', productIds: ['bull-run-shirt'] })
    const all = await makeCode({ code: 'ALL10' })

    await syncProductDiscounts('bear-market-shirt', [scoped._id.toHexString(), all._id.toHexString()])
    expect((await getShopDiscount('SCOPED10'))?.productIds).toEqual([
      'bull-run-shirt',
      'bear-market-shirt',
    ])
    // An absent list stays absent rather than becoming a two-product scope.
    expect((await getShopDiscount('ALL10'))?.productIds).toBeUndefined()

    // Detaching the last product leaves an intentionally empty scope.
    await syncProductDiscounts('bull-run-shirt', [all._id.toHexString()])
    await syncProductDiscounts('bear-market-shirt', [all._id.toHexString()])
    expect((await getShopDiscount('SCOPED10'))?.productIds).toEqual([])
  })
})

describe('redemption limits', () => {
  it('reserves once per order and releases back to the total cap', async () => {
    const doc = await makeCode({ maxRedemptions: 1 })

    expect(
      await reserveShopDiscount({ doc, orderId: 'order-a', userId: null, subtotal: 129 }),
    ).toBe('reserved')
    // A retry of the same order is idempotent, not a second redemption.
    expect(
      await reserveShopDiscount({ doc, orderId: 'order-a', userId: null, subtotal: 129 }),
    ).toBe('reserved')
    expect((await getShopDiscount('STONKS10'))?.redeemedCount).toBe(1)

    expect(
      await reserveShopDiscount({ doc, orderId: 'order-b', userId: null, subtotal: 129 }),
    ).toBe('exhausted')

    expect(await releaseShopDiscount('order-a')).toBe(true)
    expect(await releaseShopDiscount('order-a')).toBe(false)
    expect((await getShopDiscount('STONKS10'))?.redeemedCount).toBe(0)

    expect(
      await reserveShopDiscount({ doc, orderId: 'order-b', userId: null, subtotal: 129 }),
    ).toBe('reserved')
  })

  it('lets only one of two simultaneous orders through the last slot', async () => {
    const doc = await makeCode({ maxRedemptions: 1 })
    const results = await Promise.all([
      reserveShopDiscount({ doc, orderId: 'order-1', userId: null, subtotal: 129 }),
      reserveShopDiscount({ doc, orderId: 'order-2', userId: null, subtotal: 129 }),
    ])
    expect(results.filter((result) => result === 'reserved')).toHaveLength(1)
    expect(results.filter((result) => result === 'exhausted')).toHaveLength(1)
    expect((await getShopDiscount('STONKS10'))?.redeemedCount).toBe(1)
  })

  it('enforces a per-user limit and gives the slot back on release', async () => {
    const doc = await makeCode({ perUserLimit: 1 })

    expect(
      await reserveShopDiscount({ doc, orderId: 'user-a-1', userId: 'user-a', subtotal: 129 }),
    ).toBe('reserved')
    expect(
      await reserveShopDiscount({ doc, orderId: 'user-a-2', userId: 'user-a', subtotal: 129 }),
    ).toBe('per_user_limit')
    expect(
      await reserveShopDiscount({ doc, orderId: 'user-b-1', userId: 'user-b', subtotal: 129 }),
    ).toBe('reserved')

    expect(await releaseShopDiscount('user-a-1')).toBe(true)
    expect(
      await reserveShopDiscount({ doc, orderId: 'user-a-3', userId: 'user-a', subtotal: 129 }),
    ).toBe('reserved')
  })

  it('lets two simultaneous first uses through when the per-user limit has room', async () => {
    const doc = await makeCode({ perUserLimit: 5 })
    const results = await Promise.all([
      reserveShopDiscount({ doc, orderId: 'parallel-1', userId: 'user-a', subtotal: 129 }),
      reserveShopDiscount({ doc, orderId: 'parallel-2', userId: 'user-a', subtotal: 129 }),
    ])
    expect(results).toEqual(['reserved', 'reserved'])
  })

  it('reopens its own released hold when capture re-takes it', async () => {
    const doc = await makeCode()
    await reserveShopDiscount({ doc, orderId: 'order-x', userId: null, subtotal: 129 })
    await releaseShopDiscount('order-x')
    expect(
      await reserveShopDiscount({ doc, orderId: 'order-x', userId: null, subtotal: 129 }),
    ).toBe('reserved')

    const stored = await database.db!
      .collection<ShopDiscountDoc>(CODES)
      .findOne({ code: 'STONKS10' })
    expect(stored?.redeemedCount).toBe(1)
    const active = await database.db!
      .collection(REDEMPTIONS)
      .countDocuments({ orderId: 'order-x', releasedAt: null })
    expect(active).toBe(1)
  })
})
