import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import { claimGuestShopOrders } from '@/server/shop/repo'
import { insertShopOrder } from '@/server/shop/repo'
import type { ShopOrderDoc } from '@/server/shop/types'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('claim-test')
})

beforeEach(async () => {
  await database.db!.collection('shop_orders').deleteMany({})
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

function order(overrides: Partial<ShopOrderDoc> = {}): ShopOrderDoc {
  return {
    referenceId: `ref-${Math.random().toString(36).slice(2)}`,
    paypalOrderId: `ORDER-${Math.random().toString(36).slice(2)}`,
    paypalCaptureId: null,
    userId: null,
    items: [{ productId: 'stonks-only-go-up', size: 'M', quantity: 1, unitPrice: 89 }],
    shipping: 15,
    total: 104,
    currency: 'ILS',
    status: 'paid',
    stockReserved: 1,
    holdExpiresAt: null,
    buyerEmail: 'buyer@example.com',
    shippingAddress: null,
    createdAt: new Date(),
    paidAt: new Date(),
    ...overrides,
  }
}

describe('claim guest shop orders', () => {
  it('links orders with a matching buyer email to the user', async () => {
    await insertShopOrder(order({ buyerEmail: 'buyer@example.com' }))
    await insertShopOrder(order({ buyerEmail: 'other@example.com' }))
    const claimed = await claimGuestShopOrders('user-1', 'buyer@example.com')
    expect(claimed).toBe(1)
  })

  it('is case-insensitive on the email', async () => {
    await insertShopOrder(order({ buyerEmail: 'Buyer@Example.com' }))
    const claimed = await claimGuestShopOrders('user-1', 'buyer@example.com')
    expect(claimed).toBe(1)
  })

  it('does not overwrite an already-owned order', async () => {
    await insertShopOrder(order({ buyerEmail: 'buyer@example.com', userId: 'someone-else' }))
    const claimed = await claimGuestShopOrders('user-1', 'buyer@example.com')
    expect(claimed).toBe(0)
  })

  it('returns 0 for an empty email or user id', async () => {
    expect(await claimGuestShopOrders('user-1', '')).toBe(0)
    expect(await claimGuestShopOrders('', 'buyer@example.com')).toBe(0)
  })

  it('is idempotent', async () => {
    await insertShopOrder(order({ buyerEmail: 'buyer@example.com' }))
    await claimGuestShopOrders('user-1', 'buyer@example.com')
    const second = await claimGuestShopOrders('user-1', 'buyer@example.com')
    expect(second).toBe(0)
  })
})
