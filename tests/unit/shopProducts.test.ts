import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, MongoServerError, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { SHOP_HERO_SLUG, pickShopHero } from '@/features/shop/product'
import { deleteShopImage, saveShopImage, getShopImage } from '@/server/shop/images'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import {
  SHOP_PRODUCTS_COLLECTION,
  clearFeaturedExcept,
  createProduct,
  getAdminProductDocs,
  getProductDoc,
  getStorefrontDesigns,
  setProductActive,
  updateProduct,
} from '@/server/shop/products'
import { SHOP_SEED_DESIGNS as SHOP_DESIGNS } from '@/server/shop/seedDesigns'

let mongo: MongoMemoryServer
let client: MongoClient

const newProduct = {
  slug: 'test-bull-run',
  name: 'Test Bull Run',
  colour: 'navy' as const,
  theme: 'bulls-bears' as const,
  badge: null,
  featured: false,
  gallery: ['/merch/shirt-collection/test-front.png'],
  description: { he: 'תיאור בדיקה', en: 'Test description' },
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('shop-products-test')
}, 120_000)

beforeEach(async () => {
  // Delete rows rather than drop the collections: the module caches the index
  // creation, so dropping would leave the next test without the unique slug.
  await database.db!.collection(SHOP_PRODUCTS_COLLECTION).deleteMany({})
  await database.db!.collection('shop_product_images').deleteMany({})
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

describe('product catalogue', () => {
  it('seeds every static design on the first read', async () => {
    const designs = await getStorefrontDesigns()
    expect(designs).toHaveLength(SHOP_DESIGNS.length)
    expect(designs[0].slug).toBe(SHOP_DESIGNS[0].slug)
    expect(await database.db!.collection(SHOP_PRODUCTS_COLLECTION).countDocuments()).toBe(
      SHOP_DESIGNS.length,
    )
  })

  it('adds new seed products to an existing database without touching old rows', async () => {
    const seededAt = new Date('2026-01-01T00:00:00Z')
    const first = SHOP_DESIGNS[0]
    await database.db!.collection(SHOP_PRODUCTS_COLLECTION).insertOne({
      slug: first.slug,
      name: 'Admin custom name',
      colour: first.colour,
      theme: first.theme,
      featured: false,
      gallery: [...first.gallery],
      description: { he: 'ישן', en: 'Old' },
      active: true,
      position: 0,
      createdAt: seededAt,
      updatedAt: seededAt,
    })

    const designs = await getStorefrontDesigns()
    expect(designs.find((item) => item.slug === 'cj')?.name).toBe('Ah Shit, Here We Go Again')
    expect((await getProductDoc(first.slug))?.name).toBe('Admin custom name')
    expect((await getProductDoc('cj'))?.position).toBe(75)
  })

  it('moves the old seed featured flag to the new hero', async () => {
    const seededAt = new Date('2026-01-01T00:00:00Z')
    await database.db!.collection(SHOP_PRODUCTS_COLLECTION).insertMany(
      SHOP_DESIGNS.map((item, index) => ({
        slug: item.slug,
        name: item.name,
        colour: item.colour,
        theme: item.theme,
        ...(item.badge ? { badge: item.badge } : {}),
        // The old seed promoted Stonks; the current catalogue promotes the
        // hero constant. This row has not been edited, so it is safe to move.
        featured: item.slug === 'stonks-only-go-up',
        gallery: [...item.gallery],
        description: { he: '', en: '' },
        active: true,
        position: index,
        createdAt: seededAt,
        updatedAt: seededAt,
      })),
    )

    const designs = await getStorefrontDesigns()
    expect(pickShopHero(designs)?.slug).toBe(SHOP_HERO_SLUG)
    expect((await getProductDoc('stonks-only-go-up'))?.featured).toBe(false)
    expect((await getProductDoc(SHOP_HERO_SLUG))?.featured).toBe(true)
  })

  it('migrates the legacy short-that slug and its old gallery paths', async () => {
    const seededAt = new Date('2026-01-01T00:00:00Z')
    await database.db!.collection(SHOP_PRODUCTS_COLLECTION).insertOne({
      slug: 'are-you-gonna-short-that',
      name: 'Are You Gonna Short That',
      colour: 'charcoal',
      theme: 'bulls-bears',
      featured: false,
      gallery: [
        '/merch/shirt-collection/are-you-gonna-short-that-back.png',
        '/merch/shirt-collection/are-you-gonna-short-that-front.png',
      ],
      description: { he: '', en: '' },
      active: true,
      position: 0,
      createdAt: seededAt,
      updatedAt: seededAt,
    })

    const designs = await getStorefrontDesigns()
    const shortThat = designs.find((design) => design.slug === 'short-that')
    expect(shortThat?.gallery).toEqual([
      '/merch/shirt-collection/short-that-back.png',
      '/merch/shirt-collection/short-that-front.png',
    ])
    expect(await getProductDoc('are-you-gonna-short-that')).toBeNull()
    expect((await getProductDoc('short-that'))?.slug).toBe('short-that')
  })

  it('creates an active design at the end of the catalogue', async () => {
    await getStorefrontDesigns()
    await createProduct(newProduct)

    const doc = await getProductDoc(newProduct.slug)
    expect(doc).toMatchObject({
      slug: newProduct.slug,
      active: true,
      position: SHOP_DESIGNS.length,
    })
    expect((await getAdminProductDocs()).some((item) => item.slug === newProduct.slug)).toBe(true)
  })

  it('refuses a duplicate slug', async () => {
    await getStorefrontDesigns()
    await createProduct(newProduct)
    await expect(createProduct(newProduct)).rejects.toBeInstanceOf(MongoServerError)
  })

  it('edits copy and colour without changing the slug', async () => {
    await getStorefrontDesigns()
    await createProduct(newProduct)
    const updated = await updateProduct(newProduct.slug, {
      name: 'Renamed Bull',
      colour: 'burgundy',
      theme: 'trader-life',
      badge: 'new',
      featured: true,
      gallery: newProduct.gallery,
      description: { he: 'עודכן', en: 'Updated' },
    })

    expect(updated).toBe(true)
    expect(await getProductDoc(newProduct.slug)).toMatchObject({
      name: 'Renamed Bull',
      colour: 'burgundy',
      badge: 'new',
      featured: true,
      description: { he: 'עודכן', en: 'Updated' },
    })
  })

  it('archives a design and keeps it in the admin list', async () => {
    await getStorefrontDesigns()
    await createProduct(newProduct)
    await setProductActive(newProduct.slug, false)

    expect(await getProductDoc(newProduct.slug)).toMatchObject({ active: false })
    expect((await getAdminProductDocs()).some((item) => item.slug === newProduct.slug)).toBe(true)
  })

  it('leaves only the featured design marked', async () => {
    await getStorefrontDesigns()
    await createProduct(newProduct)
    const second = { ...newProduct, slug: 'second-design', name: 'Second' }
    await createProduct(second)
    await updateProduct(second.slug, {
      name: 'Second',
      colour: 'navy',
      theme: 'bulls-bears',
      badge: null,
      featured: true,
      gallery: newProduct.gallery,
      description: newProduct.description,
    })

    await clearFeaturedExcept(second.slug)
    expect((await getProductDoc(newProduct.slug))?.featured).toBe(false)
    expect((await getProductDoc(second.slug))?.featured).toBe(true)
  })
})

describe('product images', () => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z4YcAAAAASUVORK5CYII=',
    'base64',
  )

  it('stores an uploaded PNG and serves it back with its type', async () => {
    const url = await saveShopImage(new File([png], 'shirt.png', { type: 'image/png' }))
    expect(url).toMatch(/^\/api\/shop\/images\/[a-f0-9]{24}$/)

    const stored = await getShopImage(url.split('/').pop()!)
    expect(stored?.contentType).toBe('image/png')
    expect(stored?.data.equals(png)).toBe(true)
  })

  it('rejects a file whose bytes are not PNG, JPEG or WebP', async () => {
    await expect(
      saveShopImage(new File(['not an image'], 'fake.png', { type: 'image/png' })),
    ).rejects.toThrow('PNG, JPEG or WebP')
  })

  it('returns null for an unknown or malformed id', async () => {
    expect(await getShopImage('not-an-id')).toBeNull()
    expect(await getShopImage('000000000000000000000000')).toBeNull()
  })

  it('deletes an uploaded photo once no product uses it', async () => {
    const url = await saveShopImage(new File([png], 'shirt.png', { type: 'image/png' }))
    await deleteShopImage(url)
    expect(await getShopImage(url.split('/').pop()!)).toBeNull()
  })

  it('keeps an uploaded photo while a product still lists it', async () => {
    const url = await saveShopImage(new File([png], 'shirt.png', { type: 'image/png' }))
    await createProduct({ ...newProduct, gallery: [url] })
    await deleteShopImage(url)
    expect(await getShopImage(url.split('/').pop()!)).not.toBeNull()
  })

  it('ignores a seed image path that was never stored in the image collection', async () => {
    await expect(deleteShopImage('/merch/shirt-collection/test-front.png')).resolves.toBeUndefined()
  })
})
