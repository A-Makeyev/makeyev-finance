/**
 * Copies the shop catalogue from the real database into the local dev one.
 *
 * Why: `npm run dev` falls back to the local MongoDB when the deployed cluster
 * cannot be reached. The local database is a dev copy, so without this its
 * catalogue drifts from production: products, stock, discount codes and
 * uploaded photos edited in the admin panel live only in the real database.
 *
 * Scope is deliberately an allowlist of catalogue collections. Auth rows (user,
 * account, session, verification) and personal collections (orders, addresses,
 * wishlists, price alerts, comments, saved mixes) are never copied: account
 * rows carry password hashes and live OAuth tokens, and the rest is people's
 * data. There is no flag to widen the list.
 *
 * Direction is real -> local only. The target must be a loopback MongoDB and
 * the source must be a different database, so a dev script can never rewrite
 * production by accident.
 *
 * This machine cannot reach Atlas (outbound 27017 is dropped), so run this from
 * a network that can, e.g. a phone hotspot. The local mongod must be running
 * (`npm run dev:db`, or `npm run dev` in another terminal).
 *
 * Usage:
 *   npm run db:sync                                   # MONGODB_URI -> MONGODB_URI_LOCAL
 *   npm run db:sync -- --dry-run                      # report, write nothing
 *   npm run db:sync -- --collections=shop_products    # only the named ones
 *   npm run db:sync -- --prune                        # also remove local rows the real DB dropped
 */
import { MongoClient } from 'mongodb'
import { isDeepStrictEqual } from 'node:util'
import { pathToFileURL } from 'node:url'

/**
 * The only collections this script may touch, with the business key used to
 * match rows across the two databases.
 *
 * `_id` is not a stable match for seeded catalogue rows: the local database
 * seeded its own products with fresh ObjectIds, so matching by `_id` would
 * insert a second row for every slug and hit the unique slug index. `slug` and
 * `code` are the unique keys the app itself enforces, so a product edited in
 * production replaces the local row with the same slug and keeps the local
 * `_id` (local orders, reviews and wishlists point at it).
 */
export const SYNC_COLLECTIONS = [
  { name: 'shop_products', key: 'slug' },
  { name: 'shop_inventory', key: '_id' },
  { name: 'shop_product_images', key: '_id' },
  { name: 'shop_discount_codes', key: 'code' },
]

const LOOPBACK_HOSTS = ['127.0.0.1', 'localhost', '::1']

/**
 * Pure: the collections to copy. A subset of the allowlist only; any name
 * outside it is refused with the list of what is allowed.
 *
 * @param {string | undefined} raw comma-separated names, or undefined for all
 * @returns {typeof SYNC_COLLECTIONS}
 */
export function parseCollectionSelection(raw) {
  if (raw === undefined || raw.trim() === '') return SYNC_COLLECTIONS
  const selected = []
  for (const name of raw.split(',').map((part) => part.trim()).filter(Boolean)) {
    const entry = SYNC_COLLECTIONS.find((candidate) => candidate.name === name)
    if (!entry) {
      throw new Error(
        `[db:sync] "${name}" is not a catalogue collection this script syncs. Allowed: ${SYNC_COLLECTIONS.map(
          (candidate) => candidate.name,
        ).join(', ')}. Auth and personal collections are never copied.`,
      )
    }
    if (!selected.includes(entry)) selected.push(entry)
  }
  return selected
}

/**
 * Pure: whether a connection string points at this machine. Only a loopback
 * target is ever written to.
 *
 * @param {string} uri
 * @returns {boolean}
 */
export function isLoopbackMongoUri(uri) {
  try {
    const url = new URL(uri)
    if (url.protocol !== 'mongodb:') return false
    const host = url.hostname.replace(/^\[|\]$/g, '')
    return LOOPBACK_HOSTS.includes(host)
  } catch {
    return false
  }
}

/**
 * Host and database only: a Mongo URI can carry a username and password, and
 * those must never be printed.
 *
 * @param {string} uri
 * @returns {string}
 */
export function uriLabel(uri) {
  try {
    const url = new URL(uri)
    return `${url.host}${url.pathname}`
  } catch {
    return 'the configured Mongo URI'
  }
}

/** @param {Record<string, unknown>} doc */
function withoutId(doc) {
  const copy = { ...doc }
  delete copy._id
  return copy
}

/**
 * Copies one allowlisted collection. Every write is keyed, never blind: a
 * rerun without source changes replaces nothing and reports every row as
 * unchanged.
 *
 * @param {import('mongodb').Db} sourceDb
 * @param {import('mongodb').Db} targetDb
 * @param {{ name: string, key: string }} entry
 * @param {{ dryRun?: boolean, prune?: boolean }} [options]
 * @returns {Promise<{ read: number, inserted: number, changed: number, unchanged: number, deleted: number }>}
 */
export async function syncCollection(sourceDb, targetDb, entry, { dryRun = false, prune = false } = {}) {
  const { name, key } = entry
  const source = sourceDb.collection(name)
  const target = targetDb.collection(name)
  const stats = { read: 0, inserted: 0, changed: 0, unchanged: 0, deleted: 0 }
  const sourceKeys = new Set()

  for await (const doc of source.find({})) {
    stats.read += 1
    sourceKeys.add(String(doc[key]))

    const byKey = await target.findOne({ [key]: doc[key] })
    if (byKey) {
      if (isDeepStrictEqual(withoutId(doc), withoutId(byKey))) {
        stats.unchanged += 1
        continue
      }
      if (!dryRun) await target.replaceOne({ _id: byKey._id }, withoutId(doc))
      stats.changed += 1
      continue
    }

    // Same _id under a new business key (a slug renamed in production):
    // replace in place instead of hitting the _id index on insert.
    const byId = await target.findOne({ _id: doc._id })
    if (byId) {
      if (!dryRun) await target.replaceOne({ _id: doc._id }, doc)
      stats.changed += 1
      continue
    }

    if (!dryRun) await target.insertOne(doc)
    stats.inserted += 1
  }

  if (prune) {
    for await (const doc of target.find({}, { projection: { _id: 1, [key]: 1 } })) {
      if (sourceKeys.has(String(doc[key]))) continue
      if (!dryRun) await target.deleteOne({ _id: doc._id })
      stats.deleted += 1
    }
  }

  return stats
}

/**
 * Copies every selected collection and reports one line each.
 *
 * @param {import('mongodb').Db} sourceDb
 * @param {import('mongodb').Db} targetDb
 * @param {{ collections?: typeof SYNC_COLLECTIONS, dryRun?: boolean, prune?: boolean, log?: (line: string) => void }} [options]
 */
export async function syncCatalog(
  sourceDb,
  targetDb,
  { collections = SYNC_COLLECTIONS, dryRun = false, prune = false, log = console.log } = {},
) {
  const results = []
  for (const entry of collections) {
    const stats = await syncCollection(sourceDb, targetDb, entry, { dryRun, prune })
    const suffix = dryRun ? ' (dry run, nothing written)' : ''
    log(
      `[db:sync] ${entry.name}: ${stats.read} in source, ${stats.inserted} new, ${stats.changed} changed, ${stats.unchanged} unchanged${
        prune ? `, ${stats.deleted} local-only removed` : ''
      }${suffix}`,
    )
    results.push({ collection: entry.name, ...stats })
  }
  return results
}

/**
 * @param {string[]} argv
 */
function parseArgs(argv) {
  /** @type {{ dryRun: boolean, prune: boolean, collections: string | undefined }} */
  const options = { dryRun: false, prune: false, collections: undefined }
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    if (arg === '--dry-run') options.dryRun = true
    else if (arg === '--prune') options.prune = true
    else if (arg === '--collections') options.collections = argv[++index]
    else if (arg.startsWith('--collections=')) options.collections = arg.slice('--collections='.length)
    else throw new Error(`[db:sync] unknown argument "${arg}"`)
  }
  return options
}

async function main() {
  const { dryRun, prune, collections: collectionsArg } = parseArgs(process.argv.slice(2))
  const collections = parseCollectionSelection(collectionsArg)

  const sourceUri = process.env.MONGODB_URI?.trim()
  const targetUri = process.env.MONGODB_URI_LOCAL?.trim()
  if (!sourceUri) {
    throw new Error(
      '[db:sync] MONGODB_URI is not set. It is the real database to copy from (add it to .env).',
    )
  }
  if (!targetUri) {
    throw new Error(
      '[db:sync] MONGODB_URI_LOCAL is not set. It is the local database to copy into (e.g. mongodb://127.0.0.1:27017/dev).',
    )
  }
  if (!isLoopbackMongoUri(targetUri)) {
    throw new Error(
      `[db:sync] refusing to write to ${uriLabel(targetUri)}: the target must be a local MongoDB. This script never pushes local data to a deployed database.`,
    )
  }
  if (uriLabel(sourceUri) === uriLabel(targetUri)) {
    throw new Error(
      `[db:sync] source and target are the same database (${uriLabel(sourceUri)}); nothing to copy.`,
    )
  }

  console.log(`[db:sync] source: ${uriLabel(sourceUri)}`)
  console.log(`[db:sync] target: ${uriLabel(targetUri)} (local)`)
  if (dryRun) console.log('[db:sync] dry run: nothing will be written')

  const source = new MongoClient(sourceUri, { serverSelectionTimeoutMS: 5000 })
  const target = new MongoClient(targetUri, { serverSelectionTimeoutMS: 5000 })
  try {
    try {
      await source.connect()
    } catch {
      throw new Error(
        `[db:sync] cannot reach the real database at ${uriLabel(sourceUri)}. This network may not allow outbound 27017 to it; try a phone hotspot or another network.`,
      )
    }
    await target.connect()
    await syncCatalog(source.db(), target.db(), { collections, dryRun, prune })
  } finally {
    await Promise.all([source.close().catch(() => {}), target.close().catch(() => {})])
  }
}

const isMain =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  await main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  })
}
