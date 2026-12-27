import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const products = vi.hoisted(() => ({ getStorefrontDesign: vi.fn() }))
const questions = vi.hoisted(() => ({
  getShopQuestionPage: vi.fn(),
  createShopQuestion: vi.fn(),
  updateShopQuestion: vi.fn(),
  deleteShopQuestion: vi.fn(),
}))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/shop/products', () => products)
vi.mock('@/server/shop/questions', () => questions)

import { GET, POST } from '@/app/api/shop/products/[slug]/questions/route'
import {
  DELETE,
  PATCH,
} from '@/app/api/shop/questions/[id]/route'

const USER = {
  id: 'user-1',
  name: 'Asker',
  image: null,
  email: 'buyer@example.test',
}
const params = (slug: string) => ({ params: Promise.resolve({ slug }) })
const questionParams = (id: string) => ({ params: Promise.resolve({ id }) })

function post(body: unknown, raw = false) {
  return new NextRequest(
    'https://shop.test/api/shop/products/bear-annihilator/questions',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: raw ? (body as string) : JSON.stringify(body),
    },
  )
}

function patch(body: unknown) {
  return new NextRequest('https://shop.test/api/shop/questions/question-1', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  session.getServerSession.mockReset()
  rate.consumeRateLimit.mockReset()
  products.getStorefrontDesign.mockReset()
  questions.getShopQuestionPage.mockReset()
  questions.createShopQuestion.mockReset()
  questions.updateShopQuestion.mockReset()
  questions.deleteShopQuestion.mockReset()

  session.getServerSession.mockResolvedValue(null)
  rate.consumeRateLimit.mockResolvedValue(true)
  products.getStorefrontDesign.mockResolvedValue({ slug: 'bear-annihilator' })
  questions.getShopQuestionPage.mockResolvedValue({ questions: [], signedIn: false })
  questions.createShopQuestion.mockResolvedValue({
    ok: true,
    question: { id: 'question-1', body: 'Does this fit?', mine: true },
  })
  questions.updateShopQuestion.mockResolvedValue(true)
  questions.deleteShopQuestion.mockResolvedValue(true)
})

describe('GET /api/shop/products/[slug]/questions', () => {
  it('reads anonymously and sends no-store', async () => {
    const response = await GET(
      new NextRequest('https://shop.test/api/shop/products/bear-annihilator/questions'),
      params('bear-annihilator'),
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(questions.getShopQuestionPage).toHaveBeenCalledWith('bear-annihilator', null)
  })

  it('passes the session viewer for own hidden state', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    await GET(
      new NextRequest('https://shop.test/api/shop/products/bear-annihilator/questions'),
      params('bear-annihilator'),
    )

    expect(questions.getShopQuestionPage).toHaveBeenCalledWith('bear-annihilator', USER.id)
  })

  it('404s an unknown or archived design', async () => {
    products.getStorefrontDesign.mockResolvedValue(null)

    const response = await GET(
      new NextRequest('https://shop.test/api/shop/products/missing/questions'),
      params('missing'),
    )

    expect(response.status).toBe(404)
    expect(questions.getShopQuestionPage).not.toHaveBeenCalled()
  })
})

describe('POST /api/shop/products/[slug]/questions', () => {
  it('requires a session', async () => {
    const response = await POST(post({ body: 'Does this fit?' }), params('bear-annihilator'))
    expect(response.status).toBe(401)
    expect(questions.createShopQuestion).not.toHaveBeenCalled()
  })

  it('rate-limits the account before parsing the body', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    rate.consumeRateLimit.mockResolvedValue(false)

    const response = await POST(post({ body: 'Does this fit?' }), params('bear-annihilator'))

    expect(response.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'shop-questions',
      key: USER.id,
      windowSeconds: 3600,
      max: 5,
    })
    expect(questions.createShopQuestion).not.toHaveBeenCalled()
  })

  it('also applies the shared IP bucket', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    rate.consumeRateLimit
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false)

    const response = await POST(post({ body: 'Does this fit?' }), params('bear-annihilator'))

    expect(response.status).toBe(429)
    expect(rate.consumeRateLimit).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        bucket: 'shop-questions-ip',
        windowSeconds: 3600,
        max: 20,
      }),
    )
    expect(questions.createShopQuestion).not.toHaveBeenCalled()
  })

  it('rejects malformed JSON and empty or oversized questions', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    expect((await POST(post('{', true), params('bear-annihilator'))).status).toBe(400)
    expect((await POST(post({ body: '' }), params('bear-annihilator'))).status).toBe(400)
    expect((await POST(post({ body: '   ' }), params('bear-annihilator'))).status).toBe(400)
    expect(
      (await POST(post({ body: 'a'.repeat(601) }), params('bear-annihilator'))).status,
    ).toBe(400)
    expect(questions.createShopQuestion).not.toHaveBeenCalled()
  })

  it('blocks moderated text without storing it', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    const response = await POST(
      post({ body: 'what the shit' }),
      params('bear-annihilator'),
    )

    expect(response.status).toBe(422)
    expect(await response.json()).toMatchObject({ error: 'blocked' })
    expect(questions.createShopQuestion).not.toHaveBeenCalled()
  })

  it('creates the question from the session and trims the body', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    const response = await POST(
      post({ body: '  Does this fit?  ' }),
      params('bear-annihilator'),
    )

    expect(response.status).toBe(201)
    expect(questions.createShopQuestion).toHaveBeenCalledWith(
      'bear-annihilator',
      USER.id,
      { name: 'Asker', image: null },
      { body: 'Does this fit?' },
    )
  })

  it('returns a second open question as a conflict', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    questions.createShopQuestion.mockResolvedValue({
      ok: false,
      reason: 'already_open',
    })

    const response = await POST(post({ body: 'Again?' }), params('bear-annihilator'))

    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toEqual({ error: 'already_open' })
  })
})

describe('PATCH and DELETE /api/shop/questions/[id]', () => {
  it('requires a session', async () => {
    expect(
      (await PATCH(patch({ body: 'Updated?' }), questionParams('question-1'))).status,
    ).toBe(401)
    expect(
      (
        await DELETE(
          new NextRequest('https://shop.test/api/shop/questions/question-1'),
          questionParams('question-1'),
        )
      ).status,
    ).toBe(401)
  })

  it('edits only through the session user and re-moderates', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    questions.updateShopQuestion.mockResolvedValue(false)

    const response = await PATCH(
      patch({ body: '  Updated?  ' }),
      questionParams('question-1'),
    )

    expect(response.status).toBe(404)
    expect(questions.updateShopQuestion).toHaveBeenCalledWith('question-1', USER.id, {
      body: 'Updated?',
    })
  })

  it('rejects invalid bodies and blocked edits', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })

    expect(
      (await PATCH(patch({ body: '' }), questionParams('question-1'))).status,
    ).toBe(400)
    expect(
      (await PATCH(patch({ body: 'what the shit' }), questionParams('question-1'))).status,
    ).toBe(422)
    expect(questions.updateShopQuestion).not.toHaveBeenCalled()
  })

  it('deletes only through the session user and 404s foreign or malformed ids', async () => {
    session.getServerSession.mockResolvedValue({ user: USER })
    questions.deleteShopQuestion.mockResolvedValue(false)

    const missing = await DELETE(
      new NextRequest('https://shop.test/api/shop/questions/not-an-id'),
      questionParams('not-an-id'),
    )
    expect(missing.status).toBe(404)
    expect(questions.deleteShopQuestion).toHaveBeenCalledWith('not-an-id', USER.id)

    questions.deleteShopQuestion.mockResolvedValue(true)
    const ok = await DELETE(
      new NextRequest('https://shop.test/api/shop/questions/question-1'),
      questionParams('question-1'),
    )
    expect(ok.status).toBe(200)
    expect(ok.headers.get('cache-control')).toBe('no-store')
  })
})
