import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'
import {
  isReviewableShopOrder,
  shopStarFills,
  summarizeShopRatings,
} from '@/features/shop/reviews'
import {
  reviewTextForModeration,
  shopReviewInputSchema,
} from '@/server/shop/reviewSchema'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import {
  createShopReview,
  deleteShopReview,
  getShopReviewPage,
  getShopReviewSummaries,
  hasOwnShopReview,
  hideShopReview,
  hideShopReviewsForOrder,
  listAdminShopReviews,
  softDeleteShopReview,
  unhideShopReview,
  updateShopReview,
  voteShopReview,
} from '@/server/shop/reviews'
import { findReviewableShopOrder } from '@/server/shop/repo'

const PRODUCT = 'bear-annihilator'
const OTHER_PRODUCT = 'bear-extinction'
const USER = '507f1f77bcf86cd799439011'
const OTHER_USER = '507f1f77bcf86cd799439012'

let mongo: MongoMemoryServer
let client: MongoClient

async function insertImage(id: string) {
  await database.db!.collection('shop_product_images').insertOne({
    _id: new ObjectId(id),
    data: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
    contentType: 'image/png',
    filename: 'photo.png',
    createdAt: new Date(),
  })
}

async function insertPaidOrder(
  referenceId: string,
  userId: string | null,
  productId = PRODUCT,
  refundId: string | null = null,
) {
  const now = new Date()
  await database.db!.collection('shop_orders').insertOne({
    referenceId,
    paypalOrderId: `paypal-${referenceId}`,
    paypalCaptureId: `capture-${referenceId}`,
    userId,
    items: [{ productId, size: 'M', quantity: 1, unitPrice: 129 }],
    shipping: 25,
    total: 154,
    currency: 'ILS',
    status: 'paid',
    stockReserved: 1,
    holdExpiresAt: null,
    ...(refundId ? { refundId } : {}),
    buyerEmail: 'buyer@example.test',
    shippingAddress: null,
    createdAt: now,
    paidAt: now,
  })
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('shop-reviews-test')
}, 120_000)

beforeEach(async () => {
  await database.db!.collection('shop_reviews').deleteMany({})
  await database.db!.collection('shop_review_votes').deleteMany({})
  await database.db!.collection('shop_product_images').deleteMany({})
  await database.db!.collection('shop_orders').deleteMany({})
  await database.db!.collection('user').deleteMany({})
  await database.db!.collection('user').insertOne({ _id: new ObjectId(USER) })
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

describe('review aggregates', () => {
  it('rounds the average once and keeps the whole distribution', () => {
    const summary = summarizeShopRatings({ '1': 1, '3': 1, '5': 2 })
    expect(summary.count).toBe(4)
    expect(summary.average).toBe(3.5)
    expect(summary.distribution).toEqual({ '1': 1, '2': 0, '3': 1, '4': 0, '5': 2 })
  })

  it('returns a zero aggregate for no reviews and clamps bad counts', () => {
    expect(summarizeShopRatings({})).toEqual({
      average: 0,
      count: 0,
      distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
    })
    expect(summarizeShopRatings({ '5': -2, '4': -1 }).count).toBe(0)
  })

  it('group-reads summaries for several products', async () => {
    await insertPaidOrder('order-a', USER)
    await insertPaidOrder('order-b', OTHER_USER)
    await createShopReview(PRODUCT, USER, 'order-a', { name: 'A', image: null }, {
      rating: 5,
      title: '',
      body: '',
      photos: [],
    })
    await createShopReview(
      OTHER_PRODUCT,
      OTHER_USER,
      'order-b',
      { name: 'B', image: null },
      { rating: 2, title: '', body: '', photos: [] },
    )

    const summaries = await getShopReviewSummaries([PRODUCT, OTHER_PRODUCT, 'missing'])
    expect(summaries.get(PRODUCT)?.average).toBe(5)
    expect(summaries.get(OTHER_PRODUCT)?.average).toBe(2)
    expect(summaries.get('missing')?.count).toBe(0)
  })
})

describe('star fills', () => {
  it('draws a half star at a 3.5 average instead of a fourth full star', () => {
    expect(shopStarFills(3.5)).toEqual([2, 2, 2, 1, 0])
    expect(shopStarFills(4.5)).toEqual([2, 2, 2, 2, 1])
    expect(shopStarFills(4)).toEqual([2, 2, 2, 2, 0])
    expect(shopStarFills(5)).toEqual([2, 2, 2, 2, 2])
  })

  it('rounds to the nearest half and clamps at both ends', () => {
    expect(shopStarFills(0)).toEqual([0, 0, 0, 0, 0])
    expect(shopStarFills(-1)).toEqual([0, 0, 0, 0, 0])
    expect(shopStarFills(Number.NaN)).toEqual([0, 0, 0, 0, 0])
    expect(shopStarFills(3.24)).toEqual([2, 2, 2, 0, 0])
    expect(shopStarFills(3.26)).toEqual([2, 2, 2, 1, 0])
    expect(shopStarFills(7)).toEqual([2, 2, 2, 2, 2])
  })
})

describe('purchase eligibility', () => {
  it('accepts only a paid, unrefunded order for the same buyer and design', () => {
    const base = {
      userId: USER,
      status: 'paid',
      items: [{ productId: PRODUCT }],
    }
    expect(isReviewableShopOrder(base, USER, PRODUCT)).toBe(true)
    expect(isReviewableShopOrder({ ...base, status: 'created' }, USER, PRODUCT)).toBe(false)
    expect(isReviewableShopOrder({ ...base, refundId: 'refund-1' }, USER, PRODUCT)).toBe(false)
    expect(isReviewableShopOrder({ ...base, userId: null }, USER, PRODUCT)).toBe(false)
    expect(isReviewableShopOrder(base, OTHER_USER, PRODUCT)).toBe(false)
    expect(isReviewableShopOrder(base, USER, OTHER_PRODUCT)).toBe(false)
  })

  it('finds the paid order only while it is unrefunded', async () => {
    await insertPaidOrder('order-a', USER)
    expect(await findReviewableShopOrder(USER, PRODUCT)).toEqual({
      referenceId: 'order-a',
    })

    await database.db!.collection('shop_orders').updateOne(
      { referenceId: 'order-a' },
      { $set: { refundId: 'refund-1' } },
    )
    expect(await findReviewableShopOrder(USER, PRODUCT)).toBeNull()
  })
})

describe('review repository', () => {
  it('creates one review, rejects a duplicate and exposes eligibility', async () => {
    await insertPaidOrder('order-a', USER)
    const created = await createShopReview(
      PRODUCT,
      USER,
      'order-a',
      { name: 'Reviewer', image: null },
      { rating: 5, title: 'Great', body: 'Fits well.', photos: [] },
    )
    expect(created.ok).toBe(true)

    const page = await getShopReviewPage(PRODUCT, USER)
    expect(page.eligible).toBe(true)
    expect(page.signedIn).toBe(true)
    expect(page.ownReview?.title).toBe('Great')
    expect(page.summary.count).toBe(1)
    expect(page.reviews).toHaveLength(1)
    expect(page.reviews[0].photos).toEqual([])

    const duplicate = await createShopReview(
      PRODUCT,
      USER,
      'order-a',
      { name: 'Reviewer', image: null },
      { rating: 1, title: '', body: '', photos: [] },
    )
    expect(duplicate).toEqual({ ok: false, reason: 'already_reviewed' })
  })

  it('keeps review photos and clears them when the review is deleted', async () => {
    await insertPaidOrder('order-a', USER)
    const imageId = 'b'.repeat(24)
    const photo = `/api/shop/images/${imageId}`
    await insertImage(imageId)
    const created = await createShopReview(
      PRODUCT,
      USER,
      'order-a',
      { name: 'Reviewer', image: null },
      { rating: 5, title: '', body: '', photos: [photo] },
    )
    if (!created.ok) throw new Error('review was not created')

    expect((await getShopReviewPage(PRODUCT, USER)).ownReview?.photos).toEqual([photo])
    expect(
      (await listAdminShopReviews(null, { productId: PRODUCT })).reviews[0].photos,
    ).toEqual([photo])
    expect(await deleteShopReview(created.review.id, USER)).toBe(true)
    const doc = await database.db!
      .collection('shop_reviews')
      .findOne({ _id: new ObjectId(created.review.id) })
    expect(doc?.photos).toEqual([])
    expect(
      await database.db!.collection('shop_product_images').findOne({
        _id: new ObjectId(imageId),
      }),
    ).toBeNull()
  })

  it('keeps a photo another review still uses, then frees it with the last one', async () => {
    const imageId = 'd'.repeat(24)
    const photo = `/api/shop/images/${imageId}`
    await insertImage(imageId)
    await insertPaidOrder('order-a', USER)
    await insertPaidOrder('order-b', OTHER_USER, OTHER_PRODUCT)
    const first = await createShopReview(
      PRODUCT,
      USER,
      'order-a',
      { name: 'Reviewer', image: null },
      { rating: 5, title: '', body: '', photos: [photo] },
    )
    const second = await createShopReview(
      OTHER_PRODUCT,
      OTHER_USER,
      'order-b',
      { name: 'Other', image: null },
      { rating: 4, title: '', body: '', photos: [photo] },
    )
    if (!first.ok || !second.ok) throw new Error('review was not created')

    expect(await deleteShopReview(first.review.id, USER)).toBe(true)
    expect(
      await database.db!.collection('shop_product_images').findOne({
        _id: new ObjectId(imageId),
      }),
    ).not.toBeNull()

    expect(await softDeleteShopReview(second.review.id, 'admin@example.test')).toBe(true)
    expect(
      await database.db!.collection('shop_product_images').findOne({
        _id: new ObjectId(imageId),
      }),
    ).toBeNull()
  })

  it('reports whether the caller has a live review, including after delete and revive', async () => {
    await insertPaidOrder('order-a', USER)
    expect(await hasOwnShopReview(PRODUCT, USER)).toBe(false)
    expect(await hasOwnShopReview(PRODUCT, '')).toBe(false)

    const created = await createShopReview(
      PRODUCT,
      USER,
      'order-a',
      { name: 'Reviewer', image: null },
      { rating: 4, title: '', body: 'Good.', photos: [] },
    )
    if (!created.ok) throw new Error('review was not created')
    expect(await hasOwnShopReview(PRODUCT, USER)).toBe(true)
    expect(await hasOwnShopReview(PRODUCT, OTHER_USER)).toBe(false)
    expect(await hasOwnShopReview(OTHER_PRODUCT, USER)).toBe(false)

    expect(await deleteShopReview(created.review.id, USER)).toBe(true)
    expect(await hasOwnShopReview(PRODUCT, USER)).toBe(false)

    const revived = await createShopReview(
      PRODUCT,
      USER,
      'order-a',
      { name: 'Reviewer', image: null },
      { rating: 5, title: 'Back', body: 'Back again.', photos: [] },
    )
    expect(revived.ok).toBe(true)
    expect(await hasOwnShopReview(PRODUCT, USER)).toBe(true)
  })

  it('releases a removed photo during an edit, keeping it while another review uses it', async () => {
    const imageId = 'c'.repeat(24)
    const photo = `/api/shop/images/${imageId}`
    await insertImage(imageId)
    await insertPaidOrder('order-a', USER)
    await insertPaidOrder('order-b', OTHER_USER, OTHER_PRODUCT)
    const first = await createShopReview(
      PRODUCT,
      USER,
      'order-a',
      { name: 'Reviewer', image: null },
      { rating: 5, title: '', body: '', photos: [photo] },
    )
    const second = await createShopReview(
      OTHER_PRODUCT,
      OTHER_USER,
      'order-b',
      { name: 'Other', image: null },
      { rating: 4, title: '', body: '', photos: [photo] },
    )
    if (!first.ok || !second.ok) throw new Error('review was not created')

    expect(
      await updateShopReview(first.review.id, USER, {
        rating: 5,
        title: 'Edited',
        body: 'No photo now.',
        photos: [],
      }),
    ).toBe(true)
    expect(
      await database.db!.collection('shop_product_images').findOne({
        _id: new ObjectId(imageId),
      }),
    ).not.toBeNull()

    expect(
      await updateShopReview(second.review.id, OTHER_USER, {
        rating: 4,
        title: '',
        body: 'Removed too.',
        photos: [],
      }),
    ).toBe(true)
    expect(
      await database.db!.collection('shop_product_images').findOne({
        _id: new ObjectId(imageId),
      }),
    ).toBeNull()

    expect(
      await updateShopReview('not-an-id', USER, {
        rating: 4,
        title: '',
        body: '',
        photos: [],
      }),
    ).toBe(false)
  })

  it('lets a buyer delete and then submit a new review', async () => {
    await insertPaidOrder('order-a', USER)
    const created = await createShopReview(
      PRODUCT,
      USER,
      'order-a',
      { name: 'Reviewer', image: null },
      { rating: 4, title: '', body: 'Good.', photos: [] },
    )
    if (!created.ok) throw new Error('review was not created')

    expect(await deleteShopReview(created.review.id, USER)).toBe(true)
    expect((await getShopReviewPage(PRODUCT, USER)).ownReview).toBeNull()
    expect((await getShopReviewPage(PRODUCT, USER)).summary.count).toBe(0)

    const again = await createShopReview(
      PRODUCT,
      USER,
      'order-a',
      { name: 'Reviewer', image: null },
      { rating: 2, title: '', body: 'Changed my mind.', photos: [] },
    )
    expect(again.ok).toBe(true)
    expect((await getShopReviewPage(PRODUCT, USER)).summary.count).toBe(1)
  })

  it('edits only the owner review and re-moderates at the route layer', async () => {
    await insertPaidOrder('order-a', USER)
    const created = await createShopReview(
      PRODUCT,
      USER,
      'order-a',
      { name: 'Reviewer', image: null },
      { rating: 3, title: '', body: 'Okay.', photos: [] },
    )
    if (!created.ok) throw new Error('review was not created')

    expect(
      await updateShopReview(created.review.id, USER, {
        rating: 5,
        title: 'Updated',
        body: 'Better after a wash.',
        photos: [],
      }),
    ).toBe(true)
    expect(
      await updateShopReview(created.review.id, OTHER_USER, {
        rating: 1,
        title: '',
        body: 'Not mine.',
        photos: [],
      }),
    ).toBe(false)
    expect((await getShopReviewPage(PRODUCT, USER)).summary.average).toBe(5)
  })

  it('hides reviews for a refunded order and excludes them from public reads', async () => {
    await insertPaidOrder('order-a', USER)
    const created = await createShopReview(
      PRODUCT,
      USER,
      'order-a',
      { name: 'Reviewer', image: null },
      { rating: 5, title: '', body: '', photos: [] },
    )
    if (!created.ok) throw new Error('review was not created')

    expect(await hideShopReviewsForOrder('order-a')).toBe(1)
    const page = await getShopReviewPage(PRODUCT, USER)
    expect(page.summary.count).toBe(0)
    expect(page.reviews).toHaveLength(0)
    expect(page.ownReview?.hidden).toBe(true)
    // Refund hiding is final; an admin restore cannot put it back in the shop.
    if (!created.ok) throw new Error('review was not created')
    expect(await unhideShopReview(created.review.id)).toBe(false)

    // A repeat refund reconciliation is idempotent.
    expect(await hideShopReviewsForOrder('order-a')).toBe(0)
  })

  it('supports admin hide, unhide and soft delete', async () => {
    await insertPaidOrder('order-a', USER)
    const created = await createShopReview(
      PRODUCT,
      USER,
      'order-a',
      { name: 'Reviewer', image: null },
      { rating: 4, title: 'Nice', body: 'Print is sharp.', photos: [] },
    )
    if (!created.ok) throw new Error('review was not created')

    expect(await hideShopReview(created.review.id, 'admin@example.test', 'spam')).toBe(true)
    expect((await getShopReviewPage(PRODUCT, null)).summary.count).toBe(0)
    expect((await listAdminShopReviews('hidden')).reviews[0]).toMatchObject({
      title: 'Nice',
      hiddenBy: 'admin@example.test',
      hiddenReason: 'spam',
    })

    expect(await unhideShopReview(created.review.id)).toBe(true)
    expect((await getShopReviewPage(PRODUCT, null)).summary.count).toBe(1)

    expect(await softDeleteShopReview(created.review.id, 'admin@example.test')).toBe(true)
    expect((await getShopReviewPage(PRODUCT, null)).summary.count).toBe(0)
    expect((await listAdminShopReviews('deleted')).reviews[0]).toMatchObject({
      title: '',
      body: '',
    })
  })

  it('filters the admin list to reviews that carry photos', async () => {
    const photo = `/api/shop/images/${'e'.repeat(24)}`
    await insertPaidOrder('order-a', USER)
    await insertPaidOrder('order-b', OTHER_USER, OTHER_PRODUCT)
    const withPhoto = await createShopReview(
      PRODUCT,
      USER,
      'order-a',
      { name: 'Reviewer', image: null },
      { rating: 5, title: '', body: '', photos: [photo] },
    )
    const withoutPhoto = await createShopReview(
      OTHER_PRODUCT,
      OTHER_USER,
      'order-b',
      { name: 'Other', image: null },
      { rating: 4, title: '', body: '', photos: [] },
    )
    if (!withPhoto.ok || !withoutPhoto.ok) throw new Error('review was not created')

    const filtered = await listAdminShopReviews(null, { hasPhotos: true })
    expect(filtered.total).toBe(1)
    expect(filtered.reviews[0].productId).toBe(PRODUCT)

    expect((await listAdminShopReviews(null)).total).toBe(2)
  })

  it('searches the admin list by review text, buyer and matched design', async () => {
    const seed = async (
      productId: string,
      referenceId: string,
      name: string,
      title: string,
      body: string,
    ) => {
      const created = await createShopReview(
        productId,
        new ObjectId().toHexString(),
        referenceId,
        { name, image: null },
        { rating: 5, title, body, photos: [] },
      )
      if (!created.ok) throw new Error('review was not created')
    }
    await seed(PRODUCT, 'order-a', 'Dana Levi', 'Great fit', 'Soft cotton')
    await seed(OTHER_PRODUCT, 'order-b', 'Omer Cohen', 'Warm shirt', 'Nice print')

    const byBody = await listAdminShopReviews(null, { query: 'cotton' })
    expect(byBody.total).toBe(1)
    expect(byBody.reviews[0].productId).toBe(PRODUCT)

    const byBuyer = await listAdminShopReviews(null, { query: 'OMER' })
    expect(byBuyer.total).toBe(1)
    expect(byBuyer.reviews[0].title).toBe('Warm shirt')

    const byDesign = await listAdminShopReviews(null, {
      query: 'bear',
      queryProductIds: [OTHER_PRODUCT],
    })
    expect(byDesign.total).toBe(1)
    expect(byDesign.reviews[0].productId).toBe(OTHER_PRODUCT)

    // A regex character is a literal, so no query matches every review.
    const escaped = await listAdminShopReviews(null, { query: '.*' })
    expect(escaped.total).toBe(0)
    expect((await listAdminShopReviews(null, { query: '   ' })).total).toBe(2)
  })

  it('paginates and filters the admin list by design', async () => {
    const seed = async (productId: string, count: number) => {
      for (let index = 0; index < count; index += 1) {
        const userId = new ObjectId().toHexString()
        const created = await createShopReview(
          productId,
          userId,
          `order-${productId}-${index}`,
          { name: 'Reviewer', image: null },
          { rating: 5, title: '', body: '', photos: [] },
        )
        if (!created.ok) throw new Error('review was not created')
      }
    }
    await seed(PRODUCT, 3)
    await seed(OTHER_PRODUCT, 2)

    const filtered = await listAdminShopReviews(null, {
      productId: OTHER_PRODUCT,
      page: 1,
      pageSize: 1,
    })
    expect(filtered.total).toBe(2)
    expect(filtered.reviews).toHaveLength(1)
    expect(filtered.reviews[0].productId).toBe(OTHER_PRODUCT)

    const secondPage = await listAdminShopReviews(null, {
      productId: OTHER_PRODUCT,
      page: 2,
      pageSize: 1,
    })
    expect(secondPage.reviews).toHaveLength(1)
    expect(secondPage.reviews[0].id).not.toBe(filtered.reviews[0].id)

    const all = await listAdminShopReviews(null, { page: 1, pageSize: 2 })
    expect(all.total).toBe(5)
    expect(all.reviews).toHaveLength(2)

    // A stale page number clamps to the last real page instead of going empty.
    const clamped = await listAdminShopReviews(null, { page: 99, pageSize: 2 })
    expect(clamped.page).toBe(3)
    expect(clamped.reviews).toHaveLength(1)
  })
})

describe('review likes and dislikes', () => {
  async function seedReview(userId: string, name: string) {
    const created = await createShopReview(
      PRODUCT,
      userId,
      `order-${userId}`,
      { name, image: null },
      { rating: 5, title: 'Nice', body: 'Soft cotton', photos: [] },
    )
    if (!created.ok) throw new Error('review was not created')
    return created.review.id
  }

  it('toggles one vote per reader and keeps the counts in sync', async () => {
    const reviewId = await seedReview(USER, 'Dana')

    const liked = await voteShopReview(reviewId, 'anon:reader-1', 'like')
    expect(liked).toEqual({ ok: true, likes: 1, dislikes: 0, viewerVote: 'like' })

    const switched = await voteShopReview(reviewId, 'anon:reader-1', 'dislike')
    expect(switched).toEqual({ ok: true, likes: 0, dislikes: 1, viewerVote: 'dislike' })

    const cleared = await voteShopReview(reviewId, 'anon:reader-1', null)
    expect(cleared).toEqual({ ok: true, likes: 0, dislikes: 0, viewerVote: null })

    // A second reader adds an independent vote.
    await voteShopReview(reviewId, 'anon:reader-1', 'like')
    const second = await voteShopReview(reviewId, 'user:reader-2', 'like')
    expect(second).toEqual({ ok: true, likes: 2, dislikes: 0, viewerVote: 'like' })

    const page = await getShopReviewPage(PRODUCT, null, 'anon:reader-1')
    expect(page.reviews[0].likes).toBe(2)
    expect(page.reviews[0].viewerVote).toBe('like')
  })

  it('filters and sorts the admin list by likes and dislikes', async () => {
    const likedReview = await seedReview(USER, 'Dana')
    const dislikedReview = await seedReview(OTHER_USER, 'Omer')
    for (const voter of ['a', 'b', 'c']) {
      await voteShopReview(likedReview, `anon:${voter}-voter`, 'like')
    }
    await voteShopReview(dislikedReview, 'anon:d-voter', 'dislike')
    await voteShopReview(dislikedReview, 'anon:e-voter', 'dislike')

    const withLikes = await listAdminShopReviews(null, { hasLikes: true })
    expect(withLikes.reviews.map((review) => review.id)).toEqual([likedReview])
    expect(withLikes.reviews[0].likes).toBe(3)

    const withDislikes = await listAdminShopReviews(null, { hasDislikes: true })
    expect(withDislikes.reviews.map((review) => review.id)).toEqual([dislikedReview])
    expect(withDislikes.reviews[0].dislikes).toBe(2)

    const sorted = await listAdminShopReviews(null, { sort: 'dislikes' })
    expect(sorted.reviews[0].id).toBe(dislikedReview)
  })

  it('filters the admin list by exact star rating and ignores out-of-range values', async () => {
    const fiveStar = await seedReview(USER, 'Dana')
    const threeStar = await createShopReview(
      PRODUCT,
      OTHER_USER,
      'order-other-3',
      { name: 'Omer', image: null },
      { rating: 3, title: 'Okay', body: 'Decent cotton', photos: [] },
    )
    if (!threeStar.ok) throw new Error('review was not created')

    const onlyThree = await listAdminShopReviews(null, { rating: 3 })
    expect(onlyThree.reviews.map((review) => review.id)).toEqual([threeStar.review.id])
    expect(onlyThree.reviews[0].rating).toBe(3)

    const onlyFive = await listAdminShopReviews(null, { rating: 5 })
    expect(onlyFive.reviews.map((review) => review.id)).toEqual([fiveStar])

    // An invalid star value does not hide the list.
    const all = await listAdminShopReviews(null, { rating: 7 })
    expect(all.total).toBe(2)
  })

  it('drops votes when a review is deleted, revived or soft-deleted', async () => {
    const reviewId = await seedReview(USER, 'Dana')
    const votes = () =>
      database.db!.collection('shop_review_votes').countDocuments({ reviewId })

    await voteShopReview(reviewId, 'anon:a', 'like')
    await voteShopReview(reviewId, 'anon:b', 'dislike')
    expect(await votes()).toBe(2)

    expect(await deleteShopReview(reviewId, USER)).toBe(true)
    expect(await votes()).toBe(0)

    // Stale votes left on a deleted row cannot carry over to the revived review.
    await database.db!.collection('shop_review_votes').insertOne({
      reviewId,
      voterKey: 'anon:stale',
      value: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    const revived = await createShopReview(
      PRODUCT,
      USER,
      `order-${USER}`,
      { name: 'Dana', image: null },
      { rating: 4, title: 'Again', body: 'Back.', photos: [] },
    )
    expect(revived.ok).toBe(true)
    expect(await votes()).toBe(0)

    await voteShopReview(reviewId, 'anon:c', 'like')
    expect(await votes()).toBe(1)
    expect(await softDeleteShopReview(reviewId, 'admin@example.test')).toBe(true)
    expect(await votes()).toBe(0)
  })

  it('rejects a vote on a missing review and marks invalid ids', async () => {
    expect(await voteShopReview('not-an-id', 'anon:reader-1', 'like')).toEqual({
      ok: false,
      reason: 'invalid',
    })
    expect(
      await voteShopReview(new ObjectId().toHexString(), 'anon:reader-1', 'like'),
    ).toEqual({ ok: false, reason: 'not_found' })
  })
})

describe('review input validation', () => {
  it('requires a whole 1-5 rating and trims the optional text', () => {
    expect(shopReviewInputSchema.safeParse({ rating: 0 }).success).toBe(false)
    expect(shopReviewInputSchema.safeParse({ rating: 6 }).success).toBe(false)
    expect(shopReviewInputSchema.safeParse({ rating: 4.5 }).success).toBe(false)
    const parsed = shopReviewInputSchema.parse({
      rating: 4,
      title: '  Nice  ',
      body: '  Fits well.  ',
    })
    expect(parsed).toEqual({ rating: 4, title: 'Nice', body: 'Fits well.', photos: [] })
  })

  it('accepts up to three own-app photo URLs and nothing else', () => {
    const photo = `/api/shop/images/${'a'.repeat(24)}`
    expect(shopReviewInputSchema.parse({ rating: 5 }).photos).toEqual([])
    expect(
      shopReviewInputSchema.parse({ rating: 5, photos: [photo, photo] }).photos,
    ).toHaveLength(2)
    expect(
      shopReviewInputSchema.safeParse({
        rating: 5,
        photos: [photo, photo, photo, photo],
      }).success,
    ).toBe(false)
    expect(
      shopReviewInputSchema.safeParse({ rating: 5, photos: ['https://evil.test/x.png'] })
        .success,
    ).toBe(false)
  })

  it('combines title and body for moderation', () => {
    expect(reviewTextForModeration({ title: 'Title', body: '' })).toBe('Title')
    expect(reviewTextForModeration({ title: '', body: 'Body' })).toBe('Body')
    expect(reviewTextForModeration({ title: 'T', body: 'B' })).toBe('T\nB')
  })
})
