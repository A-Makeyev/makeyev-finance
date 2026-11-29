import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'
import type { ShopOrderDoc } from '@/server/shop/types'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))
import {
  findShopOrderByPaypalId,
  findShopOrderByReference,
  insertShopOrder,
  listPaidShopOrders,
  markShopOrderPaid,
  markShopOrderShippedNotified,
  setShopOrderFulfillment,
} from '@/server/shop/repo'
import type { ShopFulfillmentStatus } from '@/features/shop/fulfillment'

function fulfillment(status: ShopFulfillmentStatus, carrier: string | null = null) {
  return { status, carrier, trackingNumber: carrier ? 'TRACK-1' : null, byEmail: 'admin@example.com' }
}

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('shop-test')
})

beforeEach(async () => {
  await database.db!.collection<ShopOrderDoc>('shop_orders').deleteMany({})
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
    status: 'created',
    stockReserved: 1,
    holdExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
    buyerEmail: null,
    shippingAddress: null,
    createdAt: new Date(),
    paidAt: null,
    ...overrides,
  }
}

describe('shop order store', () => {
  it('stores a created order and finds it by either id', async () => {
    const created = order()
    await insertShopOrder(created)

    expect(await findShopOrderByReference(created.referenceId)).toMatchObject({
      referenceId: created.referenceId,
      status: 'created',
    })
    expect(await findShopOrderByPaypalId(created.paypalOrderId)).toMatchObject({
      paypalOrderId: created.paypalOrderId,
    })
  })

  it('marks an order paid once and keeps the first capture on a retry', async () => {
    const created = order()
    await insertShopOrder(created)

    const paid = await markShopOrderPaid(created.referenceId, {
      captureId: 'CAPTURE-1',
      buyerEmail: 'buyer@example.com',
      shippingAddress: null,
      total: 104,
      currency: 'ILS',
    })
    expect(paid).toMatchObject({
      status: 'paid',
      paypalCaptureId: 'CAPTURE-1',
      buyerEmail: 'buyer@example.com',
    })

    const retried = await markShopOrderPaid(created.referenceId, {
      captureId: 'CAPTURE-2',
      buyerEmail: null,
      shippingAddress: null,
      total: 104,
      currency: 'ILS',
    })
    expect(retried).toMatchObject({ status: 'paid', paypalCaptureId: 'CAPTURE-1' })
  })

  it('reports a missing order instead of creating one', async () => {
    expect(await markShopOrderPaid('missing', {
      captureId: 'CAPTURE-1',
      buyerEmail: null,
      shippingAddress: null,
      total: 104,
      currency: 'ILS',
    })).toBeNull()
    expect(await findShopOrderByReference('missing')).toBeNull()
  })
})

describe('admin fulfilment store', () => {
  const paid = (referenceId: string, paidAt: string, overrides: Partial<ShopOrderDoc> = {}) =>
    order({
      referenceId,
      paypalCaptureId: 'CAPTURE-1',
      status: 'paid',
      paidAt: new Date(paidAt),
      holdExpiresAt: null,
      buyerEmail: 'buyer@example.com',
      ...overrides,
    })

  it('lists paid orders newest payment first and hides unfinished ones', async () => {
    await insertShopOrder(paid('older', '2026-11-01T09:00:00Z'))
    await insertShopOrder(paid('newer', '2026-11-03T09:00:00Z'))
    await insertShopOrder(order({ referenceId: 'created' }))
    await insertShopOrder(order({ referenceId: 'failed', status: 'failed' }))

    const listed = await listPaidShopOrders()
    expect(listed.map((item) => item.referenceId)).toEqual(['newer', 'older'])
  })

  it('honours the list limit', async () => {
    await insertShopOrder(paid('first', '2026-11-01T09:00:00Z'))
    await insertShopOrder(paid('second', '2026-11-02T09:00:00Z'))

    expect((await listPaidShopOrders(1)).map((item) => item.referenceId)).toEqual(['second'])
  })

  it('updates only a paid order and records when it changed', async () => {
    await insertShopOrder(paid('paid-1', '2026-11-01T09:00:00Z'))
    await insertShopOrder(order({ referenceId: 'created-1' }))

    expect(await setShopOrderFulfillment('paid-1', fulfillment('packed'))).toBe(true)
    const stored = await findShopOrderByReference('paid-1')
    expect(stored).toMatchObject({ fulfillmentStatus: 'packed' })
    expect(stored?.fulfillmentUpdatedAt).toBeInstanceOf(Date)
    expect(stored?.fulfillmentHistory).toHaveLength(1)
    expect(stored?.fulfillmentHistory?.[0]).toMatchObject({
      status: 'packed',
      byEmail: 'admin@example.com',
    })

    expect(
      await setShopOrderFulfillment('paid-1', fulfillment('shipped', 'Israel Post')),
    ).toBe(true)
    const shipped = await findShopOrderByReference('paid-1')
    expect(shipped).toMatchObject({
      fulfillmentStatus: 'shipped',
      carrier: 'Israel Post',
      trackingNumber: 'TRACK-1',
    })
    expect(shipped?.fulfillmentHistory?.map((event) => event.status)).toEqual([
      'packed',
      'shipped',
    ])

    expect(await setShopOrderFulfillment('created-1', fulfillment('shipped'))).toBe(false)
    expect(await setShopOrderFulfillment('missing', fulfillment('shipped'))).toBe(false)
    expect((await findShopOrderByReference('created-1'))?.fulfillmentStatus).toBeUndefined()
  })

  it('records the shipping notification once and never on an unpaid order', async () => {
    await insertShopOrder(paid('paid-1', '2026-11-01T09:00:00Z'))
    await insertShopOrder(order({ referenceId: 'created-1' }))

    expect(await markShopOrderShippedNotified('paid-1')).toBe(true)
    const stored = await findShopOrderByReference('paid-1')
    expect(stored?.shippedNotifiedAt).toBeInstanceOf(Date)

    expect(await markShopOrderShippedNotified('created-1')).toBe(false)
    expect(await markShopOrderShippedNotified('missing')).toBe(false)
  })
})
