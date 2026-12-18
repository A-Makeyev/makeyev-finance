import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'
import type { ShopOrderDoc } from '@/server/shop/types'
import {
  LOW_STOCK_THRESHOLD,
  lowStockSizes,
  type ShopSize,
} from '@/features/shop/product'
import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { DEMO_STOCK_BY_SIZE } from '@/server/shop/catalog'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))
import {
  addStock,
  beginCapture,
  getStockSnapshot,
  parseStockCounts,
  releaseExpiredHolds,
  releaseOrderHold,
  releaseQuantities,
  releaseStock,
  removeStock,
  reserveQuantities,
  reserveStock,
} from '@/server/shop/stock'

let mongo: MongoMemoryServer
let client: MongoClient

const env = {
  SHOP_STOCK_S: '1',
  SHOP_STOCK_M: '2',
  SHOP_STOCK_L: '0',
  SHOP_STOCK_XL: '1',
  SHOP_STOCK_XXL: '1',
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('shop-stock-test')
})

beforeEach(async () => {
  await database.db!.dropCollection('shop_inventory').catch(() => undefined)
  await database.db!.dropCollection('shop_orders').catch(() => undefined)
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

function atSize(size: ShopSize, overrides: Partial<ShopOrderDoc> = {}): ShopOrderDoc {
  return order({
    items: [{ productId: 'stonks-only-go-up', size, quantity: 1, unitPrice: 89 }],
    ...overrides,
  })
}

async function insert(doc: ShopOrderDoc) {
  await database.db!.collection<ShopOrderDoc>('shop_orders').insertOne(doc)
}

describe('parseStockCounts', () => {
  it('requires every size and a whole non-negative count', () => {
    expect(parseStockCounts(env)).toEqual({ S: 1, M: 2, L: 0, XL: 1, XXL: 1 })
    expect(parseStockCounts({ ...env, SHOP_STOCK_M: undefined })).toBeNull()
    expect(parseStockCounts({ ...env, SHOP_STOCK_M: '1.5' })).toBeNull()
    expect(parseStockCounts({ ...env, SHOP_STOCK_M: '-1' })).toBeNull()
    expect(parseStockCounts({ ...env, SHOP_STOCK_M: 'many' })).toBeNull()
  })
})

describe('stock reservation', () => {
  it('seeds counts once and never resets stock from a later env value', async () => {
    expect(await getStockSnapshot(env)).toEqual({ S: 1, M: 2, L: 0, XL: 1, XXL: 1 })
    expect(await reserveStock('S', 1, env)).toBe(true)
    expect((await getStockSnapshot({ ...env, SHOP_STOCK_S: '99' }))?.S).toBe(0)
  })

  it('lets exactly one of two concurrent buyers take the last shirt', async () => {
    const results = await Promise.all([
      reserveStock('S', 1, env),
      reserveStock('S', 1, env),
    ])
    expect(results.filter(Boolean)).toHaveLength(1)
    expect((await getStockSnapshot(env))?.S).toBe(0)
  })

  it('refuses more than the size has and returns released stock', async () => {
    expect(await reserveStock('M', 3, env)).toBe(false)
    expect(await reserveStock('M', 2, env)).toBe(true)
    await releaseStock('M', 2)
    expect((await getStockSnapshot(env))?.M).toBe(2)
    expect(await reserveStock('M', 2, env)).toBe(true)
  })

  it('treats a zero-stock size as sold out', async () => {
    expect(await reserveStock('L', 1, env)).toBe(false)
  })

  it('seeds the demo counts when no stock variable is set', async () => {
    expect(await getStockSnapshot({})).toEqual(DEMO_STOCK_BY_SIZE)
    expect(await getStockSnapshot({ NODE_ENV: 'development' })).toEqual(DEMO_STOCK_BY_SIZE)
  })

  it('never seeds demo stock in production without all five variables', async () => {
    expect(await getStockSnapshot({ NODE_ENV: 'production' })).toBeNull()
    // A complete production environment is still accepted.
    expect(await getStockSnapshot({ NODE_ENV: 'production', ...env })).toEqual({
      S: 1,
      M: 2,
      L: 0,
      XL: 1,
      XXL: 1,
    })
  })

  it('refuses a half-set stock environment instead of filling it in', async () => {
    expect(await getStockSnapshot({ SHOP_STOCK_M: '4' })).toBeNull()
  })
})

describe('restocking', () => {
  it('adds units to the current stock', async () => {
    expect(await getStockSnapshot(env)).toMatchObject({ M: 2 })
    expect(await addStock('M', 5, env)).toBe(7)
    expect((await getStockSnapshot(env))?.M).toBe(7)
  })

  it('refuses zero, negative, fractional and oversized additions', async () => {
    for (const quantity of [0, -1, 1.5, 501]) {
      expect(await addStock('M', quantity, env), String(quantity)).toBeNull()
    }
    expect((await getStockSnapshot(env))?.M).toBe(2)
  })

  it('seeds the demo counts and adds to them when no stock is configured', async () => {
    expect(await addStock('M', 5, {})).toBe(DEMO_STOCK_BY_SIZE.M + 5)
  })

  it('cannot add to a half-configured inventory', async () => {
    expect(await addStock('M', 5, { SHOP_STOCK_M: '4' })).toBeNull()
  })

  it('removes units from the current stock', async () => {
    expect(await removeStock('M', 1, env)).toBe(1)
    expect((await getStockSnapshot(env))?.M).toBe(1)
  })

  it('refuses to remove more than the size has and rejects invalid quantities', async () => {
    expect(await removeStock('M', 3, env)).toBeNull()
    expect(await removeStock('L', 1, env)).toBeNull()
    for (const quantity of [0, -1, 1.5, 501]) {
      expect(await removeStock('M', quantity, env), String(quantity)).toBeNull()
    }
    expect((await getStockSnapshot(env))?.M).toBe(2)
  })
})

describe('cart reservations', () => {
  it('reserves every size in the cart', async () => {
    expect(
      await reserveQuantities({ S: 1, M: 2, L: 0, XL: 0, XXL: 0 }, env),
    ).toBe(true)
    const stock = await getStockSnapshot(env)
    expect(stock).toMatchObject({ S: 0, M: 0 })
  })

  it('gives back a partly reserved cart when one size is short', async () => {
    // M has 2, so a 3-unit cart fails after S has already been taken.
    expect(
      await reserveQuantities({ S: 1, M: 3, L: 0, XL: 0, XXL: 0 }, env),
    ).toBe(false)
    expect((await getStockSnapshot(env))?.S).toBe(1)
    expect((await getStockSnapshot(env))?.M).toBe(2)
  })

  it('releases the whole cart', async () => {
    const quantities = { S: 1, M: 2, L: 0, XL: 0, XXL: 0 }
    await reserveQuantities(quantities, env)
    await releaseQuantities(quantities)
    expect(await getStockSnapshot(env)).toEqual({ S: 1, M: 2, L: 0, XL: 1, XXL: 1 })
  })
})

describe('expired holds', () => {
  it('returns an expired hold exactly once', async () => {
    await reserveStock('S', 1, env)
    const expired = atSize('S', { holdExpiresAt: new Date(Date.now() - 1000) })
    await insert(expired)

    expect(await releaseExpiredHolds()).toBe(1)
    expect(await releaseExpiredHolds()).toBe(0)
    expect((await getStockSnapshot(env))?.S).toBe(1)
    const stored = await database.db!
      .collection<ShopOrderDoc>('shop_orders')
      .findOne({ referenceId: expired.referenceId })
    expect(stored).toMatchObject({ status: 'failed', stockReserved: 0 })
  })

  it('leaves an active hold and a paid order alone', async () => {
    await reserveStock('S', 1, env)
    await insert(atSize('S'))
    await insert(
      atSize('M', {
        status: 'paid',
        holdExpiresAt: new Date(Date.now() - 1000),
      }),
    )

    expect(await releaseExpiredHolds()).toBe(0)
    expect((await getStockSnapshot(env))?.S).toBe(0)
  })

  it('releases a cancelled order and ignores a second cancel', async () => {
    await reserveStock('S', 1, env)
    const created = atSize('S')
    await insert(created)

    expect(await releaseOrderHold(created.referenceId)).toBe(true)
    expect(await releaseOrderHold(created.referenceId)).toBe(false)
    expect((await getStockSnapshot(env))?.S).toBe(1)
  })
})

describe('beginCapture', () => {
  it('locks an active hold without changing stock', async () => {
    await reserveStock('S', 1, env)
    const created = atSize('S')
    await insert(created)

    const result = await beginCapture(created.paypalOrderId)
    expect(result).toMatchObject({ ok: true, alreadyPaid: false })
    expect(result.ok && result.order.status).toBe('capturing')
    expect((await getStockSnapshot(env))?.S).toBe(0)
  })

  it('re-takes stock when the hold expired and the size is still available', async () => {
    await reserveStock('S', 1, env)
    const expired = atSize('S', {
      holdExpiresAt: new Date(Date.now() - 1000),
    })
    await insert(expired)

    const result = await beginCapture(expired.paypalOrderId, env)
    expect(result).toMatchObject({ ok: true, alreadyPaid: false })
    if (!result.ok) throw new Error('expected capture')
    expect(result.order.status).toBe('capturing')
    expect(result.order.holdExpiresAt?.getTime()).toBeGreaterThan(Date.now())
    expect((await getStockSnapshot(env))?.S).toBe(0)
  })

  it('takes stock for a created order that has no reservation', async () => {
    // Orders stored before inventory existed have no stockReserved field.
    const legacy = atSize('S', { stockReserved: 0, holdExpiresAt: null })
    await insert(legacy)

    const result = await beginCapture(legacy.paypalOrderId, env)
    expect(result).toMatchObject({ ok: true, alreadyPaid: false })
    expect((await getStockSnapshot(env))?.S).toBe(0)
  })

  it('refuses capture when the released hold cannot take stock again', async () => {
    // A cancelled order has already returned its stock; this size has none.
    const soldOut = atSize('L', { status: 'failed', stockReserved: 0 })
    await insert(soldOut)

    expect(await beginCapture(soldOut.paypalOrderId, env)).toEqual({
      ok: false,
      reason: 'sold_out',
    })
  })

  it('reports an already-paid order without capturing again', async () => {
    const paid = order({ status: 'paid', holdExpiresAt: null })
    await insert(paid)

    expect(await beginCapture(paid.paypalOrderId)).toMatchObject({
      ok: true,
      alreadyPaid: true,
    })
  })
})

describe('low stock summary', () => {
  it('flags zero, one and exactly the threshold, but not a size just above it', () => {
    expect(
      lowStockSizes({
        S: 0,
        M: 1,
        L: LOW_STOCK_THRESHOLD,
        XL: LOW_STOCK_THRESHOLD + 1,
        XXL: 40,
      }),
    ).toEqual(['S', 'M', 'L'])
  })

  it('keeps SHOP_SIZES order and accepts a different threshold', () => {
    expect(lowStockSizes({ S: 4, M: 0, L: 2, XL: 9, XXL: 1 }, 1)).toEqual(['M', 'XXL'])
  })

  it('treats a missing count as needing restock rather than hiding it', () => {
    const stock = { S: 10, M: 10, L: 10, XL: 10 } as Record<ShopSize, number>
    expect(lowStockSizes(stock)).toEqual(['XXL'])
  })

  it('has both low-stock strings, with the size placeholder, in both languages', () => {
    for (const locale of [en, he]) {
      expect(locale.translation.shop.admin.stock.low.trim()).not.toBe('')
      expect(locale.translation.shop.admin.stock.lowSummary).toContain('{{sizes}}')
    }
  })
})
