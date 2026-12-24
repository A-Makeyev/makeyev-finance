import { beforeEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const repo = vi.hoisted(() => ({
  createApiCredential: vi.fn(),
  listApiCredentials: vi.fn(),
  rotateApiCredential: vi.fn(),
  revokeApiCredential: vi.fn(),
}))
const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/api/credentialsRepo', () => repo)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))

import {
  GET as listCredentials,
  POST as createCredential,
} from '@/app/api/admin/api-credentials/route'
import { DELETE as revokeCredential } from '@/app/api/admin/api-credentials/[id]/route'
import { POST as rotateCredential } from '@/app/api/admin/api-credentials/[id]/rotate/route'

const ADMIN = { id: 'admin-1', name: 'Admin', email: 'admin@example.test', role: 'admin' }
const ADVISOR = { id: 'advisor-1', name: 'Avi', email: 'avi@example.test', role: 'advisor' }
const CLIENT = { id: 'client-1', name: 'Dana', email: 'dana@example.test', role: 'client' }

const CREDENTIAL = {
  id: 'cred-1',
  ownerId: 'owner-1',
  ownerEmail: 'advisor@example.test',
  name: 'CRM sync',
  tokenPrefix: 'mfk_abcdefgh',
  scopes: ['cases:read', 'tasks:write'],
  status: 'active',
  createdAt: new Date('2026-12-24T10:00:00.000Z'),
  rotatedAt: null,
  revokedAt: null,
  lastUsedAt: null,
}

const VALID_CREATE = {
  name: 'CRM sync',
  ownerEmail: 'advisor@example.test',
  scopes: ['cases:read', 'tasks:write'],
}

function jsonRequest(url: string, body: unknown, method = 'POST') {
  return new Request(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const idParams = (id: string) => ({ params: Promise.resolve({ id }) })

beforeEach(() => {
  vi.clearAllMocks()
  rate.consumeRateLimit.mockResolvedValue(true)
  audit.recordAuditEvent.mockResolvedValue(undefined)
  repo.listApiCredentials.mockResolvedValue([CREDENTIAL])
  repo.createApiCredential.mockResolvedValue({
    ok: true,
    credential: CREDENTIAL,
    secret: 'mfk_newsecretvalue1234567890',
  })
  repo.rotateApiCredential.mockResolvedValue({
    ok: true,
    credential: { ...CREDENTIAL, rotatedAt: new Date('2026-12-25T10:00:00.000Z') },
    secret: 'mfk_rotatedsecret1234567890',
  })
  repo.revokeApiCredential.mockResolvedValue({
    ok: true,
    credential: { ...CREDENTIAL, status: 'revoked' },
    changed: true,
  })
})

describe('admin API credential route access', () => {
  it('rejects signed-out, client and advisor sessions on every management route', async () => {
    const req = () => jsonRequest('https://app.test/api/admin/api-credentials', VALID_CREATE)
    const delReq = () =>
      new Request('https://app.test/api/admin/api-credentials/cred-1', { method: 'DELETE' })
    const rotateReq = () =>
      new Request('https://app.test/api/admin/api-credentials/cred-1/rotate', {
        method: 'POST',
      })

    session.getServerSession.mockResolvedValue(null)
    expect((await listCredentials()).status).toBe(401)
    expect((await createCredential(req())).status).toBe(401)
    expect((await revokeCredential(delReq(), idParams('cred-1'))).status).toBe(401)
    expect((await rotateCredential(rotateReq(), idParams('cred-1'))).status).toBe(401)

    for (const user of [CLIENT, ADVISOR]) {
      session.getServerSession.mockResolvedValue({ user })
      expect((await listCredentials()).status).toBe(403)
      expect((await createCredential(req())).status).toBe(403)
      expect((await revokeCredential(delReq(), idParams('cred-1'))).status).toBe(403)
      expect((await rotateCredential(rotateReq(), idParams('cred-1'))).status).toBe(403)
    }
    expect(repo.createApiCredential).not.toHaveBeenCalled()
    expect(repo.rotateApiCredential).not.toHaveBeenCalled()
    expect(repo.revokeApiCredential).not.toHaveBeenCalled()
  })
})

describe('admin API credential management', () => {
  it('lists metadata without secrets and creates a key whose secret appears once', async () => {
    session.getServerSession.mockResolvedValue({ user: ADMIN })
    const list = await listCredentials()
    expect(list.status).toBe(200)
    expect(list.headers.get('cache-control')).toBe('no-store')
    const listBody = (await list.json()) as { credentials: unknown[] }
    expect(listBody.credentials).toEqual([{ ...CREDENTIAL, createdAt: CREDENTIAL.createdAt.toISOString() }])
    expect(JSON.stringify(listBody)).not.toContain('secret')

    const created = await createCredential(
      jsonRequest('https://app.test/api/admin/api-credentials', VALID_CREATE),
    )
    expect(created.status).toBe(201)
    expect(created.headers.get('cache-control')).toBe('no-store')
    const body = (await created.json()) as { credential: { id: string }; secret: string }
    expect(body.secret).toBe('mfk_newsecretvalue1234567890')
    expect(body.credential.id).toBe('cred-1')
    expect(repo.createApiCredential).toHaveBeenCalledWith(
      ADMIN.id,
      expect.objectContaining({
        name: 'CRM sync',
        ownerEmail: 'advisor@example.test',
        scopes: ['cases:read', 'tasks:write'],
      }),
    )
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'api-credentials',
      key: ADMIN.id,
      windowSeconds: 60,
      max: 30,
    })
    const record = audit.recordAuditEvent.mock.calls[0][0] as {
      action: string
      metadata: Record<string, unknown>
    }
    expect(record.action).toBe('api.credential.create')
    expect(record.metadata).toEqual({
      scopeCount: 2,
      scopes: 'cases:read tasks:write',
      ownerId: 'owner-1',
    })
    expect(JSON.stringify(record.metadata)).not.toContain('mfk_newsecretvalue1234567890')
    expect(JSON.stringify(record.metadata)).not.toContain('advisor@example.test')
    expect(JSON.stringify(record.metadata)).not.toContain('CRM sync')
  })

  it('validates creation input, maps repo failures and rate limits writes', async () => {
    session.getServerSession.mockResolvedValue({ user: ADMIN })
    expect(
      (await createCredential(jsonRequest('https://app.test/x', { name: 'Key' }))).status,
    ).toBe(400)
    expect(repo.createApiCredential).not.toHaveBeenCalled()

    repo.createApiCredential.mockResolvedValueOnce({ ok: false, reason: 'owner_not_found' })
    expect(
      (await createCredential(jsonRequest('https://app.test/x', VALID_CREATE))).status,
    ).toBe(404)
    repo.createApiCredential.mockResolvedValueOnce({ ok: false, reason: 'credential_limit' })
    expect(
      (await createCredential(jsonRequest('https://app.test/x', VALID_CREATE))).status,
    ).toBe(409)

    rate.consumeRateLimit.mockResolvedValue(false)
    expect(
      (await createCredential(jsonRequest('https://app.test/x', VALID_CREATE))).status,
    ).toBe(429)
    expect(
      (
        await rotateCredential(
          new Request('https://app.test/x', { method: 'POST' }),
          idParams('cred-1'),
        )
      ).status,
    ).toBe(429)
    expect(
      (
        await revokeCredential(
          new Request('https://app.test/x', { method: 'DELETE' }),
          idParams('cred-1'),
        )
      ).status,
    ).toBe(429)
  })

  it('rotates and revokes credentials with counts-only audit metadata', async () => {
    session.getServerSession.mockResolvedValue({ user: ADMIN })
    const rotated = await rotateCredential(
      new Request('https://app.test/x', { method: 'POST' }),
      idParams('cred-1'),
    )
    expect(rotated.status).toBe(200)
    const rotatedBody = (await rotated.json()) as { secret: string; credential: { id: string } }
    expect(rotatedBody.secret).toBe('mfk_rotatedsecret1234567890')
    const rotateRecord = audit.recordAuditEvent.mock.calls[0][0] as {
      action: string
      metadata: Record<string, string | number>
    }
    expect(rotateRecord.action).toBe('api.credential.rotate')
    expect(rotateRecord.metadata).toEqual({ scopeCount: 2, ownerId: 'owner-1' })
    expect(JSON.stringify(rotateRecord.metadata)).not.toContain('mfk_rotatedsecret1234567890')

    repo.rotateApiCredential.mockResolvedValueOnce({ ok: false, reason: 'invalid_state' })
    expect(
      (
        await rotateCredential(
          new Request('https://app.test/x', { method: 'POST' }),
          idParams('cred-1'),
        )
      ).status,
    ).toBe(409)
    repo.rotateApiCredential.mockResolvedValueOnce({ ok: false, reason: 'not_found' })
    expect(
      (
        await rotateCredential(
          new Request('https://app.test/x', { method: 'POST' }),
          idParams('cred-1'),
        )
      ).status,
    ).toBe(404)

    const revoked = await revokeCredential(
      new Request('https://app.test/x', { method: 'DELETE' }),
      idParams('cred-1'),
    )
    expect(revoked.status).toBe(200)
    const revokedBody = (await revoked.json()) as { changed: boolean; credential: { status: string } }
    expect(revokedBody.changed).toBe(true)
    expect(revokedBody.credential.status).toBe('revoked')
    const revokeRecord = audit.recordAuditEvent.mock.calls[1][0] as {
      action: string
      metadata: Record<string, unknown>
    }
    expect(revokeRecord.action).toBe('api.credential.revoke')
    expect(revokeRecord.metadata).toEqual({ changed: true, ownerId: 'owner-1' })

    repo.revokeApiCredential.mockResolvedValueOnce({ ok: false, reason: 'not_found' })
    expect(
      (
        await revokeCredential(
          new Request('https://app.test/x', { method: 'DELETE' }),
          idParams('cred-1'),
        )
      ).status,
    ).toBe(404)
  })
})
