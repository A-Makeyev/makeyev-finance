import { beforeEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
vi.mock('@/server/auth/session', () => session)
import { requireAdminSession } from '@/server/auth/admin'

function signedIn(role?: unknown) {
  return { user: { id: 'user-1', email: 'person@example.test', role } }
}

describe('requireAdminSession', () => {
  beforeEach(() => {
    session.getServerSession.mockReset()
  })

  it('reports a signed-out visitor without treating them as an admin', async () => {
    session.getServerSession.mockResolvedValue(null)
    expect(await requireAdminSession()).toEqual({ ok: false, reason: 'signed_out' })
  })

  it('refuses client and advisor accounts', async () => {
    session.getServerSession.mockResolvedValue(signedIn('client'))
    expect(await requireAdminSession()).toEqual({ ok: false, reason: 'forbidden' })

    session.getServerSession.mockResolvedValue(signedIn('advisor'))
    expect(await requireAdminSession()).toEqual({ ok: false, reason: 'forbidden' })
  })

  it('refuses a missing or forged role instead of defaulting upward', async () => {
    session.getServerSession.mockResolvedValue(signedIn(undefined))
    expect(await requireAdminSession()).toEqual({ ok: false, reason: 'forbidden' })

    session.getServerSession.mockResolvedValue(signedIn('superuser'))
    expect(await requireAdminSession()).toEqual({ ok: false, reason: 'forbidden' })
  })

  it('admits an admin', async () => {
    const admin = signedIn('admin')
    session.getServerSession.mockResolvedValue(admin)
    expect(await requireAdminSession()).toEqual({ ok: true, session: admin })
  })
})
