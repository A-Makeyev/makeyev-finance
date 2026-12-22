import { beforeEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const repo = vi.hoisted(() => ({ claimGuestShopOrders: vi.fn() }))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/shop/repo', () => repo)

import { POST } from '@/app/api/shop/orders/claim/route'

beforeEach(() => {
  session.getServerSession.mockReset()
  repo.claimGuestShopOrders.mockReset()
  repo.claimGuestShopOrders.mockResolvedValue(2)
})

describe('POST /api/shop/orders/claim', () => {
  it('requires a session', async () => {
    session.getServerSession.mockResolvedValue(null)
    const response = await POST()
    expect(response.status).toBe(401)
    expect(repo.claimGuestShopOrders).not.toHaveBeenCalled()
  })

  it('refuses an unverified or missing session email without claiming anything', async () => {
    session.getServerSession.mockResolvedValue({
      user: { id: 'user-1', email: 'buyer@example.test', emailVerified: false },
    })
    expect(await (await POST()).json()).toEqual({ claimed: 0 })
    expect(repo.claimGuestShopOrders).not.toHaveBeenCalled()

    session.getServerSession.mockResolvedValue({
      user: { id: 'user-1', email: 'buyer@example.test' },
    })
    expect(await (await POST()).json()).toEqual({ claimed: 0 })
    expect(repo.claimGuestShopOrders).not.toHaveBeenCalled()

    session.getServerSession.mockResolvedValue({
      user: { id: 'user-1', email: '', emailVerified: true },
    })
    expect(await (await POST()).json()).toEqual({ claimed: 0 })
    expect(repo.claimGuestShopOrders).not.toHaveBeenCalled()
  })

  it('claims for a verified session email and returns only the count', async () => {
    session.getServerSession.mockResolvedValue({
      user: { id: 'user-1', email: 'Buyer@Example.test', emailVerified: true },
    })
    const response = await POST()
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ claimed: 2 })
    expect(repo.claimGuestShopOrders).toHaveBeenCalledWith('user-1', 'Buyer@Example.test')
  })
})
