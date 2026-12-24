import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import {
  API_CREDENTIALS_COLLECTION,
  authenticateApiCredential,
  createApiCredential,
  listApiCredentials,
  revokeApiCredential,
  rotateApiCredential,
} from '@/server/api/credentialsRepo'
import {
  API_IDEMPOTENCY_COLLECTION,
  claimIdempotencyKey,
  completeIdempotencyKey,
  deleteApiIdempotencyForUser,
  releaseIdempotencyKey,
} from '@/server/api/idempotencyRepo'
import {
  MAX_API_CREDENTIALS_PER_OWNER,
  generateApiSecret,
  hashApiSecret,
} from '@/server/api/contract'
import { purgeUserData } from '@/server/auth/deleteAccount'
import type { CreateApiCredentialInput } from '@/server/api/schema'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = new MongoClient(mongo.getUri())
  await client.connect()
  database.db = client.db('api-credentials-repo-test')
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

beforeEach(async () => {
  for (const collection of await database.db!.collections()) {
    await collection.deleteMany({})
  }
})

const NOW = new Date('2026-12-24T10:00:00.000Z')
const ADMIN_ID = 'admin-1'

async function seedOwner(role = 'advisor') {
  const id = new ObjectId().toHexString()
  await database.db!.collection('user').insertOne({
    _id: new ObjectId(id),
    email: 'advisor@example.test',
    name: 'Avi',
    role,
  })
  return id
}

function credentialInput(
  overrides: Partial<CreateApiCredentialInput> = {},
): CreateApiCredentialInput {
  return {
    name: 'CRM sync',
    ownerEmail: 'advisor@example.test',
    scopes: ['cases:read', 'tasks:write'],
    ...overrides,
  }
}

describe('API credential repository', () => {
  it('stores only a hash and returns the secret once on creation', async () => {
    const ownerId = await seedOwner()
    const created = await createApiCredential(ADMIN_ID, credentialInput(), NOW)
    expect(created.ok).toBe(true)
    if (!created.ok) throw new Error('create failed')
    expect(created.secret.startsWith('mfk_')).toBe(true)
    expect(created.credential).toMatchObject({
      ownerId,
      ownerEmail: 'advisor@example.test',
      name: 'CRM sync',
      scopes: ['cases:read', 'tasks:write'],
      status: 'active',
      lastUsedAt: null,
      rotatedAt: null,
      revokedAt: null,
    })
    expect(created.credential.tokenPrefix).toBe(created.secret.slice(0, 12))
    expect(JSON.stringify(created.credential)).not.toContain(created.secret)
    expect('tokenHash' in created.credential).toBe(false)
    expect('secret' in created.credential).toBe(false)

    const stored = await database.db!
      .collection(API_CREDENTIALS_COLLECTION)
      .findOne({})
    expect(stored?.tokenHash).toBe(hashApiSecret(created.secret))
    expect(stored?.tokenHash).not.toBe(created.secret)
    expect(JSON.stringify(stored)).not.toContain(created.secret)

    const list = await listApiCredentials()
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ id: created.credential.id, ownerEmail: 'advisor@example.test' })
    expect(JSON.stringify(list)).not.toContain(created.secret)
    expect(JSON.stringify(list)).not.toContain(hashApiSecret(created.secret))
    expect(JSON.stringify(list)).not.toContain('tokenHash')
  })

  it('rejects unknown owner emails and caps active credentials per owner', async () => {
    expect(
      await createApiCredential(ADMIN_ID, credentialInput({ ownerEmail: 'none@example.test' }), NOW),
    ).toEqual({ ok: false, reason: 'owner_not_found' })

    await seedOwner()
    for (let index = 0; index < MAX_API_CREDENTIALS_PER_OWNER; index += 1) {
      const result = await createApiCredential(
        ADMIN_ID,
        credentialInput({ name: `Key ${index}` }),
        NOW,
      )
      expect(result.ok).toBe(true)
    }
    expect(await createApiCredential(ADMIN_ID, credentialInput({ name: 'Over' }), NOW)).toEqual({
      ok: false,
      reason: 'credential_limit',
    })

    const first = await listApiCredentials()
    const revokeId = first[0].id
    expect((await revokeApiCredential(ADMIN_ID, revokeId, NOW)).ok).toBe(true)
    expect((await createApiCredential(ADMIN_ID, credentialInput({ name: 'After revoke' }), NOW)).ok).toBe(
      true,
    )
  })

  it('authenticates active secrets with the live owner role and rejects bad, revoked or orphaned keys', async () => {
    const ownerId = await seedOwner()
    const created = await createApiCredential(ADMIN_ID, credentialInput(), NOW)
    if (!created.ok) throw new Error('create failed')

    const other = await authenticateApiCredential(generateApiSecret(), NOW)
    expect(other).toEqual({ ok: false, reason: 'invalid' })
    expect(await authenticateApiCredential('not-a-key', NOW)).toEqual({
      ok: false,
      reason: 'invalid',
    })
    expect(await authenticateApiCredential(`${created.secret}x`, NOW)).toEqual({
      ok: false,
      reason: 'invalid',
    })

    const later = new Date('2026-12-25T10:00:00.000Z')
    const ok = await authenticateApiCredential(created.secret, later)
    expect(ok.ok).toBe(true)
    if (!ok.ok) return
    expect(ok.credential).toMatchObject({
      id: created.credential.id,
      ownerId,
      ownerEmail: 'advisor@example.test',
      ownerRole: 'advisor',
      scopes: ['cases:read', 'tasks:write'],
    })

    const stored = await database.db!
      .collection(API_CREDENTIALS_COLLECTION)
      .findOne({ tokenHash: hashApiSecret(created.secret) })
    expect(stored?.lastUsedAt).toEqual(later)

    // A role demotion is reflected on the next request because the owner row is reloaded.
    await database.db!
      .collection('user')
      .updateOne({ _id: new ObjectId(ownerId) }, { $set: { role: 'client' } })
    const demoted = await authenticateApiCredential(created.secret, later)
    expect(demoted.ok && demoted.credential.ownerRole).toBe('client')

    // Deleting the owner row makes the stored key unusable.
    await database.db!.collection('user').deleteOne({ _id: new ObjectId(ownerId) })
    expect(await authenticateApiCredential(created.secret, later)).toEqual({
      ok: false,
      reason: 'invalid',
    })
  })

  it('rotates and revokes credentials with immediate effect', async () => {
    await seedOwner()
    const created = await createApiCredential(ADMIN_ID, credentialInput(), NOW)
    if (!created.ok) throw new Error('create failed')
    const id = created.credential.id
    const oldSecret = created.secret

    const rotatedAt = new Date('2026-12-26T10:00:00.000Z')
    const rotated = await rotateApiCredential(ADMIN_ID, id, rotatedAt)
    expect(rotated.ok).toBe(true)
    if (!rotated.ok) return
    expect(rotated.secret).not.toBe(oldSecret)
    expect(rotated.credential.rotatedAt).toEqual(rotatedAt)
    expect(rotated.credential.tokenPrefix).toBe(rotated.secret.slice(0, 12))
    expect(rotated.credential.lastUsedAt).toBeNull()
    expect(await authenticateApiCredential(oldSecret, rotatedAt)).toEqual({
      ok: false,
      reason: 'invalid',
    })
    expect((await authenticateApiCredential(rotated.secret, rotatedAt)).ok).toBe(true)

    const revoked = await revokeApiCredential(ADMIN_ID, id, rotatedAt)
    expect(revoked.ok).toBe(true)
    if (revoked.ok) {
      expect(revoked.changed).toBe(true)
      expect(revoked.credential.status).toBe('revoked')
      expect(revoked.credential.revokedAt).toEqual(rotatedAt)
    }
    expect(await authenticateApiCredential(rotated.secret, rotatedAt)).toEqual({
      ok: false,
      reason: 'invalid',
    })

    const again = await revokeApiCredential(ADMIN_ID, id, rotatedAt)
    expect(again).toMatchObject({ ok: true, changed: false })
    expect(await rotateApiCredential(ADMIN_ID, id, rotatedAt)).toEqual({
      ok: false,
      reason: 'invalid_state',
    })
    expect(await rotateApiCredential(ADMIN_ID, new ObjectId().toHexString(), rotatedAt)).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(await rotateApiCredential(ADMIN_ID, 'bad-id', rotatedAt)).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(await revokeApiCredential(ADMIN_ID, new ObjectId().toHexString(), rotatedAt)).toEqual({
      ok: false,
      reason: 'not_found',
    })
  })
})

describe('API idempotency repository', () => {
  const HASH_A = 'a'.repeat(64)
  const HASH_B = 'b'.repeat(64)

  it('claims once, replays a completed response, and rejects conflicts or in-progress duplicates', async () => {
    const first = await claimIdempotencyKey({
      credentialId: 'cred-1',
      key: 'task-key-0001',
      requestHash: HASH_A,
      now: NOW,
    })
    expect(first).toEqual({ outcome: 'claimed' })

    const second = await claimIdempotencyKey({
      credentialId: 'cred-1',
      key: 'task-key-0001',
      requestHash: HASH_A,
      now: NOW,
    })
    expect(second).toEqual({ outcome: 'in_progress' })

    const stored = await completeIdempotencyKey({
      credentialId: 'cred-1',
      key: 'task-key-0001',
      requestHash: HASH_A,
      statusCode: 201,
      body: '{"task":{"id":"t1"}}',
      now: NOW,
    })
    expect(stored).toBe(true)

    const replay = await claimIdempotencyKey({
      credentialId: 'cred-1',
      key: 'task-key-0001',
      requestHash: HASH_A,
      now: NOW,
    })
    expect(replay).toMatchObject({
      outcome: 'replay',
      statusCode: 201,
      body: '{"task":{"id":"t1"}}',
    })

    const conflict = await claimIdempotencyKey({
      credentialId: 'cred-1',
      key: 'task-key-0001',
      requestHash: HASH_B,
      now: NOW,
    })
    expect(conflict).toEqual({ outcome: 'conflict' })

    // A different credential is a separate namespace.
    const otherCredential = await claimIdempotencyKey({
      credentialId: 'cred-2',
      key: 'task-key-0001',
      requestHash: HASH_B,
      now: NOW,
    })
    expect(otherCredential).toEqual({ outcome: 'claimed' })
  })

  it('releases pending claims and lets an expired key be claimed again', async () => {
    await claimIdempotencyKey({
      credentialId: 'cred-1',
      key: 'task-key-0002',
      requestHash: HASH_A,
      now: NOW,
    })
    await releaseIdempotencyKey('cred-1', 'task-key-0002')
    expect(
      await claimIdempotencyKey({
        credentialId: 'cred-1',
        key: 'task-key-0002',
        requestHash: HASH_A,
        now: NOW,
      }),
    ).toEqual({ outcome: 'claimed' })

    const afterTtl = new Date(NOW.getTime() + 25 * 60 * 60 * 1000)
    expect(
      await claimIdempotencyKey({
        credentialId: 'cred-1',
        key: 'task-key-0002',
        requestHash: HASH_B,
        now: afterTtl,
      }),
    ).toEqual({ outcome: 'claimed' })

    expect(
      await completeIdempotencyKey({
        credentialId: 'cred-1',
        key: 'missing-key',
        requestHash: HASH_A,
        statusCode: 201,
        body: '{}',
        now: NOW,
      }),
    ).toBe(false)
  })
})

describe('API credential account purge', () => {
  it('removes the deleted user credentials and cached idempotent responses only', async () => {
    const ownerId = await seedOwner()
    const otherId = new ObjectId().toHexString()
    await database.db!.collection('user').insertOne({
      _id: new ObjectId(otherId),
      email: 'other@example.test',
      name: 'Other',
      role: 'advisor',
    })
    const mine = await createApiCredential(ADMIN_ID, credentialInput(), NOW)
    const theirs = await createApiCredential(
      ADMIN_ID,
      credentialInput({ ownerEmail: 'other@example.test' }),
      NOW,
    )
    if (!mine.ok || !theirs.ok) throw new Error('create failed')
    await claimIdempotencyKey({
      credentialId: mine.credential.id,
      key: 'mine-key-0001',
      requestHash: 'a'.repeat(64),
      now: NOW,
    })
    await claimIdempotencyKey({
      credentialId: theirs.credential.id,
      key: 'theirs-key-0001',
      requestHash: 'b'.repeat(64),
      now: NOW,
    })

    expect(await deleteApiIdempotencyForUser(database.db!, ownerId)).toBe(1)
    expect(await database.db!.collection(API_IDEMPOTENCY_COLLECTION).countDocuments({})).toBe(1)

    await purgeUserData(ownerId)
    expect(
      await database.db!.collection(API_CREDENTIALS_COLLECTION).countDocuments({ userId: ownerId }),
    ).toBe(0)
    expect(
      await database.db!
        .collection(API_CREDENTIALS_COLLECTION)
        .countDocuments({ userId: otherId }),
    ).toBe(1)
    expect(await database.db!.collection(API_IDEMPOTENCY_COLLECTION).countDocuments({})).toBe(1)
  })
})
