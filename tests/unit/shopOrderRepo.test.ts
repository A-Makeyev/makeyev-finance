import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'
import type { ShopOrderDoc } from '@/server/shop/types'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))
import {
  addShopCancellationRequest,
  findReviewableShopOrder,
  findShopOrderByPaypalId,
  findShopOrderByReference,
  insertShopOrder,
  listPaidShopOrders,
  listStaleUnpaidOrders,
  markShopOrderPaid,
  recordShopOrderRefund,
  searchPaidShopOrders,
  STALE_UNPAID_ORDER_MS,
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

  it('finds orders by reference or buyer email, case-insensitively', async () => {
    await insertShopOrder(
      paid('ref-alpha', '2026-11-01T09:00:00Z', { buyerEmail: 'first@example.com' }),
    )
    await insertShopOrder(
      paid('ref-beta', '2026-11-02T09:00:00Z', { buyerEmail: 'second@example.com' }),
    )

    const byReference = await searchPaidShopOrders({ query: 'alpha' })
    expect(byReference.orders.map((item) => item.referenceId)).toEqual(['ref-alpha'])
    expect(byReference.total).toBe(1)

    const byEmail = await searchPaidShopOrders({ query: 'SECOND@EXAMPLE' })
    expect(byEmail.orders.map((item) => item.referenceId)).toEqual(['ref-beta'])

    const none = await searchPaidShopOrders({ query: 'nobody@example.com' })
    expect(none.orders).toEqual([])
    expect(none.total).toBe(0)
  })

  it('treats regex characters in the query as literal text', async () => {
    await insertShopOrder(paid('ref-one', '2026-11-01T09:00:00Z'))
    await insertShopOrder(paid('ref-two', '2026-11-02T09:00:00Z'))

    // A wildcard-style query must not match every order.
    expect((await searchPaidShopOrders({ query: '.*' })).total).toBe(0)
    expect((await searchPaidShopOrders({ query: 'ref-one' })).total).toBe(1)
  })

  it('filters by fulfilment status and counts legacy orders as unfulfilled', async () => {
    await insertShopOrder(paid('legacy', '2026-11-01T09:00:00Z'))
    await insertShopOrder(paid('packed', '2026-11-02T09:00:00Z'))
    await insertShopOrder(paid('shipped', '2026-11-03T09:00:00Z'))
    await setShopOrderFulfillment('packed', fulfillment('packed'))
    await setShopOrderFulfillment('shipped', fulfillment('shipped'))

    const unfulfilled = await searchPaidShopOrders({ status: 'unfulfilled' })
    expect(unfulfilled.orders.map((item) => item.referenceId)).toEqual(['legacy'])
    expect(unfulfilled.total).toBe(1)

    const packed = await searchPaidShopOrders({ status: 'packed' })
    expect(packed.orders.map((item) => item.referenceId)).toEqual(['packed'])

    // A query and a status filter are combined, not alternatives.
    const combined = await searchPaidShopOrders({ status: 'shipped', query: 'legacy' })
    expect(combined.total).toBe(0)
  })

  it('pages through newest payments first and clamps a stale page', async () => {
    for (const [referenceId, day] of [
      ['one', '01'],
      ['two', '02'],
      ['three', '03'],
    ] as const) {
      await insertShopOrder(paid(referenceId, `2026-11-${day}T09:00:00Z`))
    }

    const first = await searchPaidShopOrders({ page: 1, pageSize: 2 })
    expect(first.orders.map((item) => item.referenceId)).toEqual(['three', 'two'])
    expect(first.total).toBe(3)
    expect(first.page).toBe(1)

    const second = await searchPaidShopOrders({ page: 2, pageSize: 2 })
    expect(second.orders.map((item) => item.referenceId)).toEqual(['one'])

    const stale = await searchPaidShopOrders({ page: 9, pageSize: 2 })
    expect(stale.page).toBe(2)
    expect(stale.orders.map((item) => item.referenceId)).toEqual(['one'])
  })

  it('shows unfulfilled orders that waited a day before newer ones', async () => {
    const now = Date.now()
    const hour = 60 * 60 * 1000
    await insertShopOrder(paid('shipped-new', new Date(now - 2 * hour).toISOString()))
    await setShopOrderFulfillment('shipped-new', fulfillment('shipped'))
    await insertShopOrder(paid('waiting-old', new Date(now - 72 * hour).toISOString()))
    await insertShopOrder(paid('fresh', new Date(now - 1 * hour).toISOString()))

    const result = await searchPaidShopOrders()
    expect(result.orders.map((item) => item.referenceId)).toEqual([
      'waiting-old',
      'fresh',
      'shipped-new',
    ])
  })

  it('lists expired holds and old in-flight orders for reconciliation', async () => {
    const now = Date.parse('2026-12-01T12:00:00Z')
    const fiveMinutesAgo = new Date(now - 5 * 60 * 1000)
    await insertShopOrder(
      order({ referenceId: 'expired-hold', createdAt: fiveMinutesAgo, holdExpiresAt: new Date(now - 1) }),
    )
    await insertShopOrder(
      order({
        referenceId: 'active-hold',
        createdAt: fiveMinutesAgo,
        holdExpiresAt: new Date(now + 60 * 60 * 1000),
      }),
    )
    await insertShopOrder(
      order({
        referenceId: 'old-capturing',
        status: 'capturing',
        createdAt: new Date(now - STALE_UNPAID_ORDER_MS - 1),
        holdExpiresAt: new Date(now + 60 * 60 * 1000),
      }),
    )
    await insertShopOrder(
      order({
        referenceId: 'paid-old',
        status: 'paid',
        paidAt: fiveMinutesAgo,
        holdExpiresAt: null,
        createdAt: new Date(now - STALE_UNPAID_ORDER_MS * 2),
      }),
    )

    const stale = await listStaleUnpaidOrders(now)
    expect(stale.map((item) => item.referenceId).sort()).toEqual([
      'expired-hold',
      'old-capturing',
    ])
  })

  it('records partial refunds once, keeps history and marks the order full at the total', async () => {
    await insertShopOrder(
      paid('refund-1', '2026-11-01T09:00:00Z', { paypalCaptureId: 'CAPTURE-1', total: 104 }),
    )

    const first = {
      refundId: 'REFUND-1',
      status: 'COMPLETED',
      amount: 40,
      currency: 'ILS',
      requestId: 'refund-CAPTURE-1-attempt-1',
      byEmail: 'admin@example.com',
    }
    expect(await recordShopOrderRefund('refund-1', first)).toEqual({
      ok: true,
      fullyRefunded: false,
      alreadyRecorded: false,
    })
    const partial = await findShopOrderByReference('refund-1')
    expect(partial?.refundId).toBeUndefined()
    expect(partial?.refunds).toHaveLength(1)
    expect(partial?.refunds?.[0]).toMatchObject({
      refundId: 'REFUND-1',
      status: 'COMPLETED',
      amount: 40,
      currency: 'ILS',
      requestId: 'refund-CAPTURE-1-attempt-1',
      byEmail: 'admin@example.com',
    })
    expect(partial?.refunds?.[0].refundedAt).toBeInstanceOf(Date)

    // The same attempt or the same PayPal refund id is not recorded twice.
    expect(
      await recordShopOrderRefund('refund-1', {
        ...first,
        refundId: 'REFUND-2',
      }),
    ).toEqual({
      ok: true,
      fullyRefunded: false,
      alreadyRecorded: true,
    })
    expect(
      await recordShopOrderRefund('refund-1', {
        ...first,
        requestId: 'refund-CAPTURE-1-attempt-2',
      }),
    ).toEqual({
      ok: true,
      fullyRefunded: false,
      alreadyRecorded: true,
    })
    expect((await findShopOrderByReference('refund-1'))?.refunds).toHaveLength(1)

    expect(
      await recordShopOrderRefund('refund-1', {
        ...first,
        refundId: 'REFUND-2',
        requestId: 'refund-CAPTURE-1-attempt-2',
        amount: 64,
      }),
    ).toEqual({
      ok: true,
      fullyRefunded: true,
      alreadyRecorded: false,
    })
    const full = await findShopOrderByReference('refund-1')
    expect(full).toMatchObject({
      refundId: 'REFUND-2',
      refundStatus: 'COMPLETED',
      refundAmount: 104,
      refundCurrency: 'ILS',
      refundedBy: 'admin@example.com',
    })
    expect(full?.refundedAt).toBeInstanceOf(Date)
    expect(full?.refunds?.map((refund) => refund.amount)).toEqual([40, 64])

    // A further attempt on an already full order is not appended.
    expect(
      await recordShopOrderRefund('refund-1', {
        ...first,
        refundId: 'REFUND-3',
        requestId: 'refund-CAPTURE-1-attempt-3',
        amount: 1,
      }),
    ).toEqual({
      ok: true,
      fullyRefunded: true,
      alreadyRecorded: false,
    })
    expect((await findShopOrderByReference('refund-1'))?.refunds).toHaveLength(2)

    await insertShopOrder(order({ referenceId: 'unpaid-refund', total: 104 }))
    expect(await recordShopOrderRefund('unpaid-refund', first)).toEqual({
      ok: false,
      fullyRefunded: false,
      alreadyRecorded: false,
    })
  })

  it('keeps a partially refunded order reviewable until the total is refunded', async () => {
    await insertShopOrder(
      order({
        referenceId: 'review-partial',
        userId: 'user-1',
        status: 'paid',
        paypalCaptureId: 'CAPTURE-REVIEW',
        total: 104,
        items: [{ productId: 'product-1', size: 'M', quantity: 1, unitPrice: 89 }],
        holdExpiresAt: null,
        paidAt: new Date('2026-11-01T09:00:00Z'),
      }),
    )
    expect(await findReviewableShopOrder('user-1', 'product-1')).toEqual({
      referenceId: 'review-partial',
    })

    await recordShopOrderRefund('review-partial', {
      refundId: 'REFUND-PART',
      status: 'COMPLETED',
      amount: 50,
      currency: 'ILS',
      requestId: 'refund-CAPTURE-REVIEW-attempt-1',
      byEmail: 'admin@example.com',
    })
    expect(await findReviewableShopOrder('user-1', 'product-1')).toEqual({
      referenceId: 'review-partial',
    })

    await recordShopOrderRefund('review-partial', {
      refundId: 'REFUND-FULL',
      status: 'COMPLETED',
      amount: 54,
      currency: 'ILS',
      requestId: 'refund-CAPTURE-REVIEW-attempt-2',
      byEmail: 'admin@example.com',
    })
    expect(await findReviewableShopOrder('user-1', 'product-1')).toBeNull()
  })

  it('never lists an unpaid order, even when it matches the query', async () => {
    await insertShopOrder(order({ referenceId: 'unpaid-match', buyerEmail: 'buyer@example.com' }))
    await insertShopOrder(
      paid('paid-match', '2026-11-01T09:00:00Z', { buyerEmail: 'buyer@example.com' }),
    )

    const found = await searchPaidShopOrders({ query: 'match' })
    expect(found.orders.map((item) => item.referenceId)).toEqual(['paid-match'])
    expect(found.total).toBe(1)
  })

  it('appends cancellation notices to a paid order oldest first', async () => {
    await insertShopOrder(paid('cancel-paid', '2026-11-01T09:00:00Z'))
    const first = {
      receivedAt: new Date('2026-12-24T09:00:00Z'),
      name: 'Dana Levi',
      idNumber: '012345678',
      reason: null,
      locale: 'he' as const,
    }
    const second = {
      ...first,
      receivedAt: new Date('2026-12-25T09:00:00Z'),
      reason: 'Second notice',
    }

    expect(await addShopCancellationRequest('cancel-paid', first)).toBe(true)
    expect(await addShopCancellationRequest('cancel-paid', second)).toBe(true)
    expect((await findShopOrderByReference('cancel-paid'))?.cancellationRequests).toEqual([
      first,
      second,
    ])
  })

  it('refuses a cancellation notice for an unpaid, missing or refunded order', async () => {
    await insertShopOrder(order({ referenceId: 'cancel-unpaid', status: 'created' }))
    await insertShopOrder(paid('cancel-refunded', '2026-11-01T09:00:00Z'))
    expect(
      await recordShopOrderRefund('cancel-refunded', {
        refundId: 'REFUND-CANCEL',
        status: 'COMPLETED',
        amount: 104,
        currency: 'ILS',
        requestId: 'refund-CAPTURE-1-attempt-cancel',
        byEmail: 'admin@example.com',
      }),
    ).toMatchObject({ ok: true, fullyRefunded: true })
    const notice = {
      receivedAt: new Date('2026-12-24T09:00:00Z'),
      name: 'Dana Levi',
      idNumber: '012345678',
      reason: null,
      locale: 'he' as const,
    }

    expect(await addShopCancellationRequest('cancel-unpaid', notice)).toBe(false)
    expect(await addShopCancellationRequest('cancel-missing', notice)).toBe(false)
    expect(await addShopCancellationRequest('cancel-refunded', notice)).toBe(false)
    expect(
      (await findShopOrderByReference('cancel-unpaid'))?.cancellationRequests,
    ).toBeUndefined()
    expect(
      (await findShopOrderByReference('cancel-refunded'))?.cancellationRequests,
    ).toBeUndefined()
  })
})
