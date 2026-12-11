import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const products = vi.hoisted(() => ({ getStorefrontDesign: vi.fn() }))
const orders = vi.hoisted(() => ({ findReviewableShopOrder: vi.fn() }))
const reviews = vi.hoisted(() => ({
  getShopReviewPage: vi.fn(),
  createShopReview: vi.fn(),
  updateShopReview: vi.fn(),
  deleteShopReview: vi.fn(),
}))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/shop/products', () => products)
vi.mock('@/server/shop/repo', () => orders)
vi.mock('@/server/shop/reviews', () => reviews)

import { GET, POST } from '@/app/api/shop/products/[slug]/reviews/route'
import {
  DELETE,
  PATCH,
} from '@/app/api/shop/reviews/[id]/route'

const USER = { id: 'user-1', name: 'Reviewer', image: null, email: 'buyer@example.test' }
const params = (slug: string) => ({ params: Promise.resolve({ slug }) })
const reviewParams = (id: string) => ({ params: Promise.resolve({ id }) })

function post(body: unknown, raw = false) {
  return new NextRequest('https://shop.test/api/shop/products/bear-annihilator/reviews', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: raw ? (body as string) : JSON.stringify(body),
  })
}

function patch(body: unknown) {
  return new NextRequest('https://shop.test/api/shop/reviews/review-1', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  session.getServerSession.mockReset()
  rate.consumeRateLimit.mockReset()
  products.getStorefrontDesign.mockReset()
  orders.findReviewableShopOrder.mockReset()
  reviews.getShopReviewPage.mockReset()
  reviews.createShopReview.mockReset()
  reviews.updateShopReview.mockReset()
  reviews.deleteShopReview.mockReset()

  session.getServerSession.mockResolvedValue(null)
  rate.consumeRateLimit.mockResolvedValue(true)
  products.getStorefrontDesign.mockResolvedValue({ slug: 'bear-annihilator' })
  orders.findReviewableShopOrder.mockResolvedValue({ referenceId: 'order-1' })
  reviews.getShopReviewPage.mockResolvedValue({
    reviews: [],
    ownReview: null,
    summary: { average: 0, count: 0, distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 } },
    eligible: false,
    signedIn: false,
  })
  reviews.createShopReview.mockResolvedValue({
    ok: true,
    review: { id: 'review-1', rating: 5, title: '', body: '' },
  })
  reviews.updateShopReview.mockResolvedValue(true)
  reviews.deleteShopReview.mockResolvedValue(true)
})

describe('GET /api/shop/products/[slug]/reviews', () => {
  it('reads anonymously and sends no-store', async () => {
    const response = await GET(
      new NextRequest('https://shop.test/api/shop/products/bear-annihilator/reviews'),
      params('bear-annihilator'),
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(reviews.getShopReviewPage).toHaveBeenCalledWith('bear-annihilator', null)
  })

  it('passes the session viewer for own-review and eligibility data', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    await GET(
      new NextRequest('https://shop.test/api/shop/products/bear-annihilator/reviews'),
      params('bear-annihilator'),
    )

    expect(reviews.getShopReviewPage).toHaveBeenCalledWith('bear-annihilator', USER.id)
  })

  it('404s an unknown or archived design', async () => {
    products.getStorefrontDesign.mockResolvedValue(null)

    const response = await GET(
      new NextRequest('https://shop.test/api/shop/products/missing/reviews'),
      params('missing'),
    )

    expect(response.status).toBe(404)
    expect(reviews.getShopReviewPage).not.toHaveBeenCalled()
  })
})

describe('POST /api/shop/products/[slug]/reviews', () => {
  it('requires a session', async () => {
    const response = await POST(post({ rating: 5 }), params('bear-annihilator'))
    expect(response.status).toBe(401)
    expect(reviews.createShopReview).not.toHaveBeenCalled()
  })

  it('rate-limits before parsing the body', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    rate.consumeRateLimit.mockResolvedValue(false)

    const response = await POST(post({ rating: 5 }), params('bear-annihilator'))

    expect(response.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'shop-reviews',
      key: USER.id,
      windowSeconds: 60,
      max: 10,
    })
    expect(reviews.createShopReview).not.toHaveBeenCalled()
  })

  it('rejects malformed JSON and out-of-range ratings', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    expect((await POST(post('{', true), params('bear-annihilator'))).status).toBe(400)
    for (const rating of [0, 6, 4.5]) {
      expect(
        (await POST(post({ rating }), params('bear-annihilator'))).status,
        String(rating),
      ).toBe(400)
    }
    expect(reviews.createShopReview).not.toHaveBeenCalled()
  })

  it('blocks moderated text without storing it', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    const response = await POST(
      post({ rating: 5, title: '', body: 'what the shit' }),
      params('bear-annihilator'),
    )

    expect(response.status).toBe(422)
    expect(await response.json()).toMatchObject({ error: 'blocked' })
    expect(reviews.createShopReview).not.toHaveBeenCalled()
  })

  it('refuses a buyer with no paid, unrefunded order', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    orders.findReviewableShopOrder.mockResolvedValue(null)

    const response = await POST(
      post({ rating: 5, title: 'Great', body: 'Fits well.' }),
      params('bear-annihilator'),
    )

    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toEqual({ error: 'not_eligible' })
    expect(reviews.createShopReview).not.toHaveBeenCalled()
  })

  it('creates the review from the session and the server-proven order', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    const response = await POST(
      post({ rating: 5, title: '  Great  ', body: '  Fits well.  ' }),
      params('bear-annihilator'),
    )

    expect(response.status).toBe(201)
    expect(reviews.createShopReview).toHaveBeenCalledWith(
      'bear-annihilator',
      USER.id,
      'order-1',
      { name: 'Reviewer', image: null },
      { rating: 5, title: 'Great', body: 'Fits well.', photos: [] },
    )
  })

  it('returns a duplicate as a conflict', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    reviews.createShopReview.mockResolvedValue({
      ok: false,
      reason: 'already_reviewed',
    })

    const response = await POST(post({ rating: 5 }), params('bear-annihilator'))

    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toEqual({ error: 'already_reviewed' })
  })
})

describe('PATCH and DELETE /api/shop/reviews/[id]', () => {
  it('requires a session', async () => {
    expect((await PATCH(patch({ rating: 5 }), reviewParams('review-1'))).status).toBe(401)
    expect(
      (await DELETE(new NextRequest('https://shop.test/api/shop/reviews/review-1'), reviewParams('review-1')))
        .status,
    ).toBe(401)
  })

  it('edits only through the session user and re-moderates', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    reviews.updateShopReview.mockResolvedValue(false)

    const response = await PATCH(
      patch({ rating: 4, title: 'Updated', body: 'Better now.' }),
      reviewParams('review-1'),
    )

    expect(response.status).toBe(404)
    expect(reviews.updateShopReview).toHaveBeenCalledWith('review-1', USER.id, {
      rating: 4,
      title: 'Updated',
      body: 'Better now.',
      photos: [],
    })
  })

  it('blocks a moderated edit', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    const response = await PATCH(
      patch({ rating: 4, title: '', body: 'what the shit' }),
      reviewParams('review-1'),
    )

    expect(response.status).toBe(422)
    expect(reviews.updateShopReview).not.toHaveBeenCalled()
  })

  it('soft-deletes the caller own review', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    const response = await DELETE(
      new NextRequest('https://shop.test/api/shop/reviews/review-1', { method: 'DELETE' }),
      reviewParams('review-1'),
    )

    expect(response.status).toBe(200)
    expect(reviews.deleteShopReview).toHaveBeenCalledWith('review-1', USER.id)
  })
})
