/**
 * Deletes shop images no product gallery and no review references.
 *
 * Uploaded photos live in the `shop_product_images` collection. A product edit
 * removes a gallery photo's bytes itself, but review photos and failed admin
 * uploads can leave bytes behind. This sweep compares every stored image id
 * against the URLs the shop still references and deletes only the leftovers.
 *
 * The planner is pure so it can be unit-tested without a database; the runner
 * only touches unreferenced rows, so a rerun is a no-op.
 *
 * Usage:
 *   npm run shop:images:sweep
 *   npm run shop:images:sweep -- --dry-run   # report only, delete nothing
 */
import { MongoClient, ObjectId } from 'mongodb'
import { pathToFileURL } from 'node:url'

const IMAGE_URL = /^\/api\/shop\/images\/([a-f0-9]{24})$/

export function shopImageIdFromUrl(url) {
  return typeof url === 'string' ? (IMAGE_URL.exec(url)?.[1] ?? null) : null
}

/**
 * Every image id that appears in a product gallery or a review's photos.
 * Anything else in `shop_product_images` is an upload nothing points at.
 */
export function planOrphanShopImages(imageIds, referencedUrls) {
  const referenced = new Set()
  for (const url of referencedUrls) {
    const id = shopImageIdFromUrl(url)
    if (id) referenced.add(id)
  }
  const seen = new Set()
  const orphans = []
  for (const id of imageIds) {
    if (typeof id !== 'string' || !/^[a-f0-9]{24}$/.test(id) || seen.has(id)) continue
    seen.add(id)
    if (!referenced.has(id)) orphans.push(id)
  }
  return orphans
}

/** The chosen connection string: local override in dev, deployed otherwise. */
function databaseUri() {
  const deployed = process.env.MONGODB_URI?.trim()
  const local = process.env.MONGODB_URI_LOCAL?.trim()
  return process.env.NODE_ENV === 'production'
    ? deployed || local
    : local || deployed
}

async function collectReferencedUrls(db) {
  const urls = []
  const products = await db
    .collection('shop_products')
    .find({}, { projection: { gallery: 1 } })
    .toArray()
  for (const product of products) {
    for (const url of product.gallery ?? []) urls.push(url)
  }
  const reviews = await db
    .collection('shop_reviews')
    .find({ photos: { $exists: true } }, { projection: { photos: 1 } })
    .toArray()
  for (const review of reviews) {
    for (const url of review.photos ?? []) urls.push(url)
  }
  return urls
}

async function main() {
  const dryRun = process.argv.includes('--dry-run')
  try {
    process.loadEnvFile('.env')
  } catch {
    // No .env file: fine if the vars come from the environment instead.
  }
  const uri = databaseUri()
  if (!uri) {
    console.error(
      '[shop:sweep] MONGODB_URI is not set. Add MONGODB_URI (or MONGODB_URI_LOCAL for local dev) to .env (server-only; see docs/SECURITY.md).',
    )
    process.exit(1)
  }

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 })
  try {
    await client.connect()
    const db = client.db()
    const imageIds = (
      await db
        .collection('shop_product_images')
        .find({}, { projection: { _id: 1 } })
        .toArray()
    ).map((doc) => doc._id.toHexString())
    const orphans = planOrphanShopImages(imageIds, await collectReferencedUrls(db))

    console.log(
      `[shop:sweep] ${imageIds.length} stored images, ${orphans.length} orphaned${
        dryRun ? ' (dry run)' : ''
      }`,
    )
    if (dryRun || orphans.length === 0) return

    for (let index = 0; index < orphans.length; index += 500) {
      const batch = orphans.slice(index, index + 500).map((id) => new ObjectId(id))
      const result = await db
        .collection('shop_product_images')
        .deleteMany({ _id: { $in: batch } })
      console.log(`[shop:sweep] deleted ${result.deletedCount ?? 0} images`)
    }
  } finally {
    await client.close().catch(() => undefined)
  }
}

const isMain =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  await main().catch((error) => {
    console.error(
      `[shop:sweep] failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    )
    process.exit(1)
  })
}
