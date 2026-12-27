import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { canQuestionOpen } from '@/features/shop/questions'
import {
  SHOP_QUESTION_IP_RATE_LIMIT,
  SHOP_QUESTION_RATE_LIMIT,
  shopQuestionAnswerSchema,
  shopQuestionInputSchema,
} from '@/server/shop/questionSchema'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import {
  answerShopQuestion,
  countUnansweredPublishedQuestions,
  createShopQuestion,
  deleteShopQuestion,
  getAdminShopQuestionStatusCounts,
  getShopQuestionPage,
  hideShopQuestion,
  listAdminShopQuestions,
  softDeleteShopQuestion,
  unhideShopQuestion,
  updateShopQuestion,
} from '@/server/shop/questions'
import { getShopInboxCounts } from '@/server/shop/inbox'

const PRODUCT = 'bear-annihilator'
const OTHER_PRODUCT = 'bear-extinction'
const USER = '507f1f77bcf86cd799439011'
const OTHER_USER = '507f1f77bcf86cd799439012'
const AUTHOR = { name: 'Asker', image: null }

let mongo: MongoMemoryServer
let client: MongoClient

async function insertUser(id: string) {
  await database.db!.collection('user').insertOne({ _id: new ObjectId(id) })
}

async function ask(
  userId = USER,
  productId = PRODUCT,
  body = 'Does this fit true to size?',
) {
  return createShopQuestion(productId, userId, AUTHOR, { body })
}

async function insertPaidOrder(
  referenceId: string,
  overrides: Record<string, unknown> = {},
) {
  const now = new Date()
  await database.db!.collection('shop_orders').insertOne({
    referenceId,
    paypalOrderId: `paypal-${referenceId}`,
    paypalCaptureId: `capture-${referenceId}`,
    userId: null,
    items: [{ productId: PRODUCT, size: 'M', quantity: 1, unitPrice: 129 }],
    shipping: 25,
    total: 154,
    currency: 'ILS',
    status: 'paid',
    stockReserved: 1,
    holdExpiresAt: null,
    buyerEmail: 'buyer@example.test',
    shippingAddress: null,
    createdAt: now,
    paidAt: now,
    ...overrides,
  })
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('shop-questions-test')
}, 120_000)

beforeEach(async () => {
  await database.db!.collection('shop_product_questions').deleteMany({})
  await database.db!.collection('shop_orders').deleteMany({})
  await database.db!.collection('user').deleteMany({})
  await insertUser(USER)
  await insertUser(OTHER_USER)
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

describe('question schemas and pure rules', () => {
  it('opens a question only while published and unanswered', () => {
    expect(canQuestionOpen('published', false)).toBe(true)
    expect(canQuestionOpen('published', true)).toBe(false)
    expect(canQuestionOpen('hidden', false)).toBe(false)
    expect(canQuestionOpen('deleted', false)).toBe(false)
  })

  it('trims and bounds the question and answer text', () => {
    expect(shopQuestionInputSchema.parse({ body: '  Hi there  ' }).body).toBe('Hi there')
    expect(shopQuestionInputSchema.safeParse({ body: '' }).success).toBe(false)
    expect(shopQuestionInputSchema.safeParse({ body: '   ' }).success).toBe(false)
    expect(shopQuestionInputSchema.safeParse({ body: 'a'.repeat(600) }).success).toBe(true)
    expect(shopQuestionInputSchema.safeParse({ body: 'a'.repeat(601) }).success).toBe(false)
    expect(shopQuestionAnswerSchema.safeParse({ body: 'a'.repeat(1000) }).success).toBe(true)
    expect(shopQuestionAnswerSchema.safeParse({ body: 'a'.repeat(1001) }).success).toBe(false)
    expect(shopQuestionAnswerSchema.safeParse({ body: '' }).success).toBe(false)
  })

  it('uses the planned rate limits', () => {
    expect(SHOP_QUESTION_RATE_LIMIT).toEqual({ windowSeconds: 3600, max: 5 })
    expect(SHOP_QUESTION_IP_RATE_LIMIT).toEqual({ windowSeconds: 3600, max: 20 })
  })
})

describe('shop_product_questions repository', () => {
  it('creates a published question and lists it newest first without private fields', async () => {
    const first = await ask(USER, PRODUCT, 'First question?')
    expect(first.ok).toBe(true)
    const second = await ask(OTHER_USER, PRODUCT, 'Second question?')
    expect(second.ok).toBe(true)
    await ask(USER, OTHER_PRODUCT, 'Other design?')

    const page = await getShopQuestionPage(PRODUCT, USER)
    expect(page.signedIn).toBe(true)
    expect(page.questions.map((question) => question.body)).toEqual([
      'Second question?',
      'First question?',
    ])
    expect(page.questions[1].mine).toBe(true)
    expect(page.questions[0].mine).toBe(false)
    expect(page.questions[0].authorDeleted).toBe(false)
    expect(page.questions[0].answer).toBeNull()
    expect(page.questions[0]).not.toHaveProperty('userId')
    expect(page.questions[0]).not.toHaveProperty('email')

    const anonymous = await getShopQuestionPage(PRODUCT, null)
    expect(anonymous.signedIn).toBe(false)
    expect(anonymous.questions.every((question) => !question.mine)).toBe(true)
  })

  it('enforces one open question per account and product, including under a race', async () => {
    const results = await Promise.all([
      ask(USER, PRODUCT, 'One?'),
      ask(USER, PRODUCT, 'Two?'),
    ])
    expect(results.filter((result) => result.ok)).toHaveLength(1)
    expect(
      results.filter((result) => !result.ok && result.reason === 'already_open'),
    ).toHaveLength(1)

    const otherProduct = await ask(USER, OTHER_PRODUCT, 'Other?')
    expect(otherProduct.ok).toBe(true)

    const page = await getShopQuestionPage(PRODUCT, USER)
    const open = page.questions[0]
    expect(await answerShopQuestion(open.id, 'admin@example.test', 'Yes')).toBe('answered')

    const again = await ask(USER, PRODUCT, 'Follow up?')
    expect(again.ok).toBe(true)
  })

  it('lets the author edit a published question and clears the old answer', async () => {
    const created = await ask(USER, PRODUCT, 'Old text?')
    if (!created.ok) throw new Error('create failed')
    await answerShopQuestion(created.question.id, 'admin@example.test', 'Old reply')

    const updated = await updateShopQuestion(created.question.id, USER, {
      body: 'New text?',
    })
    expect(updated).toBe(true)

    const row = await database
      .db!.collection('shop_product_questions')
      .findOne({ _id: new ObjectId(created.question.id) })
    expect(row?.body).toBe('New text?')
    expect(row?.answer).toBeNull()
    expect(row?.open).toBe(true)
    expect(row?.editedAt).toBeInstanceOf(Date)
    expect(row?.hiddenBy).toBeNull()

    const page = await getShopQuestionPage(PRODUCT, USER)
    expect(page.questions[0].body).toBe('New text?')
    expect(page.questions[0].answer).toBeNull()

    expect(
      await updateShopQuestion(created.question.id, OTHER_USER, { body: 'Foreign' }),
    ).toBe(false)
    expect(await updateShopQuestion('not-an-id', USER, { body: 'Bad' })).toBe(false)
  })

  it('lets the author delete their own question and clears its text', async () => {
    const created = await ask(USER, PRODUCT, 'To delete?')
    if (!created.ok) throw new Error('create failed')
    await answerShopQuestion(created.question.id, 'admin@example.test', 'Reply')

    expect(await deleteShopQuestion(created.question.id, OTHER_USER)).toBe(false)
    expect(await deleteShopQuestion(created.question.id, USER)).toBe(true)
    expect(await deleteShopQuestion(created.question.id, USER)).toBe(false)

    const row = await database
      .db!.collection('shop_product_questions')
      .findOne({ _id: new ObjectId(created.question.id) })
    expect(row?.status).toBe('deleted')
    expect(row?.body).toBe('')
    expect(row?.answer).toBeNull()
    expect(row?.open).toBe(false)

    const page = await getShopQuestionPage(PRODUCT, USER)
    expect(page.questions).toHaveLength(0)
  })

  it('lets an admin answer once and then edit the answer', async () => {
    const created = await ask(USER)
    if (!created.ok) throw new Error('create failed')
    const id = created.question.id

    expect(await answerShopQuestion(id, 'admin@example.test', 'Yes, size up.')).toBe(
      'answered',
    )
    const answered = await database
      .db!.collection('shop_product_questions')
      .findOne({ _id: new ObjectId(id) })
    expect(answered?.answer?.body).toBe('Yes, size up.')
    expect(answered?.answer?.answeredBy).toBe('admin@example.test')
    expect(answered?.answer?.editedAt).toBeNull()
    expect(answered?.open).toBe(false)

    expect(await answerShopQuestion(id, 'second@example.test', 'Updated reply.')).toBe(
      'edited',
    )
    const edited = await database
      .db!.collection('shop_product_questions')
      .findOne({ _id: new ObjectId(id) })
    expect(edited?.answer?.body).toBe('Updated reply.')
    expect(edited?.answer?.answeredBy).toBe('admin@example.test')
    expect(edited?.answer?.editedAt).toBeInstanceOf(Date)
    expect(edited?.answer?.answeredAt).toEqual(answered?.answer?.answeredAt)

    expect(await answerShopQuestion('missing', 'admin@example.test', 'x')).toBe(
      'not_found',
    )
    await softDeleteShopQuestion(id)
    expect(await answerShopQuestion(id, 'admin@example.test', 'late')).toBe('not_found')
  })

  it('hides, unhides and soft-deletes questions with the right visibility', async () => {
    const created = await ask(USER, PRODUCT, 'Visible?')
    if (!created.ok) throw new Error('create failed')
    const id = created.question.id
    await answerShopQuestion(id, 'admin@example.test', 'Reply')

    expect(await hideShopQuestion(id, 'admin@example.test', 'spam')).toBe(true)
    expect(await hideShopQuestion(id, 'admin@example.test', 'again')).toBe(false)

    const anonymous = await getShopQuestionPage(PRODUCT, null)
    expect(anonymous.questions).toHaveLength(0)
    const otherViewer = await getShopQuestionPage(PRODUCT, OTHER_USER)
    expect(otherViewer.questions).toHaveLength(0)
    const ownViewer = await getShopQuestionPage(PRODUCT, USER)
    expect(ownViewer.questions).toHaveLength(1)
    expect(ownViewer.questions[0].hidden).toBe(true)
    expect(ownViewer.questions[0].body).toBe('Visible?')
    expect(ownViewer.questions[0].answer?.body).toBe('Reply')
    expect(await updateShopQuestion(id, USER, { body: 'hidden edit' })).toBe(false)

    // Another open question exists, so restoring the old one stays closed.
    expect((await ask(USER, PRODUCT, 'Second open?')).ok).toBe(true)
    expect(await unhideShopQuestion(id)).toBe(true)
    expect(await unhideShopQuestion(id)).toBe(false)
    const restored = await database
      .db!.collection('shop_product_questions')
      .findOne({ _id: new ObjectId(id) })
    expect(restored?.status).toBe('published')
    expect(restored?.open).toBe(false)
    expect(restored?.hiddenBy).toBeNull()
    expect(restored?.hiddenReason).toBeNull()

    expect(await softDeleteShopQuestion(id)).toBe(true)
    expect(await softDeleteShopQuestion(id)).toBe(false)
    const deleted = await database
      .db!.collection('shop_product_questions')
      .findOne({ _id: new ObjectId(id) })
    expect(deleted?.status).toBe('deleted')
    expect(deleted?.body).toBe('')
    expect(deleted?.answer).toBeNull()
  })

  it('reopens an unanswered question on unhide when no other question is open', async () => {
    const created = await ask(USER)
    if (!created.ok) throw new Error('create failed')
    await hideShopQuestion(created.question.id, null, '')
    expect(await unhideShopQuestion(created.question.id)).toBe(true)
    const row = await database
      .db!.collection('shop_product_questions')
      .findOne({ _id: new ObjectId(created.question.id) })
    expect(row?.status).toBe('published')
    expect(row?.open).toBe(true)
  })

  it('marks questions from a deleted account without losing the posted name', async () => {
    await ask(USER, PRODUCT, 'Still here?')
    await database.db!.collection('user').deleteOne({ _id: new ObjectId(USER) })

    const page = await getShopQuestionPage(PRODUCT, OTHER_USER)
    expect(page.questions[0].userName).toBe('Asker')
    expect(page.questions[0].authorDeleted).toBe(true)
  })

  it('lists and counts questions for the admin with filters and search', async () => {
    const first = await ask(USER, PRODUCT, 'About sizing?')
    if (!first.ok) throw new Error('create failed')
    await answerShopQuestion(first.question.id, 'admin@example.test', 'Fits true to size.')
    const second = await ask(OTHER_USER, OTHER_PRODUCT, 'Shipping time?')
    if (!second.ok) throw new Error('create failed')
    await hideShopQuestion(second.question.id, 'admin@example.test', '')
    await ask(OTHER_USER, PRODUCT, 'Can I return it?')

    expect(await getAdminShopQuestionStatusCounts()).toEqual({
      published: 2,
      hidden: 1,
      deleted: 0,
    })

    const all = await listAdminShopQuestions(null)
    expect(all.total).toBe(3)

    const hidden = await listAdminShopQuestions('hidden')
    expect(hidden.questions.map((question) => question.id)).toEqual([second.question.id])

    const byProduct = await listAdminShopQuestions(null, { productId: OTHER_PRODUCT })
    expect(byProduct.total).toBe(1)

    const byAnswer = await listAdminShopQuestions(null, { query: 'true to size' })
    expect(byAnswer.total).toBe(1)
    expect(byAnswer.questions[0].answer?.body).toBe('Fits true to size.')
    expect(byAnswer.questions[0].answer?.answeredBy).toBe('admin@example.test')

    const byProductName = await listAdminShopQuestions(null, {
      query: 'extinction',
      queryProductIds: [OTHER_PRODUCT],
    })
    expect(byProductName.total).toBe(1)

    const paged = await listAdminShopQuestions(null, { pageSize: 1, page: 2 })
    expect(paged.page).toBe(2)
    expect(paged.total).toBe(3)
    expect(paged.questions).toHaveLength(1)

    expect(await countUnansweredPublishedQuestions()).toBe(1)
  })
})

describe('admin inbox counts', () => {
  it('returns zeros for an empty shop', async () => {
    expect(await getShopInboxCounts()).toEqual({
      unansweredQuestions: 0,
      stalePaidOrders: 0,
      cancellationNotices: 0,
      missingReceipts: 0,
    })
  })

  it('counts only published questions without a reply', async () => {
    const first = await ask(USER, PRODUCT, 'Unanswered?')
    if (!first.ok) throw new Error('create failed')
    const second = await ask(OTHER_USER, PRODUCT, 'Answered?')
    if (!second.ok) throw new Error('create failed')
    await answerShopQuestion(second.question.id, 'admin@example.test', 'Yes')
    const third = await ask(USER, OTHER_PRODUCT, 'Hidden?')
    if (!third.ok) throw new Error('create failed')
    await hideShopQuestion(third.question.id, 'admin@example.test', '')

    expect((await getShopInboxCounts()).unansweredQuestions).toBe(1)
    expect(await countUnansweredPublishedQuestions()).toBe(1)
  })

  it('counts unpaid-age boundaries and ignores fulfilled, packed or unpaid orders', async () => {
    const now = Date.UTC(2026, 11, 25, 12, 0, 0)
    const day = 24 * 60 * 60 * 1000
    await insertPaidOrder('exact-day', { paidAt: new Date(now - day) })
    await insertPaidOrder('younger', { paidAt: new Date(now - day + 1) })
    await insertPaidOrder('packed', {
      paidAt: new Date(now - day),
      fulfillmentStatus: 'packed',
    })
    await insertPaidOrder('shipped', {
      paidAt: new Date(now - day),
      fulfillmentStatus: 'shipped',
    })
    await insertPaidOrder('unpaid', { status: 'created', paidAt: null, fulfillmentStatus: undefined })
    await insertPaidOrder('legacy', { paidAt: new Date(now - day) })
    await database
      .db!.collection('shop_orders')
      .updateOne({ referenceId: 'legacy' }, { $unset: { fulfillmentStatus: '' } })

    const counts = await getShopInboxCounts(now)
    expect(counts.stalePaidOrders).toBe(2)
  })

  it('counts cancellation notices only on paid orders not fully refunded', async () => {
    const notice = {
      receivedAt: new Date(),
      name: 'Buyer',
      idNumber: '123456789',
      reason: null,
      locale: 'he',
    }
    await insertPaidOrder('notice-open', { cancellationRequests: [notice] })
    await insertPaidOrder('notice-partial', {
      cancellationRequests: [notice],
      refunds: [
        {
          refundId: 're-1',
          status: 'COMPLETED',
          amount: 20,
          currency: 'ILS',
          requestId: 'request-1',
          refundedAt: new Date(),
          byEmail: null,
        },
      ],
    })
    await insertPaidOrder('notice-refunded', {
      cancellationRequests: [notice],
      refundId: 're-full',
      refundAmount: 154,
    })
    await insertPaidOrder('notice-unpaid', {
      status: 'created',
      cancellationRequests: [notice],
    })

    expect((await getShopInboxCounts()).cancellationNotices).toBe(2)
  })

  it('counts paid orders with no accepted buyer receipt', async () => {
    await insertPaidOrder('no-receipt')
    await insertPaidOrder('null-receipt', { receiptNotifiedAt: null })
    await insertPaidOrder('sent-receipt', { receiptNotifiedAt: new Date() })
    await insertPaidOrder('unpaid-no-receipt', { status: 'created' })

    expect((await getShopInboxCounts()).missingReceipts).toBe(2)
  })
})
