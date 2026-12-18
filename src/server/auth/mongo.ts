import { MongoClient, type Db } from 'mongodb'
import { getMongoUris } from './config'

/**
 * The single cached MongoClient for the auth (and, later, CRM) data.
 *
 * Cached on globalThis rather than in a module variable so Next's dev
 * hot-reload does not open a new connection pool on every edit - the standard
 * MongoClient-in-Next pattern.
 *
 * The target is chosen once per process (see `connectFirstAvailable`). It is
 * deliberately not re-chosen per request: failing over mid-session would split
 * one dev login between two databases, with the user row in one and its
 * session in the other.
 */
const globalForMongo = globalThis as unknown as {
  __authMongoClientPromise?: Promise<MongoClient>
}

/**
 * The URI as it may appear in a log: host and database only. A Mongo URI can
 * carry a username and password, and those must never reach the console.
 *
 * `databaseName` is the name the driver resolved after connecting. It is passed
 * in because a URI may omit the path (Atlas offers such strings), in which case
 * the driver falls back to its default database and the URI alone does not say
 * which one was actually opened.
 */
export function mongoTargetLabel(uri: string, databaseName?: string): string {
  try {
    const url = new URL(uri)
    const database = databaseName ?? url.pathname.replace(/^\//, '')
    return database ? `${url.host}/${database}` : url.host
  } catch {
    return 'the configured Mongo URI'
  }
}

/**
 * Connects one target. A failed attempt is closed before the error is rethrown,
 * so an unreachable primary does not leave a monitor behind while the fallback
 * is tried.
 *
 * Fails in seconds, not in Mongo's 30s default: a dead or unreachable database
 * otherwise holds every auth request (and the page's session lookup) open for
 * half a minute before the visitor sees the signed-out state. Five seconds is
 * long enough for a healthy server selection, including a cold Atlas pool.
 */
async function connectOnce(uri: string): Promise<MongoClient> {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 })
  try {
    await client.connect()
    return client
  } catch (error) {
    await client.close().catch(() => {})
    throw error
  }
}

/**
 * Tries each target in order and returns the first client that connects. Only
 * development ever passes more than one (see `parseMongoUris`); the last error
 * is rethrown so an unreachable database still surfaces as the Mongo error it
 * is. `connect` is injectable for tests.
 *
 * A fallback or a total failure is logged once, with an icon, because the dev
 * terminal is where "which database am I actually on" has to be answerable at
 * a glance: the deployed and local databases hold different users. A normal
 * first-target connection is not logged here: the dev runner already prints
 * that line before Next starts, so logging it again only duplicates it.
 */
export async function connectFirstAvailable(
  uris: string[],
  connect: (uri: string) => Promise<MongoClient> = connectOnce,
): Promise<MongoClient> {
  let lastError: unknown

  for (const [index, uri] of uris.entries()) {
    try {
      const client = await connect(uri)
      // Read the database name from the connected client, not the URI: the
      // URI can omit the path and then the driver chooses a default database.
      const label = mongoTargetLabel(uri, client.db().databaseName)
      if (index > 0) {
        // Which database a dev session landed in is worth stating out loud:
        // the two hold different users.
        console.warn(`⚠️ [DB] Mongo connected to the fallback ${label}`)
      }
      return client
    } catch (error) {
      lastError = error
      const next = uris[index + 1]
      if (next !== undefined) {
        console.warn(
          `⚠️ [DB] Mongo target ${mongoTargetLabel(uri)} unreachable, trying ${mongoTargetLabel(next)}`,
        )
      }
    }
  }

  console.error(
    `❌ [DB] Mongo: no target answered (${uris.map((uri) => mongoTargetLabel(uri)).join(', ')})`,
  )

  throw lastError instanceof Error
    ? lastError
    : new Error('[DB] no Mongo connection could be established')
}

function createClientPromise(): Promise<MongoClient> {
  const uris = getMongoUris()
  if (uris.length === 0) {
    throw new Error(
      '❌ [DB] MONGODB_URI is not set. Add MONGODB_URI (or MONGODB_URI_LOCAL for local dev) to .env (server-only; see docs/SECURITY.md).',
    )
  }
  return connectFirstAvailable(uris)
}

export function getMongoClient(): Promise<MongoClient> {
  if (!globalForMongo.__authMongoClientPromise) {
    // Do not cache a rejected promise: a failed first connection must be
    // retryable on the next request instead of poisoning the process.
    globalForMongo.__authMongoClientPromise = createClientPromise().catch((error: unknown) => {
      globalForMongo.__authMongoClientPromise = undefined
      throw error
    })
  }
  return globalForMongo.__authMongoClientPromise
}

/** The database named in the URI that was connected to (URIs carry a db name). */
export async function getDb(): Promise<Db> {
  const client = await getMongoClient()
  return client.db()
}
