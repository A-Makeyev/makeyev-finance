import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const images = vi.hoisted(() => ({ saveShopImage: vi.fn() }))
const shopRepo = vi.hoisted(() => ({ findReviewableShopOrder: vi.fn() }))
const reviews = vi.hoisted(() => ({ hasOwnShopReview: vi.fn() }))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/shop/images', () => images)
vi.mock('@/server/shop/repo', () => shopRepo)
vi.mock('@/server/shop/reviews', () => reviews)

import { POST } from '@/app/api/shop/reviews/photos/route'

const USER = { id: 'user-1', name: 'Reviewer', image: null, email: 'buyer@example.test' }
const URL_UNDER_TEST = 'https://shop.test/api/shop/reviews/photos'
const SLUG = 'classic-tee'

function upload(file: File | null, slug: string | null = SLUG) {
  const data = new FormData()
  if (file) data.append('file', file)
  if (slug !== null) data.append('slug', slug)
  return new NextRequest(URL_UNDER_TEST, { method: 'POST', body: data })
}

const png = () =>
  new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], 'shirt.png', {
    type: 'image/png',
  })

beforeEach(() => {
  session.getServerSession.mockReset()
  rate.consumeRateLimit.mockReset()
  images.saveShopImage.mockReset()
  shopRepo.findReviewableShopOrder.mockReset()
  reviews.hasOwnShopReview.mockReset()

  session.getServerSession.mockResolvedValue(null)
  rate.consumeRateLimit.mockResolvedValue(true)
  images.saveShopImage.mockResolvedValue(`/api/shop/images/${'c'.repeat(24)}`)
  shopRepo.findReviewableShopOrder.mockResolvedValue({ id: 'order-1' })
  reviews.hasOwnShopReview.mockResolvedValue(false)
})

describe('POST /api/shop/reviews/photos', () => {
  it('requires a session and rate-limits per user', async () => {
    expect((await POST(upload(png()))).status).toBe(401)
    expect(rate.consumeRateLimit).not.toHaveBeenCalled()

    session.getServerSession.mockResolvedValue({ user: USER })
    rate.consumeRateLimit.mockResolvedValue(false)
    expect((await POST(upload(png()))).status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'shop-review-photos',
      key: USER.id,
      windowSeconds: 60,
      max: 12,
    })
    expect(images.saveShopImage).not.toHaveBeenCalled()
  })

  it('rejects a missing or oversized file without storing it', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    expect((await POST(upload(null))).status).toBe(400)
    const oversized = new File([new Uint8Array(4 * 1024 * 1024 + 1)], 'huge.png', {
      type: 'image/png',
    })
    expect((await POST(upload(oversized))).status).toBe(400)
    expect(images.saveShopImage).not.toHaveBeenCalled()
  })

  it('rejects a missing or malformed product slug before checking eligibility', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    expect((await POST(upload(png(), null))).status).toBe(400)
    expect((await POST(upload(png(), 'Bad Slug!'))).status).toBe(400)
    expect(shopRepo.findReviewableShopOrder).not.toHaveBeenCalled()
    expect(reviews.hasOwnShopReview).not.toHaveBeenCalled()
    expect(images.saveShopImage).not.toHaveBeenCalled()
  })

  it('refuses a user who is neither a buyer with a reviewable order nor an existing reviewer', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    shopRepo.findReviewableShopOrder.mockResolvedValue(null)

    const response = await POST(upload(png()))

    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toEqual({ error: 'not_eligible' })
    expect(images.saveShopImage).not.toHaveBeenCalled()
  })

  it('allows an existing reviewer even without a reviewable order', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    shopRepo.findReviewableShopOrder.mockResolvedValue(null)
    reviews.hasOwnShopReview.mockResolvedValue(true)

    const response = await POST(upload(png()))

    expect(response.status).toBe(201)
    expect(images.saveShopImage).toHaveBeenCalledTimes(1)
  })

  it('returns 503 when the eligibility lookup fails', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    shopRepo.findReviewableShopOrder.mockRejectedValue(new Error('database password leaked'))

    const response = await POST(upload(png()))

    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toEqual({ error: 'unavailable' })
    expect(images.saveShopImage).not.toHaveBeenCalled()
    expect(spy).toHaveBeenCalledWith(expect.stringContaining('Error'))
    expect(spy).not.toHaveBeenCalledWith(expect.stringContaining('password'))
    spy.mockRestore()
  })

  it('stores a valid photo and returns its URL', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    const response = await POST(upload(png()))

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toEqual({
      url: `/api/shop/images/${'c'.repeat(24)}`,
    })
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(shopRepo.findReviewableShopOrder).toHaveBeenCalledWith(USER.id, SLUG)
    expect(reviews.hasOwnShopReview).toHaveBeenCalledWith(SLUG, USER.id)
  })
})
