import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'
import {
  SYNC_COLLECTIONS,
  isLoopbackMongoUri,
  parseCollectionSelection,
  syncCatalog,
  uriLabel,
} from '../../scripts/db-sync.mjs'

/**
 * The database sync is the one dev tool that reads production rows, so its two
 * safety rules are tested directly: only catalogue collections can be named,
 * and only loopback targets are accepted. The copy itself runs against real
 * Mongo databases in memory.
 */

describe('parseCollectionSelection', () => {
  it('defaults to the whole catalogue allowlist', () => {
    expect(parseCollectionSelection(undefined).map((entry: { name: string }) => entry.name)).toEqual(
      SYNC_COLLECTIONS.map((entry: { name: string }) => entry.name),
    )
  })

  it('takes a subset, trims names and ignores duplicates', () => {
    expect(
      parseCollectionSelection(' shop_products , shop_discount_codes,shop_products ').map(
        (entry: { name: string }) => entry.name,
      ),
    ).toEqual(['shop_products', 'shop_discount_codes'])
  })

  it('refuses auth and personal collections', () => {
    for (const name of ['user', 'account', 'session', 'shop_orders', 'shop_addresses', 'shop_reviews']) {
      expect(() => parseCollectionSelection(name)).toThrow(/never copied/)
    }
  })

  it('refuses names outside the allowlist', () => {
    expect(() => parseCollectionSelection('not_a_collection')).toThrow(/Allowed:/)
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

describe('syncCatalog against real Mongo databases', () => {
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

    await source.collection('shop_products').insertMany([
      { _id: sourceHa, slug: 'design-a', name: 'Design A', priceAgorot: 1000 },
      { _id: sourceHb, slug: 'design-b', name: 'Design B', priceAgorot: 2000 },
    ])
    await source.collection('shop_inventory').insertOne({ _id: 'M' as never, available: 3 })
    await source.collection('shop_discount_codes').insertOne({ code: 'SAVE10', kind: 'percent', value: 10 })
    // Must never be copied.
    const prodUserId = new ObjectId()
    await source.collection('user').insertOne({ _id: prodUserId, email: 'real@example.test' })

    await target.collection('shop_products').insertMany([
      { _id: localHa, slug: 'design-a', name: 'Design A old', priceAgorot: 500 },
      { _id: localHc, slug: 'design-c', name: 'Local only', priceAgorot: 3000 },
    ])
    await target.collection('shop_discount_codes').insertOne({ code: 'SAVE10', kind: 'percent', value: 5 })
    await target.collection('user').insertOne({
      _id: new ObjectId(),
      email: 'admin@makeyev.local',
    })

    return { source, target, ids: { sourceHb, localHa, localHc, prodUserId } }
  }

  it('updates rows by business key, inserts new ones, and keeps local-only rows', async () => {
    const { source, target, ids } = await seed()
    const lines: string[] = []

    const results = await syncCatalog(source, target, { log: (line: string) => lines.push(line) })

    const products = results.find((result: { collection: string }) => result.collection === 'shop_products')
    expect(products).toMatchObject({ read: 2, inserted: 1, changed: 1, unchanged: 0 })
    expect(lines.some((line) => line.includes('shop_products: 2 in source'))).toBe(true)

    const targetProducts = await target.collection('shop_products').find({}).toArray()
    expect(targetProducts).toHaveLength(3)

    const designA = targetProducts.find((doc) => doc.slug === 'design-a')
    expect(designA?._id.toString()).toBe(ids.localHa.toString())
    expect(designA?.name).toBe('Design A')
    expect(designA?.priceAgorot).toBe(1000)

    const designB = targetProducts.find((doc) => doc.slug === 'design-b')
    expect(designB?._id.toString()).toBe(ids.sourceHb.toString())
    expect(designB?.priceAgorot).toBe(2000)

    // Local-only row is untouched without --prune.
    expect(targetProducts.some((doc) => doc._id.toString() === ids.localHc.toString())).toBe(true)

    const code = await target.collection('shop_discount_codes').findOne({ code: 'SAVE10' })
    expect(code?.value).toBe(10)
    expect(await target.collection('shop_inventory').findOne({ _id: 'M' as never })).toMatchObject({
      available: 3,
    })

    // Auth rows are never copied or touched.
    const users = await target.collection('user').find({}).toArray()
    expect(users).toHaveLength(1)
    expect(users[0]?.email).toBe('admin@makeyev.local')
    expect(await target.collection('user').countDocuments({ _id: ids.prodUserId })).toBe(0)
  })

  it('is a no-op on a second run', async () => {
    const { source, target } = await seed()
    await syncCatalog(source, target, { log: () => {} })

    const results = await syncCatalog(source, target, { log: () => {} })

    const products = results.find((result: { collection: string }) => result.collection === 'shop_products')
    expect(products).toMatchObject({ read: 2, inserted: 0, changed: 0, unchanged: 2 })
  })

  it('removes local-only rows from synced collections with prune, and nothing else', async () => {
    const { source, target, ids } = await seed()
    await syncCatalog(source, target, { log: () => {} })

    const results = await syncCatalog(source, target, { prune: true, log: () => {} })

    const products = results.find((result: { collection: string }) => result.collection === 'shop_products')
    expect(products?.deleted).toBe(1)
    const remaining = await target.collection('shop_products').find({}).toArray()
    expect(remaining.map((doc) => doc.slug).sort()).toEqual(['design-a', 'design-b'])
    expect(remaining.some((doc) => doc._id.toString() === ids.localHc.toString())).toBe(false)

    // A collection that is not synced is never pruned.
    expect(await target.collection('user').countDocuments()).toBe(1)
  })

  it('reports without writing in dry-run mode', async () => {
    const { source, target } = await seed()

    const results = await syncCatalog(source, target, { dryRun: true, log: () => {} })

    const products = results.find((result: { collection: string }) => result.collection === 'shop_products')
    expect(products).toMatchObject({ read: 2, inserted: 1, changed: 1 })
    const unchangedTarget = await target.collection('shop_products').findOne({ slug: 'design-a' })
    expect(unchangedTarget?.priceAgorot).toBe(500)
    expect(await target.collection('shop_products').countDocuments({ slug: 'design-b' })).toBe(0)
    expect((await target.collection('shop_discount_codes').findOne({ code: 'SAVE10' }))?.value).toBe(5)
  })

  it('replaces in place when the same _id now carries a different slug', async () => {
    const { source, target } = await freshDbs()
    const sharedId = new ObjectId()
    await source.collection('shop_products').insertOne({ _id: sharedId, slug: 'renamed', name: 'New' })
    await target.collection('shop_products').insertOne({ _id: sharedId, slug: 'old-slug', name: 'Old' })

    const results = await syncCatalog(source, target, {
      collections: parseCollectionSelection('shop_products'),
      log: () => {},
    })

    expect(results[0]).toMatchObject({ read: 1, inserted: 0, changed: 1 })
    const docs = await target.collection('shop_products').find({}).toArray()
    expect(docs).toHaveLength(1)
    expect(docs[0]).toMatchObject({ slug: 'renamed', name: 'New' })
  })

  it('never copies shop_orders or other personal collections even though they exist in the source', async () => {
    const { source, target } = await freshDbs()
    await source.collection('shop_orders').insertOne({ _id: new ObjectId(), userId: 'prod-user' })
    await source.collection('article_comments').insertOne({ _id: new ObjectId(), email: 'a@b.test' })

    await syncCatalog(source, target, { log: () => {} })

    expect(await target.collection('shop_orders').countDocuments()).toBe(0)
    expect(await target.collection('article_comments').countDocuments()).toBe(0)
  })
})
