import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import {
  SHOP_WISHLISTS_COLLECTION,
  addShopWishlistItem,
  clearShopWishlist,
  listShopWishlist,
  mergeShopWishlist,
  removeShopWishlistItem,
} from '@/server/shop/wishlists'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('wishlist-test')
})

beforeEach(async () => {
  await database.db!.collection(SHOP_WISHLISTS_COLLECTION).deleteMany({})
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

describe('shop wishlist store', () => {
  it('starts empty', async () => {
    expect(await listShopWishlist('user-1')).toEqual([])
  })

  it('adds and lists slugs in insertion order', async () => {
    expect(await addShopWishlistItem('user-1', 'bought-the-dip')).toBe(true)
    expect(await addShopWishlistItem('user-1', 'stonks-only-go-up')).toBe(true)
    expect(await listShopWishlist('user-1')).toEqual(['bought-the-dip', 'stonks-only-go-up'])
  })

  it('does not duplicate a slug', async () => {
    await addShopWishlistItem('user-1', 'bought-the-dip')
    expect(await addShopWishlistItem('user-1', 'bought-the-dip')).toBe(false)
    expect(await listShopWishlist('user-1')).toEqual(['bought-the-dip'])
  })

  it('rejects malformed slugs', async () => {
    expect(await addShopWishlistItem('user-1', 'Bad Slug')).toBe(false)
    expect(await addShopWishlistItem('user-1', '')).toBe(false)
    expect(await listShopWishlist('user-1')).toEqual([])
  })

  it('removes a slug and reports presence', async () => {
    await addShopWishlistItem('user-1', 'bought-the-dip')
    expect(await removeShopWishlistItem('user-1', 'bought-the-dip')).toBe(true)
    expect(await removeShopWishlistItem('user-1', 'bought-the-dip')).toBe(false)
    expect(await listShopWishlist('user-1')).toEqual([])
  })

  it('scopes by user', async () => {
    await addShopWishlistItem('user-1', 'bought-the-dip')
    expect(await listShopWishlist('user-2')).toEqual([])
    expect(await addShopWishlistItem('user-2', 'stonks-only-go-up')).toBe(true)
    expect(await listShopWishlist('user-1')).toEqual(['bought-the-dip'])
  })

  it('merges guest slugs without duplicates and counts additions', async () => {
    await addShopWishlistItem('user-1', 'bought-the-dip')
    const added = await mergeShopWishlist('user-1', ['bought-the-dip', 'stonks-only-go-up', 'bad slug'])
    expect(added).toBe(1)
    expect(await listShopWishlist('user-1')).toEqual(['bought-the-dip', 'stonks-only-go-up'])
  })

  it('merge on an empty account creates the document', async () => {
    const added = await mergeShopWishlist('user-1', ['a-design', 'b-design'])
    expect(added).toBe(2)
    expect(await listShopWishlist('user-1')).toEqual(['a-design', 'b-design'])
  })

  it('clear removes the document', async () => {
    await addShopWishlistItem('user-1', 'bought-the-dip')
    await clearShopWishlist('user-1')
    expect(await listShopWishlist('user-1')).toEqual([])
  })
})
