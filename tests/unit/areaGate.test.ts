import { beforeEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const navigation = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`)
  }),
}))
vi.mock('@/server/auth/session', () => session)
vi.mock('next/navigation', () => navigation)

import { requireAdvisorArea, requireSignedInArea } from '@/server/auth/areaGate'

function signedIn(role?: unknown) {
  return { user: { id: 'user-1', email: 'person@example.test', role } }
}

async function redirectTarget(action: () => Promise<unknown>): Promise<string> {
  try {
    await action()
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message.startsWith('redirect:')) return message.slice('redirect:'.length)
    throw error
  }
  throw new Error('expected a redirect')
}

describe('area route guards', () => {
  beforeEach(() => {
    session.getServerSession.mockReset()
    navigation.redirect.mockClear()
  })

  it('sends a signed-out visitor to the locale login page with the next path', async () => {
    session.getServerSession.mockResolvedValue(null)
    expect(await redirectTarget(() => requireSignedInArea('he', '/client'))).toBe(
      '/login?next=%2Fclient',
    )
    expect(await redirectTarget(() => requireSignedInArea('en', '/profile'))).toBe(
      '/en/login?next=%2Fprofile',
    )
  })

  it('lets any signed-in account into the client area', async () => {
    const client = signedIn('client')
    session.getServerSession.mockResolvedValue(client)
    await expect(requireSignedInArea('he', '/client')).resolves.toBe(client)
  })

  it('sends a signed-out advisor visitor to login instead of the client area', async () => {
    session.getServerSession.mockResolvedValue(null)
    expect(await redirectTarget(() => requireAdvisorArea('en', '/advisor'))).toBe(
      '/en/login?next=%2Fadvisor',
    )
  })

  it('sends signed-in non-advisors from the professional area to the client area', async () => {
    session.getServerSession.mockResolvedValue(signedIn('client'))
    expect(await redirectTarget(() => requireAdvisorArea('he', '/advisor'))).toBe('/client')

    session.getServerSession.mockResolvedValue(signedIn(undefined))
    expect(await redirectTarget(() => requireAdvisorArea('en', '/advisor'))).toBe('/en/client')
  })

  it('admits advisors and admins to the professional area', async () => {
    for (const role of ['advisor', 'admin']) {
      const user = signedIn(role)
      session.getServerSession.mockResolvedValue(user)
      await expect(requireAdvisorArea('he', '/advisor')).resolves.toBe(user)
    }
  })
})
