import { cache } from 'react'
import type { Collection } from 'mongodb'
import { getDb } from '../auth/mongo'
import {
  SHOP_HERO_SLUG,
  isShopColour,
  isShopTheme,
  pickShopBadges,
  RECENT_SALES_DAYS,
  type ShopBadge,
  type ShopColour,
  type ShopDesign,
  type ShopGallery,
  type ShopTheme,
} from '@/features/shop/product'
import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { resolveShopPrice } from '@/features/shop/pricing'
import { getShopPricing } from './config'
import { getShopReviewSummaries } from './reviews'
import { getShopSoldUnitsByProduct } from './repo'
import { SHOP_SEED_DESIGNS } from './seedDesigns'

/**
 * The live product catalogue.
 *
 * The code catalogue in `product.ts` is the seed and the fallback. On the first
 * read the seed rows are written to `shop_products`; after that the database is
 * the storefront's source of truth, so an admin can add, edit or archive a
 * design without a deploy. If the database is unavailable the static catalogue
 * is returned, which keeps the public shop readable and lets checkout fail
 * safely on its own stock/pricing checks.
 *
 * Price and stock are deliberately NOT per product: every design is the same
 * blank shirt, so the shop keeps one server-set price and one per-size stock.
 */

export const SHOP_PRODUCTS_COLLECTION = 'shop_products'

export interface ShopProductDoc {
  slug: string
  name: string
  colour: ShopColour
  /** Exact swatch chosen by the admin; absent falls back to the preset. */
  colourHex?: string | null
  theme: ShopTheme
  badge?: ShopBadge
  featured: boolean
  gallery: string[]
  description: { he: string; en: string }
  active: boolean
  position: number
  /** Per-product base price in agorot; absent falls back to the env price. */
  priceAgorot?: number | null
  /** Temporary sale price in agorot; only charges while below the base price. */
  salePriceAgorot?: number | null
  /** When the sale ends; absent means it does not expire. */
  saleEndsAt?: Date | null
  createdAt: Date
  updatedAt: Date
  /**
   * When the admin moved the design to the trash. Absent or null means it is
   * not deleted; the public catalogue never shows a row with a date here.
   */
  deletedAt?: Date | null
}

/** How long a trashed design can be restored before it is purged for good. */
export const PRODUCT_TRASH_RETENTION_DAYS = 30

function seedDescription(slug: string): { he: string; en: string } {
  const heDesigns = he.translation.shop.designs as Record<string, { description: string }>
  const enDesigns = en.translation.shop.designs as Record<string, { description: string }>
  return {
    he: heDesigns[slug]?.description ?? '',
    en: enDesigns[slug]?.description ?? '',
  }
}

function seedDocs(): ShopProductDoc[] {
  const now = new Date()
  return SHOP_SEED_DESIGNS.map((design, index) => ({
    slug: design.slug,
    name: design.name,
    colour: design.colour,
    theme: design.theme,
    ...(design.badge ? { badge: design.badge } : {}),
    featured: design.featured === true,
    gallery: [...design.gallery],
    description: seedDescription(design.slug),
    active: true,
    position: index,
    createdAt: now,
    updatedAt: now,
  }))
}

function toDesign(
  doc: ShopProductDoc,
  fallbackUnitPrice: number | null,
  now: Date,
): ShopDesign | null {
  if (
    typeof doc.slug !== 'string' ||
    typeof doc.name !== 'string' ||
    !isShopColour(doc.colour) ||
    !isShopTheme(doc.theme) ||
    !Array.isArray(doc.gallery) ||
    doc.gallery.length === 0 ||
    !doc.gallery.every((src) => typeof src === 'string' && src.length > 0)
  ) {
    return null
  }
  const price = resolveShopPrice(fallbackUnitPrice, {
    priceAgorot: doc.priceAgorot,
    salePriceAgorot: doc.salePriceAgorot,
    saleEndsAt: doc.saleEndsAt,
  }, now)

  return {
    slug: doc.slug,
    name: doc.name,
    gallery: doc.gallery as unknown as ShopGallery,
    colour: doc.colour,
    ...(typeof doc.colourHex === 'string' && /^#[0-9a-f]{6}$/i.test(doc.colourHex)
      ? { colourHex: doc.colourHex.toLowerCase() }
      : {}),
    theme: doc.theme,
    ...(doc.createdAt instanceof Date ? { createdAt: doc.createdAt.toISOString() } : {}),
    ...(doc.featured ? { featured: true } : {}),
    description:
      doc.description && typeof doc.description.he === 'string' && typeof doc.description.en === 'string'
        ? { he: doc.description.he, en: doc.description.en }
        : { he: '', en: '' },
    ...(price
      ? {
          unitPrice: price.unitPrice,
          compareAtPrice: price.compareAtPrice,
          percentOff: price.percentOff,
        }
      : {}),
  }
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        await db
          .collection<ShopProductDoc>(SHOP_PRODUCTS_COLLECTION)
          .createIndex({ slug: 1 }, { unique: true })
        await db
          .collection<ShopProductDoc>(SHOP_PRODUCTS_COLLECTION)
          .createIndex({ active: 1, position: 1 })
      })
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

async function seedIfEmpty(): Promise<void> {
  const db = await getDb()
  const collection = db.collection<ShopProductDoc>(SHOP_PRODUCTS_COLLECTION)
  if ((await collection.estimatedDocumentCount()) > 0) return
  try {
    await collection.insertMany(seedDocs(), { ordered: false })
  } catch (error) {
    // A concurrent first request may have won the race; the unique slug index
    // means that is not a real failure as long as rows now exist.
    if ((await collection.estimatedDocumentCount()) === 0) throw error
  }
}

/**
 * Adds seed products that were introduced after the database was first seeded.
 * Only runs when the collection already holds a known seed row, so a legacy
 * rename-only row is left to its own migration, and never touches edited rows.
 */
async function addMissingSeedProducts(
  collection: Collection<ShopProductDoc>,
): Promise<void> {
  const seed = seedDocs()
  const existing = await collection
    .find({}, { projection: { slug: 1 } })
    .toArray()
  const existingSlugs = new Set(existing.map((doc) => doc.slug))
  if (!seed.some((doc) => existingSlugs.has(doc.slug))) return
  const missing = seed.filter((doc) => !existingSlugs.has(doc.slug))
  for (const doc of missing) {
    try {
      // Same write path as the admin create action, so a synced seed product
      // has the normal schema, position, timestamps and active state.
      await createProduct({
        slug: doc.slug,
        name: doc.name,
        colour: doc.colour,
        theme: doc.theme,
        badge: doc.badge ?? null,
        gallery: [...doc.gallery],
        description: doc.description ?? { he: '', en: '' },
      })
    } catch (error) {
      // A concurrent read may already have inserted this slug; only rethrow
      // when the row is still missing.
      if (!(await collection.findOne({ slug: doc.slug }))) throw error
    }
  }
}

/** The first seed promoted this design; later seeds moved the hero flag. */
const LEGACY_FEATURED_SLUG = 'stonks-only-go-up'

/**
 * Seeding only runs on an empty collection, so an existing database keeps the
 * old seed's featured flag after the catalogue changes its hero. Move that flag
 * once, but only while the old row is untouched (an admin edit changes
 * `updatedAt`), so a deliberate later choice is never reverted.
 */
async function migrateLegacyHero(
  collection: Collection<ShopProductDoc>,
  docs: ShopProductDoc[],
): Promise<void> {
  const hero = docs.find((doc) => doc.slug === SHOP_HERO_SLUG && doc.active)
  const legacy = docs.find((doc) => doc.slug === LEGACY_FEATURED_SLUG && doc.featured)
  if (!hero || !legacy || hero.featured) return
  const untouched = legacy.updatedAt?.getTime() === legacy.createdAt?.getTime()
  if (!untouched) return
  await collection.updateOne({ slug: hero.slug }, { $set: { featured: true } })
  await collection.updateOne({ slug: legacy.slug }, { $set: { featured: false } })
  // The caller already has these documents; keep its view in sync.
  hero.featured = true
  legacy.featured = false
}

/**
 * The "Are You Gonna Short That" design was renamed from
 * `are-you-gonna-short-that` to `short-that` together with its photo files.
 * Existing databases still hold the old slug and gallery URLs, which makes
 * the product page 404 and its images fail to load. Move the row to the new
 * slug (or retire the old row when the new one already exists) and rewrite
 * any gallery URL still pointing at the old filenames.
 */
const LEGACY_SHORT_THAT_SLUG = 'are-you-gonna-short-that'
const SHORT_THAT_SLUG = 'short-that'

function currentShortThatGallery(src: string): string {
  return src.replace(
    `/merch/shirt-collection/${LEGACY_SHORT_THAT_SLUG}-`,
    `/merch/shirt-collection/${SHORT_THAT_SLUG}-`,
  )
}

async function migrateLegacyShortThat(
  collection: Collection<ShopProductDoc>,
  docs: ShopProductDoc[],
): Promise<void> {
  for (const doc of docs) {
    if (!Array.isArray(doc.gallery)) continue
    const gallery = doc.gallery.map(currentShortThatGallery)
    if (gallery.every((src, index) => src === doc.gallery[index])) continue
    await collection.updateOne({ slug: doc.slug }, { $set: { gallery } })
    doc.gallery = gallery
  }

  const legacy = docs.find((doc) => doc.slug === LEGACY_SHORT_THAT_SLUG)
  if (!legacy) return
  const existing = docs.find((doc) => doc.slug === SHORT_THAT_SLUG)
  if (existing) {
    await collection.updateOne(
      { slug: LEGACY_SHORT_THAT_SLUG },
      { $set: { active: false, updatedAt: new Date() } },
    )
    legacy.active = false
    return
  }
  const seed = seedDocs().find((doc) => doc.slug === SHORT_THAT_SLUG)
  const update: Partial<ShopProductDoc> = {
    slug: SHORT_THAT_SLUG,
    gallery: seed?.gallery ?? legacy.gallery.map(currentShortThatGallery),
  }
  await collection.updateOne({ slug: LEGACY_SHORT_THAT_SLUG }, { $set: update })
  legacy.slug = SHORT_THAT_SLUG
  legacy.gallery = update.gallery ?? legacy.gallery
}

/**
 * Seeding only runs on an empty collection, so an existing database keeps the
 * old seed copy. Refresh descriptions on rows that have never been edited
 * (createdAt still equals updatedAt), matching the current seed strings.
 * Rows changed by an admin keep their copy.
 */
async function migrateSeedDescriptions(
  collection: Collection<ShopProductDoc>,
  docs: ShopProductDoc[],
): Promise<void> {
  const pending = docs.filter((doc) => {
    if (doc.updatedAt?.getTime() !== doc.createdAt?.getTime()) return false
    const seed = seedDescription(doc.slug)
    return doc.description?.he !== seed.he || doc.description?.en !== seed.en
  })
  if (pending.length === 0) return
  await collection.bulkWrite(
    pending.map((doc) => {
      const description = seedDescription(doc.slug)
      return {
        updateOne: {
          filter: {
            slug: doc.slug,
            updatedAt: doc.updatedAt,
            'description.he': doc.description?.he ?? null,
            'description.en': doc.description?.en ?? null,
          },
          update: { $set: { description } },
        },
      }
    }),
  )
  // The caller already has these documents; keep its view in sync.
  for (const doc of pending) doc.description = seedDescription(doc.slug)
}

async function loadStorefrontDesigns(): Promise<readonly ShopDesign[]> {
  try {
    await ensureIndexes()
    await seedIfEmpty()
    const collection = (await getDb()).collection<ShopProductDoc>(SHOP_PRODUCTS_COLLECTION)
    await addMissingSeedProducts(collection).catch(() => undefined)
    // `deletedAt: null` matches both a stored null and a row from before the
    // trash existed, so old rows stay visible and trashed ones stay hidden.
    const docs = await collection
      .find({ active: true, deletedAt: null })
      .sort({ position: 1, name: 1 })
      .toArray()
    // A failed write must not hide the catalogue; the picker has its own
    // fallback and the migration will retry on the next read.
    await migrateLegacyHero(collection, docs).catch(() => undefined)
    await migrateLegacyShortThat(collection, docs).catch(() => undefined)
    await migrateSeedDescriptions(collection, docs).catch(() => undefined)
    // An empty list is a real answer: an admin can archive every design. It
    // must not fall back to the static seed or archived products reappear.
    const fallbackUnitPrice = getShopPricing()?.unitPrice ?? null
    const now = new Date()
    const designs = docs
      .map((doc) => toDesign(doc, fallbackUnitPrice, now))
      .filter((design): design is ShopDesign => design !== null)
    // Ratings are read at request time; a review-store failure must not hide
    // the catalogue, so cards simply render without stars in that case.
    const ratings = await getShopReviewSummaries(designs.map((design) => design.slug)).catch(
      () => null,
    )
    const rated = ratings
      ? designs.map((design) => {
          const rating = ratings.get(design.slug)
          return rating && rating.count > 0 ? { ...design, rating } : design
        })
      : designs
    // Badges are earned, not set by an admin: sales, ratings and creation date
    // decide. An order-store failure just leaves the catalogue unbadged.
    const soldUnits: Record<string, number> = await getShopSoldUnitsByProduct().catch(() => ({}))
    const recentSold: Record<string, number> = await getShopSoldUnitsByProduct(
      new Date(now.getTime() - RECENT_SALES_DAYS * 24 * 60 * 60 * 1000),
    ).catch(() => ({}))
    const badges = pickShopBadges(rated, soldUnits, now)
    return rated.map((design) => {
      const badge: ShopBadge | undefined = badges[design.slug]
      const salesCount = soldUnits[design.slug] ?? 0
      const recentSalesCount = recentSold[design.slug] ?? 0
      return {
        ...design,
        ...(badge ? { badge } : {}),
        ...(salesCount > 0 ? { salesCount } : {}),
        ...(recentSalesCount > 0 ? { recentSalesCount } : {}),
      }
    })
  } catch {
    return SHOP_SEED_DESIGNS
  }
}

/** Active designs for the public storefront, seeded and ordered. */
export const getStorefrontDesigns = cache(loadStorefrontDesigns)

export async function getStorefrontDesign(slug: string): Promise<ShopDesign | null> {
  const designs = await getStorefrontDesigns()
  return designs.find((design) => design.slug === slug) ?? null
}

/** Every product, including archived and trashed ones, for the admin panel. */
export async function getAdminProductDocs(): Promise<ShopProductDoc[]> {
  await ensureIndexes()
  await seedIfEmpty()
  const collection = (await getDb()).collection<ShopProductDoc>(SHOP_PRODUCTS_COLLECTION)
  await addMissingSeedProducts(collection).catch(() => undefined)
  // Trash older than the retention window is removed on the first admin read,
  // so the purge needs no scheduler. Photo bytes are left to the image route;
  // removing a row only unpublishes the design.
  await purgeDeletedProducts().catch(() => 0)
  return collection
    .find({})
    .sort({ active: -1, deletedAt: 1, position: 1, name: 1 })
    .toArray()
}

/**
 * Permanently removes designs that have been in the trash longer than the
 * retention window. Returns how many rows went away.
 */
export async function purgeDeletedProducts(now: Date = new Date()): Promise<number> {
  await ensureIndexes()
  const cutoff = new Date(now.getTime() - PRODUCT_TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000)
  const result = await (await getDb())
    .collection<ShopProductDoc>(SHOP_PRODUCTS_COLLECTION)
    .deleteMany({ deletedAt: { $ne: null, $lte: cutoff } })
  return result.deletedCount
}

export async function getProductDoc(slug: string): Promise<ShopProductDoc | null> {
  await ensureIndexes()
  return (await getDb())
    .collection<ShopProductDoc>(SHOP_PRODUCTS_COLLECTION)
    .findOne({ slug })
}

export interface ShopProductInput {
  slug: string
  name: string
  colour: ShopColour
  colourHex?: string | null
  theme: ShopTheme
  badge: ShopBadge | null
  /**
   * Legacy editorial flag, kept for stored rows and the fallback hero. The
   * admin form no longer sets it: the storefront picks the most bought design
   * instead. Omitting it on update leaves the stored value untouched.
   */
  featured?: boolean
  gallery: string[]
  description: { he: string; en: string }
  priceAgorot?: number | null
  salePriceAgorot?: number | null
  saleEndsAt?: Date | null
}

export async function createProduct(input: ShopProductInput): Promise<void> {
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<ShopProductDoc>(SHOP_PRODUCTS_COLLECTION)
  const last = await collection.find({}).sort({ position: -1 }).limit(1).next()
  const now = new Date()
  const { badge, featured, ...rest } = input
  await collection.insertOne({
    ...rest,
    featured: featured === true,
    ...(badge ? { badge } : {}),
    active: true,
    position: (last?.position ?? -1) + 1,
    createdAt: now,
    updatedAt: now,
  })
}

export async function updateProduct(
  slug: string,
  input: Omit<ShopProductInput, 'slug'>,
): Promise<boolean> {
  await ensureIndexes()
  const { badge, featured, ...rest } = input
  const set = {
    ...rest,
    ...(featured === undefined ? {} : { featured }),
    updatedAt: new Date(),
    ...(badge ? { badge } : {}),
  }
  const result = await (await getDb())
    .collection<ShopProductDoc>(SHOP_PRODUCTS_COLLECTION)
    .updateOne(
      { slug },
      badge ? { $set: set } : { $set: set, $unset: { badge: '' } },
    )
  return result.matchedCount === 1
}

export async function clearFeaturedExcept(slug: string): Promise<void> {
  await ensureIndexes()
  await (await getDb())
    .collection<ShopProductDoc>(SHOP_PRODUCTS_COLLECTION)
    .updateMany({ slug: { $ne: slug }, featured: true }, { $set: { featured: false } })
}

export async function setProductActive(slug: string, active: boolean): Promise<boolean> {
  await ensureIndexes()
  const result = await (await getDb())
    .collection<ShopProductDoc>(SHOP_PRODUCTS_COLLECTION)
    .updateOne({ slug }, { $set: { active, updatedAt: new Date() } })
  return result.matchedCount === 1
}

/**
 * Moves a design to the trash, or brings it back. Trashing only stamps a date:
 * the row keeps its photos, copy and archive state, so a restore within the
 * retention window is exact. The storefront filters trashed rows out.
 */
export async function setProductDeleted(slug: string, deleted: boolean): Promise<boolean> {
  await ensureIndexes()
  const result = await (await getDb())
    .collection<ShopProductDoc>(SHOP_PRODUCTS_COLLECTION)
    .updateOne(
      { slug },
      { $set: { deletedAt: deleted ? new Date() : null, updatedAt: new Date() } },
    )
  return result.matchedCount === 1
}
