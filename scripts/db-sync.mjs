/**
 * Mirrors the real database into the local dev one.
 *
 * Why: `npm run dev` falls back to the local MongoDB when the deployed cluster
 * cannot be reached. The local database is a dev copy, so without this its data
 * drifts from production. This script copies every collection, including auth
 * rows (user, account, session, verification) and personal collections (orders,
 * addresses, wishlists, price alerts, comments, saved mixes), so the two hold
 * the same data. That means real password hashes, live OAuth tokens and
 * personal data land in `.mongo/data` on this machine. Do not share or commit
 * that directory.
 *
 * Direction is real -> local only. The target must be a loopback MongoDB and
 * the source must be a different database, so a dev script can never rewrite
 * production by accident.
 *
 * The mirror is exact: rows are matched by `_id`, changed rows are replaced,
 * new rows are inserted, and local-only rows are removed. Existing indexes on
 * the local collections are kept.
 *
 * The local mongod must be running (`npm run dev:db`, or `npm run dev` with no
 * real database reachable).
 *
 * Usage:
 *   npm run db:sync                                   # MONGODB_URI -> MONGODB_URI_LOCAL
 *   npm run db:sync -- --dry-run                      # report, write nothing
 *   npm run db:sync -- --collections=shop_products,user  # only the named collections
 */
import { MongoClient } from 'mongodb'
import { isDeepStrictEqual } from 'node:util'
import { pathToFileURL } from 'node:url'

const LOOPBACK_HOSTS = ['127.0.0.1', 'localhost', '::1']

/**
 * Pure: the collections to copy. Empty means every collection in the source.
 * System collections (`system.*`) are never copied.
 *
 * @param {string | undefined} raw comma-separated names, or undefined for all
 * @returns {string[] | null}
 */
export function parseCollectionSelection(raw) {
  if (raw === undefined || raw.trim() === '') return null
  const selected = []
  for (const name of raw.split(',').map((part) => part.trim()).filter(Boolean)) {
    if (name.startsWith('system.')) {
      throw new Error(`[DB] "${name}" is a system collection and cannot be synced.`)
    }
    if (!selected.includes(name)) selected.push(name)
  }
  return selected.length === 0 ? null : selected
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

/**
 * The user collection names in a database, excluding Mongo's own system
 * collections.
 *
 * @param {import('mongodb').Db} db
 * @returns {Promise<string[]>}
 */
export async function listSyncCollections(db) {
  const infos = await db.listCollections({}, { nameOnly: true }).toArray()
  return infos
    .map((info) => info.name)
    .filter((name) => !name.startsWith('system.'))
    .sort()
}

/**
 * Exact mirror of one collection. Local-only rows are removed first so a
 * unique index cannot block upserting a source row that reuses a business key
 * under a different `_id`, then every source row is upserted by `_id`.
 *
 * @param {import('mongodb').Db} sourceDb
 * @param {import('mongodb').Db} targetDb
 * @param {string} name
 * @param {{ dryRun?: boolean }} [options]
 * @returns {Promise<{ read: number, inserted: number, changed: number, unchanged: number, deleted: number }>}
 */
export async function syncCollection(sourceDb, targetDb, name, { dryRun = false } = {}) {
  const source = sourceDb.collection(name)
  const target = targetDb.collection(name)
  const stats = { read: 0, inserted: 0, changed: 0, unchanged: 0, deleted: 0 }

  const sourceIds = new Set()
  for await (const doc of source.find({}, { projection: { _id: 1 } })) {
    sourceIds.add(String(doc._id))
  }

  for await (const doc of target.find({}, { projection: { _id: 1 } })) {
    if (sourceIds.has(String(doc._id))) continue
    if (!dryRun) await target.deleteOne({ _id: doc._id })
    stats.deleted += 1
  }

  for await (const doc of source.find({})) {
    stats.read += 1
    const existing = await target.findOne({ _id: doc._id })
    if (!existing) {
      if (!dryRun) await target.replaceOne({ _id: doc._id }, doc, { upsert: true })
      stats.inserted += 1
      continue
    }
    if (isDeepStrictEqual(doc, existing)) {
      stats.unchanged += 1
      continue
    }
    if (!dryRun) await target.replaceOne({ _id: doc._id }, doc)
    stats.changed += 1
  }

  return stats
}

/**
 * Mirrors every selected collection and reports one line each.
 *
 * @param {import('mongodb').Db} sourceDb
 * @param {import('mongodb').Db} targetDb
 * @param {{ collections?: string[] | null, dryRun?: boolean, log?: (line: string) => void }} [options]
 */
export async function syncDatabase(
  sourceDb,
  targetDb,
  { collections = null, dryRun = false, log = console.log } = {},
) {
  const available = await listSyncCollections(sourceDb)
  const names = collections ?? available
  for (const name of names) {
    if (!available.includes(name)) {
      throw new Error(
        `[DB] "${name}" is not in the source database. Available: ${available.join(', ')}`,
      )
    }
  }

  const results = []
  for (const name of names) {
    const stats = await syncCollection(sourceDb, targetDb, name, { dryRun })
    const suffix = dryRun ? ' (dry run, nothing written)' : ''
    log(
      `[DB] ${name}: ${stats.read} in source, ${stats.inserted} new, ${stats.changed} changed, ${stats.unchanged} unchanged, ${stats.deleted} local-only removed${suffix}`,
    )
    results.push({ collection: name, ...stats })
  }
  return results
}

/**
 * @param {string[]} argv
 */
function parseArgs(argv) {
  /** @type {{ dryRun: boolean, collections: string | undefined }} */
  const options = { dryRun: false, collections: undefined }
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    if (arg === '--dry-run') options.dryRun = true
    else if (arg === '--collections') options.collections = argv[++index]
    else if (arg.startsWith('--collections=')) options.collections = arg.slice('--collections='.length)
    else throw new Error(`[DB] unknown argument "${arg}"`)
  }
  return options
}

async function main() {
  const { dryRun, collections: collectionsArg } = parseArgs(process.argv.slice(2))
  const collections = parseCollectionSelection(collectionsArg)

  const sourceUri = process.env.MONGODB_URI?.trim()
  const targetUri = process.env.MONGODB_URI_LOCAL?.trim()
  if (!sourceUri) {
    throw new Error(
      '[DB] MONGODB_URI is not set. It is the real database to copy from (add it to .env).',
    )
  }
  if (!targetUri) {
    throw new Error(
      '[DB] MONGODB_URI_LOCAL is not set. It is the local database to copy into (e.g. mongodb://127.0.0.1:27017/dev).',
    )
  }
  if (!isLoopbackMongoUri(targetUri)) {
    throw new Error(
      `[DB] refusing to write to ${uriLabel(targetUri)}: the target must be a local MongoDB. This script never pushes local data to a deployed database.`,
    )
  }
  if (uriLabel(sourceUri) === uriLabel(targetUri)) {
    throw new Error(
      `[DB] source and target are the same database (${uriLabel(sourceUri)}); nothing to copy.`,
    )
  }

  console.log(`[DB] source: ${uriLabel(sourceUri)}`)
  console.log(`[DB] target: ${uriLabel(targetUri)} (local)`)
  console.log(
    '[DB] mirrors every collection, including auth rows and personal data; the local copy holds real password hashes, OAuth tokens and personal data',
  )
  if (dryRun) console.log('[DB] dry run: nothing will be written')

  const source = new MongoClient(sourceUri, { serverSelectionTimeoutMS: 5000 })
  const target = new MongoClient(targetUri, { serverSelectionTimeoutMS: 5000 })
  try {
    try {
      await source.connect()
    } catch {
      throw new Error(
        `[DB] cannot reach the real database at ${uriLabel(sourceUri)}. This network may not allow outbound 27017 to it; try a phone hotspot or another network.`,
      )
    }
    await target.connect()
    await syncDatabase(source.db(), target.db(), { collections, dryRun })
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
