import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'
import {
  isLoopbackMongoUri,
  parseCollectionSelection,
  syncDatabase,
  uriLabel,
} from '../../scripts/db-sync.mjs'

/**
 * The database sync is the one dev tool that reads production rows, so its
 * safety rules are tested directly: only loopback targets are accepted, system
 * collections are refused, and the mirror is exact only where it is asked to
 * run. The copy itself runs against real Mongo databases in memory.
 */

describe('parseCollectionSelection', () => {
  it('returns null for all collections when nothing is named', () => {
    expect(parseCollectionSelection(undefined)).toBeNull()
    expect(parseCollectionSelection('   ')).toBeNull()
  })

  it('takes a subset, trims names and ignores duplicates', () => {
    expect(parseCollectionSelection(' shop_products , user,shop_products ')).toEqual([
      'shop_products',
      'user',
    ])
  })

  it('refuses system collections', () => {
    expect(() => parseCollectionSelection('system.users')).toThrow(/system collection/i)
  })
})

describe('target and label rules', () => {
  it('accepts only a loopback target', () => {
    expect(isLoopbackMongoUri('mongodb://127.0.0.1:27017/dev')).toBe(true)
    expect(isLoopbackMongoUri('mongodb://localhost:27017/dev')).toBe(true)
    expect(isLoopbackMongoUri('mongodb://[::1]:27017/dev')).toBe(true)
  })

  it('rejects a deployed or malformed target', () => {
    expect(isLoopbackMongoUri('mongodb+srv://app:pw@cluster.example/dev')).toBe(false)
    expect(isLoopbackMongoUri('mongodb://db.internal:27017/dev')).toBe(false)
    expect(isLoopbackMongoUri('not a uri')).toBe(false)
  })

  it('labels a database without its credentials', () => {
    expect(uriLabel('mongodb://app:super-secret@atlas.example:27017/prod')).toBe(
      'atlas.example:27017/prod',
    )
    expect(uriLabel('mongodb://app:super-secret@atlas.example:27017/prod')).not.toContain(
      'super-secret',
    )
    expect(uriLabel('not a uri')).toBe('the configured Mongo URI')
  })
})

describe('syncDatabase against real Mongo databases', () => {
  let mongo: MongoMemoryServer
  let client: MongoClient
  let counter = 0

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create()
    client = new MongoClient(mongo.getUri())
    await client.connect()
  }, 60_000)

  afterAll(async () => {
    await client.close()
    await mongo.stop()
  })

  async function freshDbs(): Promise<{ source: Db; target: Db }> {
    counter += 1
    return { source: client.db(`sync_source_${counter}`), target: client.db(`sync_target_${counter}`) }
  }

  async function seed() {
    const { source, target } = await freshDbs()
    const sourceHa = new ObjectId()
    const sourceHb = new ObjectId()
    const localHa = new ObjectId()
    const localHc = new ObjectId()
    const prodUserId = new ObjectId()

    await source.collection('shop_products').insertMany([
      { _id: sourceHa, slug: 'design-a', name: 'Design A', priceAgorot: 1000 },
      { _id: sourceHb, slug: 'design-b', name: 'Design B', priceAgorot: 2000 },
    ])
    await source.collection('shop_inventory').insertOne({ _id: 'M' as never, available: 3 })
    await source.collection('shop_discount_codes').insertOne({ code: 'SAVE10', kind: 'percent', value: 10 })
    await source.collection('user').insertOne({ _id: prodUserId, email: 'real@example.test' })
    await source.collection('shop_orders').insertOne({ _id: new ObjectId(), userId: prodUserId })

    await target.collection('shop_products').insertMany([
      { _id: localHa, slug: 'design-a', name: 'Design A old', priceAgorot: 500 },
      { _id: localHc, slug: 'design-c', name: 'Local only', priceAgorot: 3000 },
    ])
    await target.collection('shop_discount_codes').insertOne({ code: 'SAVE10', kind: 'percent', value: 5 })
    await target.collection('user').insertOne({ _id: new ObjectId(), email: 'admin@makeyev.local' })

    return { source, target, ids: { sourceHa, sourceHb, localHa, localHc, prodUserId } }
  }

  it('mirrors every collection, including auth and personal rows, and removes local-only rows', async () => {
    const { source, target, ids } = await seed()
    const lines: string[] = []

    const results = await syncDatabase(source, target, { log: (line: string) => lines.push(line) })

    const products = results.find((result: { collection: string }) => result.collection === 'shop_products')
    expect(products).toMatchObject({ read: 2, inserted: 2, changed: 0, unchanged: 0, deleted: 2 })
    expect(lines.some((line) => line.includes('user: 1 in source'))).toBe(true)

    const targetProducts = await target.collection('shop_products').find({}).toArray()
    expect(targetProducts).toHaveLength(2)
    expect(targetProducts.find((doc) => doc.slug === 'design-a')?._id.toString()).toBe(
      ids.sourceHa.toString(),
    )
    expect(targetProducts.some((doc) => doc._id.toString() === ids.localHc.toString())).toBe(false)

    const code = await target.collection('shop_discount_codes').findOne({ code: 'SAVE10' })
    expect(code?.value).toBe(10)
    expect(await target.collection('shop_inventory').findOne({ _id: 'M' as never })).toMatchObject({
      available: 3,
    })

    // Auth and personal rows are mirrored too, and local dev users are removed.
    const users = await target.collection('user').find({}).toArray()
    expect(users).toHaveLength(1)
    expect(users[0]?._id.toString()).toBe(ids.prodUserId.toString())
    expect(users[0]?.email).toBe('real@example.test')
    expect(await target.collection('shop_orders').countDocuments()).toBe(1)
  })

  it('clears a collection when the source collection is empty', async () => {
    const { source, target } = await freshDbs()
    await source.createCollection('shop_wishlists')
    await target.collection('shop_wishlists').insertOne({ _id: new ObjectId(), userId: 'x' })

    const results = await syncDatabase(source, target, { log: () => {} })

    const wishlists = results.find(
      (result: { collection: string }) => result.collection === 'shop_wishlists',
    )
    expect(wishlists).toMatchObject({ read: 0, deleted: 1 })
    expect(await target.collection('shop_wishlists').countDocuments()).toBe(0)
  })

  it('replaces a changed document with the same _id', async () => {
    const { source, target } = await freshDbs()
    const id = new ObjectId()
    await source.collection('shop_products').insertOne({ _id: id, slug: 'a', name: 'New', priceAgorot: 900 })
    await target.collection('shop_products').insertOne({ _id: id, slug: 'a', name: 'Old', priceAgorot: 100 })

    const results = await syncDatabase(source, target, { log: () => {} })

    expect(results[0]).toMatchObject({ read: 1, inserted: 0, changed: 1, unchanged: 0, deleted: 0 })
    expect(await target.collection('shop_products').findOne({ _id: id })).toMatchObject({
      name: 'New',
      priceAgorot: 900,
    })
  })

  it('is a no-op on a second run', async () => {
    const { source, target } = await seed()
    await syncDatabase(source, target, { log: () => {} })

    const results = await syncDatabase(source, target, { log: () => {} })

    for (const result of results) {
      expect(result).toMatchObject({ inserted: 0, changed: 0, deleted: 0 })
    }
  })

  it('mirrors only the named collections when a subset is selected', async () => {
    const { source, target } = await seed()

    await syncDatabase(source, target, { collections: ['shop_products'], log: () => {} })

    expect(await target.collection('shop_products').countDocuments()).toBe(2)
    // Untouched collections keep their local rows.
    expect(await target.collection('user').countDocuments()).toBe(1)
    expect((await target.collection('user').findOne({}))?.email).toBe('admin@makeyev.local')
    expect(await target.collection('shop_orders').countDocuments()).toBe(0)
  })

  it('refuses a collection name that is not in the source database', async () => {
    const { source, target } = await seed()

    await expect(
      syncDatabase(source, target, { collections: ['not_a_collection'], log: () => {} }),
    ).rejects.toThrow(/not in the source database/)
  })

  it('reports without writing in dry-run mode', async () => {
    const { source, target } = await seed()

    const results = await syncDatabase(source, target, { dryRun: true, log: () => {} })

    const products = results.find((result: { collection: string }) => result.collection === 'shop_products')
    expect(products).toMatchObject({ read: 2, inserted: 2, changed: 0, unchanged: 0, deleted: 2 })
    expect((await target.collection('shop_products').findOne({ slug: 'design-a' }))?.priceAgorot).toBe(500)
    expect(await target.collection('shop_products').countDocuments({ slug: 'design-b' })).toBe(0)
    expect(await target.collection('shop_products').countDocuments({ slug: 'design-c' })).toBe(1)
    expect((await target.collection('shop_discount_codes').findOne({ code: 'SAVE10' }))?.value).toBe(5)
    expect((await target.collection('user').findOne({}))?.email).toBe('admin@makeyev.local')
  })

  it('keeps existing target indexes while mirroring rows', async () => {
    const { source, target } = await seed()
    await target.collection('shop_products').createIndex({ slug: 1 }, { unique: true })

    await syncDatabase(source, target, { collections: ['shop_products'], log: () => {} })

    const indexes = await target.collection('shop_products').indexes()
    expect(indexes.some((index) => index.unique === true && index.key.slug === 1)).toBe(true)
  })
})
