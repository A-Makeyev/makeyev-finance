import { getDb } from '../auth/mongo'
import { isShopSlugFormat } from '@/features/shop/product'

export const SHOP_WISHLISTS_COLLECTION = 'shop_wishlists'

export interface ShopWishlistDoc {
  userId: string
  slugs: string[]
  createdAt: Date
  updatedAt: Date
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        const collection = db.collection<ShopWishlistDoc>(SHOP_WISHLISTS_COLLECTION)
        await collection.createIndex({ userId: 1 }, { unique: true })
      })
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

function sanitizeSlugs(input: readonly unknown[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const value of input) {
    if (!isShopSlugFormat(value)) continue
    if (seen.has(value)) continue
    seen.add(value)
    result.push(value)
  }
  return result
}

/** The caller's own saved slugs, in insertion order. */
export async function listShopWishlist(userId: string): Promise<string[]> {
  await ensureIndexes()
  const db = await getDb()
  const doc = await db
    .collection<ShopWishlistDoc>(SHOP_WISHLISTS_COLLECTION)
    .findOne({ userId }, { projection: { slugs: 1 } })
  return doc ? sanitizeSlugs(doc.slugs ?? []) : []
}

/** Adds one slug if it is not already saved. Returns true when it was new. */
export async function addShopWishlistItem(userId: string, slug: string): Promise<boolean> {
  if (!isShopSlugFormat(slug)) return false
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<ShopWishlistDoc>(SHOP_WISHLISTS_COLLECTION)
  const now = new Date()

  // Try to push onto an existing document without duplicates.
  const updated = await collection.updateOne(
    { userId, slugs: { $ne: slug } },
    { $push: { slugs: slug }, $set: { updatedAt: now } },
  )
  if (updated.matchedCount > 0 && updated.modifiedCount > 0) return true

  // Either no document yet, or the slug was already present.
  const existing = await collection.findOne({ userId }, { projection: { slugs: 1 } })
  if (existing) {
    // Already saved; nothing to do.
    return false
  }
  // Create the document with this first slug.
  try {
    await collection.insertOne({ userId, slugs: [slug], createdAt: now, updatedAt: now })
    return true
  } catch {
    // Race: another request created it. Retry the push.
    const retry = await collection.updateOne(
      { userId, slugs: { $ne: slug } },
      { $push: { slugs: slug }, $set: { updatedAt: now } },
    )
    return retry.modifiedCount > 0
  }
}

/** Removes one slug. Returns true when it was present. */
export async function removeShopWishlistItem(userId: string, slug: string): Promise<boolean> {
  if (!isShopSlugFormat(slug)) return false
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<ShopWishlistDoc>(SHOP_WISHLISTS_COLLECTION)
  const existing = await collection.findOne({ userId }, { projection: { slugs: 1 } })
  if (!existing || !Array.isArray(existing.slugs) || !existing.slugs.includes(slug)) {
    return false
  }
  const result = await collection.updateOne(
    { userId },
    { $pull: { slugs: slug }, $set: { updatedAt: new Date() } },
  )
  return result.modifiedCount > 0
}

/**
 * Merges guest slugs into the user's saved list, de-duplicating against
 * what is already there. Returns the number of slugs actually added.
 */
export async function mergeShopWishlist(
  userId: string,
  slugs: readonly unknown[],
): Promise<number> {
  const incoming = sanitizeSlugs(slugs)
  if (incoming.length === 0) return 0
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<ShopWishlistDoc>(SHOP_WISHLISTS_COLLECTION)
  const now = new Date()

  const existing = await collection.findOne({ userId }, { projection: { slugs: 1 } })
  const current = existing ? sanitizeSlugs(existing.slugs ?? []) : []
  const toAdd = incoming.filter((slug) => !current.includes(slug))
  if (toAdd.length === 0) return 0

  const merged = [...current, ...toAdd]
  if (existing) {
    await collection.updateOne(
      { userId },
      { $set: { slugs: merged, updatedAt: now } },
    )
  } else {
    try {
      await collection.insertOne({ userId, slugs: merged, createdAt: now, updatedAt: now })
    } catch {
      // Race: re-read and retry once.
      const again = await collection.findOne({ userId }, { projection: { slugs: 1 } })
      const cur = again ? sanitizeSlugs(again.slugs ?? []) : []
      const add = incoming.filter((slug) => !cur.includes(slug))
      if (add.length === 0) return 0
      await collection.updateOne(
        { userId },
        { $set: { slugs: [...cur, ...add], updatedAt: now } },
      )
      return add.length
    }
  }
  return toAdd.length
}

/** Replaces the user's list entirely (used by tests/admin). */
export async function clearShopWishlist(userId: string): Promise<void> {
  await ensureIndexes()
  await (await getDb())
    .collection<ShopWishlistDoc>(SHOP_WISHLISTS_COLLECTION)
    .deleteOne({ userId })
}