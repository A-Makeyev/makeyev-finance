import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({
  db: null as Db | null,
  fail: false,
}))
vi.mock('@/server/auth/mongo', () => ({
  getDb: async () => {
    if (database.fail) throw new Error('mongo down')
    return database.db!
  },
}))

const config = vi.hoisted(() => ({ getShopPricing: vi.fn() }))
vi.mock('@/server/shop/config', () => config)

import {
  SHOP_SHIPPING_RATES_COLLECTION,
  createShopShippingRate,
  deleteShopShippingRate,
  listActiveShopShippingRates,
  listShopShippingRates,
  resolveShopDestinationShipping,
  setShopShippingRateActive,
  updateShopShippingRate,
} from '@/server/shop/shipping'
import type { ShopShippingRateDoc } from '@/server/shop/types'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('shop-shipping-test')
}, 120_000)

beforeEach(async () => {
  database.fail = false
  config.getShopPricing.mockReset()
  config.getShopPricing.mockReturnValue({ unitPrice: 129, shipping: 25 })
  await database.db!.collection(SHOP_SHIPPING_RATES_COLLECTION).deleteMany({})
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

describe('shipping rate storage', () => {
  it('creates active rates, lists them by country and enforces one row per country', async () => {
    const us = await createShopShippingRate({
      countryCode: 'US',
      rateAgorot: 3990,
      updatedBy: 'admin@example.test',
    })
    const gb = await createShopShippingRate({
      countryCode: 'GB',
      rateAgorot: 0,
      updatedBy: null,
    })

    expect(us).toMatchObject({
      countryCode: 'US',
      rateAgorot: 3990,
      active: true,
      updatedBy: 'admin@example.test',
    })
    expect(gb.rateAgorot).toBe(0)
    expect((await listShopShippingRates()).map((doc) => doc.countryCode)).toEqual([
      'GB',
      'US',
    ])

    await expect(
      createShopShippingRate({
        countryCode: 'US',
        rateAgorot: 4990,
        updatedBy: 'admin@example.test',
      }),
    ).rejects.toMatchObject({ code: 11000 })
  })

  it('refuses domestic Israel and invalid country codes at the storage boundary', async () => {
    for (const countryCode of ['IL', 'il', 'ZZ', '', 'USA']) {
      await expect(
        createShopShippingRate({ countryCode, rateAgorot: 1000, updatedBy: null }),
        countryCode,
      ).rejects.toThrow('invalid_country')
    }
  })

  it('updates only the rate and keeps the country fixed', async () => {
    const doc = await createShopShippingRate({
      countryCode: 'US',
      rateAgorot: 3990,
      updatedBy: 'admin@example.test',
    })
    expect(
      await updateShopShippingRate(doc._id.toHexString(), {
        rateAgorot: 0,
        updatedBy: 'second@example.test',
      }),
    ).toBe(true)

    const stored = (await listShopShippingRates())[0]
    expect(stored).toMatchObject({
      countryCode: 'US',
      rateAgorot: 0,
      updatedBy: 'second@example.test',
      active: true,
    })
    expect(await updateShopShippingRate('not-an-id', { rateAgorot: 100, updatedBy: null })).toBe(
      false,
    )
    expect(
      await updateShopShippingRate('507f1f77bcf86cd799439011', {
        rateAgorot: 100,
        updatedBy: null,
      }),
    ).toBe(false)
  })

  it('pauses and resumes a rate without deleting it', async () => {
    const doc = await createShopShippingRate({
      countryCode: 'US',
      rateAgorot: 3990,
      updatedBy: null,
    })
    const id = doc._id.toHexString()

    expect(await setShopShippingRateActive(id, false)).toBe(true)
    expect((await listShopShippingRates())[0].active).toBe(false)
    expect(await setShopShippingRateActive(id, true)).toBe(true)
    expect((await listShopShippingRates())[0].active).toBe(true)
    expect(await setShopShippingRateActive('not-an-id', false)).toBe(false)
    expect(await setShopShippingRateActive('507f1f77bcf86cd799439011', false)).toBe(false)
  })

  it('deletes a rate and reports a missing id', async () => {
    const doc = await createShopShippingRate({
      countryCode: 'US',
      rateAgorot: 3990,
      updatedBy: null,
    })
    const id = doc._id.toHexString()

    expect(await deleteShopShippingRate(id)).toBe(true)
    expect(await deleteShopShippingRate(id)).toBe(false)
    expect(await deleteShopShippingRate('not-an-id')).toBe(false)
    expect(await listShopShippingRates()).toEqual([])
  })
})

describe('active shipping rates and destination resolution', () => {
  it('returns only valid active international rates in sorted order', async () => {
    const now = new Date()
    const base: Omit<ShopShippingRateDoc, 'countryCode' | 'rateAgorot' | 'active'> = {
      createdAt: now,
      updatedAt: now,
      updatedBy: null,
    }
    await database.db!.collection<ShopShippingRateDoc>(SHOP_SHIPPING_RATES_COLLECTION).insertMany([
      { ...base, countryCode: 'US', rateAgorot: 3990, active: true },
      { ...base, countryCode: 'GB', rateAgorot: 0, active: true },
      { ...base, countryCode: 'CA', rateAgorot: 1200, active: false },
      { ...base, countryCode: 'IL', rateAgorot: 900, active: true },
      { ...base, countryCode: 'DE', rateAgorot: 12.5, active: true },
    ])

    await expect(listActiveShopShippingRates()).resolves.toEqual([
      { countryCode: 'GB', rate: 0 },
      { countryCode: 'US', rate: 39.9 },
    ])
  })

  it('resolves Israel from the env rate without touching the database', async () => {
    database.fail = true
    await expect(resolveShopDestinationShipping('IL')).resolves.toBe(25)

    database.fail = false
    config.getShopPricing.mockReturnValue(null)
    await expect(resolveShopDestinationShipping('IL')).resolves.toBeNull()
  })

  it('resolves an active international rate and refuses a missing or paused one', async () => {
    const us = await createShopShippingRate({
      countryCode: 'US',
      rateAgorot: 3990,
      updatedBy: null,
    })
    const ca = await createShopShippingRate({
      countryCode: 'CA',
      rateAgorot: 1200,
      updatedBy: null,
    })
    await setShopShippingRateActive(ca._id.toHexString(), false)

    await expect(resolveShopDestinationShipping('US')).resolves.toBe(39.9)
    await expect(resolveShopDestinationShipping('CA')).resolves.toBeNull()
    await expect(resolveShopDestinationShipping('GB')).resolves.toBeNull()
    await expect(resolveShopDestinationShipping('us')).resolves.toBeNull()
    await expect(resolveShopDestinationShipping('ZZ')).resolves.toBeNull()
    expect(us.active).toBe(true)
  })

  it('propagates database failures for international lookups', async () => {
    await listActiveShopShippingRates()
    database.fail = true
    await expect(resolveShopDestinationShipping('US')).rejects.toThrow('mongo down')
  })
})
