import { timingSafeEqual } from 'node:crypto'
import { ObjectId, type Filter, type WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { toRole, type Role } from '../auth/roles'
import {
  MAX_API_CREDENTIALS_PER_OWNER,
  generateApiSecret,
  hashApiSecret,
  isValidApiKeyFormat,
  tokenPrefixOf,
  type ApiScope,
} from './contract'
import type { CreateApiCredentialInput } from './schema'

/**
 * Server-side Mongo access for scoped API credentials.
 *
 * A credential belongs to one user account and carries an allowlisted set of
 * scopes. Only a SHA-256 hash and a short display prefix of the secret are
 * stored; the plaintext secret is returned once on creation or rotation and
 * is never logged or listed. Every authenticated request reloads the owner's
 * current role from the user row, so demotion or revocation takes effect on
 * the next request. Rotation replaces the hash, which invalidates the old
 * secret immediately.
 */

export const API_CREDENTIALS_COLLECTION = 'api_credentials'

export type ApiCredentialStatus = 'active' | 'revoked'

export interface ApiCredentialDoc {
  userId: string
  name: string
  tokenHash: string
  tokenPrefix: string
  scopes: ApiScope[]
  status: ApiCredentialStatus
  createdBy: string
  createdAt: Date
  rotatedAt: Date | null
  revokedAt: Date | null
  revokedBy: string | null
  lastUsedAt: Date | null
}

export interface ApiCredentialView {
  id: string
  ownerId: string
  ownerEmail: string | null
  name: string
  tokenPrefix: string
  scopes: ApiScope[]
  status: ApiCredentialStatus
  createdAt: Date
  rotatedAt: Date | null
  revokedAt: Date | null
  lastUsedAt: Date | null
}

export interface AuthenticatedApiCredential {
  id: string
  ownerId: string
  ownerEmail: string | null
  ownerRole: Role
  scopes: ApiScope[]
  tokenPrefix: string
}

export type CredentialFailure =
  | 'owner_not_found'
  | 'credential_limit'
  | 'not_found'
  | 'invalid_state'

export type CredentialResult<T> = ({ ok: true } & T) | { ok: false; reason: CredentialFailure }

export type AuthenticateResult =
  | { ok: true; credential: AuthenticatedApiCredential }
  | { ok: false; reason: 'invalid' }

interface UserRow {
  _id: ObjectId | string
  email?: unknown
  role?: unknown
}

function idClauses(id: string): Record<string, unknown>[] {
  const forms: unknown[] = [id]
  if (ObjectId.isValid(id)) forms.push(new ObjectId(id))
  return forms.map((_id) => ({ _id }))
}

function userFilterByIds(ids: string[]): Filter<UserRow> {
  return { $or: ids.flatMap(idClauses) } as unknown as Filter<UserRow>
}

function toCredentialView(
  doc: WithId<ApiCredentialDoc>,
  ownerEmail: string | null,
): ApiCredentialView {
  return {
    id: doc._id.toHexString(),
    ownerId: doc.userId,
    ownerEmail,
    name: doc.name,
    tokenPrefix: doc.tokenPrefix,
    scopes: [...doc.scopes],
    status: doc.status,
    createdAt: doc.createdAt,
    rotatedAt: doc.rotatedAt,
    revokedAt: doc.revokedAt,
    lastUsedAt: doc.lastUsedAt,
  }
}

function hashesEqual(left: string, right: string): boolean {
  const a = Buffer.from(left, 'utf8')
  const b = Buffer.from(right, 'utf8')
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

async function ownerEmailMap(ids: string[]): Promise<Map<string, string | null>> {
  const unique = [...new Set(ids.filter(Boolean))]
  const map = new Map<string, string | null>()
  if (unique.length === 0) return map
  const db = await getDb()
  const docs = (await db
    .collection<UserRow>('user')
    .find(userFilterByIds(unique))
    .toArray()) as UserRow[]
  for (const doc of docs) {
    map.set(String(doc._id), typeof doc.email === 'string' ? doc.email : null)
  }
  return map
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then((db) =>
        db.collection<ApiCredentialDoc>(API_CREDENTIALS_COLLECTION).createIndexes([
          { key: { tokenHash: 1 }, unique: true },
          { key: { userId: 1, createdAt: -1 } },
          { key: { status: 1 } },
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

function isCredentialId(id: string): boolean {
  return ObjectId.isValid(id)
}

export async function createApiCredential(
  actorId: string,
  input: CreateApiCredentialInput,
  now: Date = new Date(),
): Promise<CredentialResult<{ credential: ApiCredentialView; secret: string }>> {
  await ensureIndexes()
  const db = await getDb()
  const owner = await db
    .collection<UserRow>('user')
    .findOne({ email: input.ownerEmail } as Filter<UserRow>)
  if (!owner) return { ok: false, reason: 'owner_not_found' }
  const ownerId = String(owner._id)
  const collection = db.collection<ApiCredentialDoc>(API_CREDENTIALS_COLLECTION)
  const activeCount = await collection.countDocuments({ userId: ownerId, status: 'active' })
  if (activeCount >= MAX_API_CREDENTIALS_PER_OWNER) {
    return { ok: false, reason: 'credential_limit' }
  }
  const secret = generateApiSecret()
  const doc: ApiCredentialDoc = {
    userId: ownerId,
    name: input.name,
    tokenHash: hashApiSecret(secret),
    tokenPrefix: tokenPrefixOf(secret),
    scopes: [...new Set(input.scopes)],
    status: 'active',
    createdBy: actorId,
    createdAt: now,
    rotatedAt: null,
    revokedAt: null,
    revokedBy: null,
    lastUsedAt: null,
  }
  const inserted = await collection.insertOne(doc)
  const ownerEmail = typeof owner.email === 'string' ? owner.email : null
  return {
    ok: true,
    credential: toCredentialView({ ...doc, _id: inserted.insertedId }, ownerEmail),
    secret,
  }
}

export async function listApiCredentials(): Promise<ApiCredentialView[]> {
  await ensureIndexes()
  const db = await getDb()
  const docs = (await db
    .collection<ApiCredentialDoc>(API_CREDENTIALS_COLLECTION)
    .find({})
    .sort({ createdAt: -1, _id: -1 })
    .limit(200)
    .toArray()) as Array<WithId<ApiCredentialDoc>>
  const emails = await ownerEmailMap(docs.map((doc) => doc.userId))
  return docs.map((doc) => toCredentialView(doc, emails.get(doc.userId) ?? null))
}

export async function rotateApiCredential(
  _actorId: string,
  credentialId: string,
  now: Date = new Date(),
): Promise<CredentialResult<{ credential: ApiCredentialView; secret: string }>> {
  if (!isCredentialId(credentialId)) return { ok: false, reason: 'not_found' }
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<ApiCredentialDoc>(API_CREDENTIALS_COLLECTION)
  const existing = (await collection.findOne({
    _id: new ObjectId(credentialId),
  })) as WithId<ApiCredentialDoc> | null
  if (!existing) return { ok: false, reason: 'not_found' }
  if (existing.status !== 'active') return { ok: false, reason: 'invalid_state' }
  const secret = generateApiSecret()
  const updated = (await collection.findOneAndUpdate(
    { _id: existing._id, status: 'active' },
    {
      $set: {
        tokenHash: hashApiSecret(secret),
        tokenPrefix: tokenPrefixOf(secret),
        rotatedAt: now,
        lastUsedAt: null,
      },
    },
    { returnDocument: 'after' },
  )) as WithId<ApiCredentialDoc> | null
  if (!updated) return { ok: false, reason: 'not_found' }
  const emails = await ownerEmailMap([updated.userId])
  return {
    ok: true,
    credential: toCredentialView(updated, emails.get(updated.userId) ?? null),
    secret,
  }
}

export async function revokeApiCredential(
  actorId: string,
  credentialId: string,
  now: Date = new Date(),
): Promise<CredentialResult<{ credential: ApiCredentialView; changed: boolean }>> {
  if (!isCredentialId(credentialId)) return { ok: false, reason: 'not_found' }
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<ApiCredentialDoc>(API_CREDENTIALS_COLLECTION)
  const existing = (await collection.findOne({
    _id: new ObjectId(credentialId),
  })) as WithId<ApiCredentialDoc> | null
  if (!existing) return { ok: false, reason: 'not_found' }
  const emails = await ownerEmailMap([existing.userId])
  if (existing.status === 'revoked') {
    return {
      ok: true,
      credential: toCredentialView(existing, emails.get(existing.userId) ?? null),
      changed: false,
    }
  }
  const updated = (await collection.findOneAndUpdate(
    { _id: existing._id, status: 'active' },
    { $set: { status: 'revoked', revokedAt: now, revokedBy: actorId } },
    { returnDocument: 'after' },
  )) as WithId<ApiCredentialDoc> | null
  if (!updated) {
    const current = (await collection.findOne({ _id: existing._id })) as WithId<ApiCredentialDoc> | null
    if (!current) return { ok: false, reason: 'not_found' }
    return {
      ok: true,
      credential: toCredentialView(current, emails.get(current.userId) ?? null),
      changed: false,
    }
  }
  return {
    ok: true,
    credential: toCredentialView(updated, emails.get(updated.userId) ?? null),
    changed: true,
  }
}

/**
 * Authenticates a presented API secret. The stored hash is compared in
 * constant time, the credential must be active, and the owner's current role
 * and email are loaded from the user row on every request.
 */
export async function authenticateApiCredential(
  presented: string,
  now: Date = new Date(),
): Promise<AuthenticateResult> {
  if (!isValidApiKeyFormat(presented)) return { ok: false, reason: 'invalid' }
  await ensureIndexes()
  const db = await getDb()
  const computed = hashApiSecret(presented)
  const doc = (await db
    .collection<ApiCredentialDoc>(API_CREDENTIALS_COLLECTION)
    .findOne({ tokenHash: computed })) as WithId<ApiCredentialDoc> | null
  if (!doc) return { ok: false, reason: 'invalid' }
  if (!hashesEqual(doc.tokenHash, computed)) return { ok: false, reason: 'invalid' }
  if (doc.status !== 'active') return { ok: false, reason: 'invalid' }

  const owner = (await db
    .collection<UserRow>('user')
    .findOne(userFilterByIds([doc.userId]))) as UserRow | null
  if (!owner) return { ok: false, reason: 'invalid' }

  try {
    await db
      .collection<ApiCredentialDoc>(API_CREDENTIALS_COLLECTION)
      .updateOne({ _id: doc._id }, { $set: { lastUsedAt: now } })
  } catch (error) {
    console.error(
      `[api] last-used update failed for credential ${doc._id.toHexString()}: ${
        error instanceof Error ? error.name : 'unknown error'
      }`,
    )
  }

  return {
    ok: true,
    credential: {
      id: doc._id.toHexString(),
      ownerId: doc.userId,
      ownerEmail: typeof owner.email === 'string' ? owner.email : null,
      ownerRole: toRole(owner.role),
      scopes: [...doc.scopes],
      tokenPrefix: doc.tokenPrefix,
    },
  }
}
