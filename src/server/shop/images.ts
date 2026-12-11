import { ObjectId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { SHOP_PRODUCTS_COLLECTION, type ShopProductDoc } from './products'

/**
 * Product photos uploaded through the admin panel.
 *
 * They live in Mongo next to the rest of the shop data instead of a new object
 * storage account: a shirt photo is small, the traffic is low, and the shop
 * already has a database. The bytes are served from a public, immutable route,
 * so Next's image optimizer can still resize them. The size cap and the magic
 * byte check keep a mislabeled or oversized file out of the collection.
 */

const COLLECTION = 'shop_product_images'
export const MAX_SHOP_IMAGE_BYTES = 8 * 1024 * 1024

interface ShopImageDoc {
  _id: ObjectId
  data: Buffer
  contentType: 'image/png' | 'image/jpeg' | 'image/webp'
  filename: string
  createdAt: Date
}

function sniffImageType(buffer: Buffer): ShopImageDoc['contentType'] | null {
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png'
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp'
  }
  return null
}

/** Saves one uploaded photo and returns its public URL. */
export async function saveShopImage(file: File): Promise<string> {
  if (!(file instanceof File) || file.size === 0) {
    throw new Error('[shop] image file is empty')
  }
  if (file.size > MAX_SHOP_IMAGE_BYTES) {
    throw new Error('[shop] image is too large')
  }
  const data = Buffer.from(await file.arrayBuffer())
  const contentType = sniffImageType(data)
  if (!contentType) {
    throw new Error('[shop] image must be PNG, JPEG or WebP')
  }

  const _id = new ObjectId()
  await (await getDb()).collection<ShopImageDoc>(COLLECTION).insertOne({
    _id,
    data,
    contentType,
    filename: file.name.slice(0, 200),
    createdAt: new Date(),
  })
  return `/api/shop/images/${_id.toHexString()}`
}

/**
 * Removes an uploaded photo once nothing references it. A URL is unique per
 * upload, but the reference check stays: a product gallery, a review photo, or
 * a URL saved by hand must not lose its bytes to another record's edit. Seed
 * images are not stored here, so their URLs are ignored.
 */
export async function deleteShopImage(url: string): Promise<void> {
  const id = /^\/api\/shop\/images\/([a-f0-9]{24})$/.exec(url)?.[1]
  if (!id) return
  const db = await getDb()
  const [inGallery, inReview] = await Promise.all([
    db
      .collection<ShopProductDoc>(SHOP_PRODUCTS_COLLECTION)
      .findOne({ gallery: url }, { projection: { _id: 1 } }),
    db.collection('shop_reviews').findOne({ photos: url }, { projection: { _id: 1 } }),
  ])
  if (inGallery || inReview) return
  await db.collection<ShopImageDoc>(COLLECTION).deleteOne({ _id: new ObjectId(id) })
}

export async function getShopImage(
  id: string,
): Promise<{ data: Buffer; contentType: string } | null> {
  if (!ObjectId.isValid(id)) return null
  const doc = await (await getDb())
    .collection<ShopImageDoc>(COLLECTION)
    .findOne({ _id: new ObjectId(id) })
  if (!doc) return null
  // The driver may return BSON Binary rather than a Node Buffer; the route and
  // the tests both expect a Buffer.
  const stored = doc.data as unknown as Buffer | { buffer: Uint8Array }
  const data = Buffer.isBuffer(stored) ? stored : Buffer.from(stored.buffer)
  return { data, contentType: doc.contentType }
}

