import type { Db, WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { API_IDEMPOTENCY_TTL_MS } from './contract'
import { API_CREDENTIALS_COLLECTION } from './credentialsRepo'

/**
 * Durable idempotency records for versioned API writes.
 *
 * One row exists per (credential, Idempotency-Key) pair with a 24-hour TTL.
 * The unique index makes the first caller the owner of the key: a concurrent
 * duplicate gets `in_progress`, a retry after completion gets the stored
 * response, and a different request under the same key gets a conflict. Rows
 * are removed when a request fails before completing, so a retry can be
 * attempted again safely.
 */

export const API_IDEMPOTENCY_COLLECTION = 'api_idempotency_keys'

export interface ApiIdempotencyDoc {
  credentialId: string
  key: string
  requestHash: string
  state: 'pending' | 'completed'
  statusCode: number | null
  responseBody: string | null
  createdAt: Date
  completedAt: Date | null
  expiresAt: Date
}

export type IdempotencyClaim =
  | { outcome: 'claimed' }
  | { outcome: 'replay'; statusCode: number; body: string; expiresAt: Date }
  | { outcome: 'conflict' }
  | { outcome: 'in_progress' }

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then((db) =>
        db.collection<ApiIdempotencyDoc>(API_IDEMPOTENCY_COLLECTION).createIndexes([
          { key: { credentialId: 1, key: 1 }, unique: true },
          { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
        ]),
      )
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

export async function claimIdempotencyKey(input: {
  credentialId: string
  key: string
  requestHash: string
  now: Date
}): Promise<IdempotencyClaim> {
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<ApiIdempotencyDoc>(API_IDEMPOTENCY_COLLECTION)
  // The TTL monitor can lag; remove an expired row for this pair first.
  await collection.deleteMany({
    credentialId: input.credentialId,
    key: input.key,
    expiresAt: { $lte: input.now },
  })
  const doc: ApiIdempotencyDoc = {
    credentialId: input.credentialId,
    key: input.key,
    requestHash: input.requestHash,
    state: 'pending',
    statusCode: null,
    responseBody: null,
    createdAt: input.now,
    completedAt: null,
    expiresAt: new Date(input.now.getTime() + API_IDEMPOTENCY_TTL_MS),
  }
  try {
    await collection.insertOne(doc)
    return { outcome: 'claimed' }
  } catch (error) {
    if ((error as { code?: unknown })?.code !== 11000) throw error
  }
  const existing = (await collection.findOne({
    credentialId: input.credentialId,
    key: input.key,
  })) as WithId<ApiIdempotencyDoc> | null
  if (!existing) return { outcome: 'in_progress' }
  if (existing.requestHash !== input.requestHash) return { outcome: 'conflict' }
  if (
    existing.state !== 'completed' ||
    existing.statusCode === null ||
    existing.responseBody === null
  ) {
    return { outcome: 'in_progress' }
  }
  return {
    outcome: 'replay',
    statusCode: existing.statusCode,
    body: existing.responseBody,
    expiresAt: existing.expiresAt,
  }
}

export async function completeIdempotencyKey(input: {
  credentialId: string
  key: string
  requestHash: string
  statusCode: number
  body: string
  now: Date
}): Promise<boolean> {
  await ensureIndexes()
  const db = await getDb()
  const result = await db
    .collection<ApiIdempotencyDoc>(API_IDEMPOTENCY_COLLECTION)
    .updateOne(
      {
        credentialId: input.credentialId,
        key: input.key,
        requestHash: input.requestHash,
        state: 'pending',
      },
      {
        $set: {
          state: 'completed',
          statusCode: input.statusCode,
          responseBody: input.body,
          completedAt: input.now,
        },
      },
    )
  return result.modifiedCount === 1
}

/** Removes a pending claim so a failed request can be retried. */
export async function releaseIdempotencyKey(
  credentialId: string,
  key: string,
): Promise<void> {
  await ensureIndexes()
  const db = await getDb()
  await db.collection<ApiIdempotencyDoc>(API_IDEMPOTENCY_COLLECTION).deleteOne({
    credentialId,
    key,
    state: 'pending',
  })
}

/** Removes cached idempotency responses for credentials owned by a user. */
export async function deleteApiIdempotencyForUser(db: Db, userId: string): Promise<number> {
  const credentials = await db
    .collection(API_CREDENTIALS_COLLECTION)
    .find({ userId }, { projection: { _id: 1 } })
    .toArray()
  const ids = credentials.map((doc) => String(doc._id))
  if (ids.length === 0) return 0
  const result = await db
    .collection(API_IDEMPOTENCY_COLLECTION)
    .deleteMany({ credentialId: { $in: ids } })
  return result.deletedCount ?? 0
}
