import { ObjectId, type WithId } from 'mongodb'
import {
  EMPTY_SHOP_RATING_SUMMARY,
  MAX_ADMIN_REVIEW_QUERY_LENGTH,
  summarizeShopRatings,
  type ShopRatingSummary,
  type ShopReviewStatus,
  type ShopReviewView,
  type ShopReviewVote,
  type ShopReviewsPayload,
} from '@/features/shop/reviews'
import { getDb } from '../auth/mongo'
import { existingAuthorIds } from '../comments/repo'
import { deleteShopImage } from './images'
import { findReviewableShopOrder } from './repo'

/**
 * Mongo access for verified buyer reviews.
 *
 * Eligibility is decided from the session user id and a paid, unrefunded order
 * on the server. The public read excludes hidden and deleted rows; a buyer can
 * still see and remove their own hidden review. No email, order total, address
 * or order reference leaves this module.
 */

const COLLECTION = 'shop_reviews'
const VOTES_COLLECTION = 'shop_review_votes'

interface ShopReviewVoteDoc {
  reviewId: string
  /** `user:<id>` for signed-in readers, `anon:<id>` for guests. */
  voterKey: string
  value: 1 | -1
  createdAt: Date
  updatedAt: Date
}

export interface ShopReviewDoc {
  productId: string
  userId: string
  orderReferenceId: string
  rating: number
  title: string
  body: string
  /** Photo URLs uploaded through the review photo endpoint. */
  photos: string[]
  status: ShopReviewStatus
  userName: string
  userImage: string | null
  createdAt: Date
  updatedAt: Date
  editedAt: Date | null
  hiddenAt: Date | null
  hiddenBy: string | null
  hiddenReason: string | null
  deletedAt: Date | null
  /** Cached vote counts; the votes collection is the source of truth. */
  likes?: number
  dislikes?: number
}

export interface ShopReviewAdminItem {
  id: string
  productId: string
  rating: number
  title: string
  body: string
  photos: string[]
  status: ShopReviewStatus
  userName: string
  userImage: string | null
  createdAt: string
  editedAt: string | null
  hiddenAt: string | null
  hiddenBy: string | null
  hiddenReason: string | null
  likes: number
  dislikes: number
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then((db) =>
        db.collection<ShopReviewDoc>(COLLECTION).createIndexes([
          // The final guard against a double review under a race.
          { key: { productId: 1, userId: 1 }, unique: true },
          { key: { productId: 1, status: 1, createdAt: -1 } },
          { key: { userId: 1, createdAt: -1 } },
          { key: { orderReferenceId: 1 } },
          { key: { status: 1, createdAt: -1 } },
          { key: { likes: -1 } },
          { key: { dislikes: -1 } },
        ])
        .then(() =>
          db.collection<ShopReviewVoteDoc>(VOTES_COLLECTION).createIndexes([
            { key: { reviewId: 1, voterKey: 1 }, unique: true },
            { key: { reviewId: 1, value: 1 } },
          ]),
        )
      )
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

function toView(
  doc: WithId<ShopReviewDoc>,
  viewerId: string,
  deletedAuthors: ReadonlySet<string>,
  includeHidden: boolean,
  viewerVote: ShopReviewVote | null = null,
): ShopReviewView {
  const hidden = doc.status === 'hidden'
  return {
    id: doc._id.toHexString(),
    userName: doc.userName,
    userImage: doc.userImage,
    authorDeleted: deletedAuthors.has(doc.userId),
    rating: doc.rating,
    // A hidden review is only ever returned to its owner (or admin), so its
    // text may travel with `hidden: true` instead of disappearing.
    title: hidden && !includeHidden ? '' : doc.title,
    body: hidden && !includeHidden ? '' : doc.body,
    photos: hidden && !includeHidden ? [] : (doc.photos ?? []),
    createdAt: doc.createdAt.toISOString(),
    editedAt: doc.editedAt ? doc.editedAt.toISOString() : null,
    hidden,
    mine: doc.userId === viewerId,
    likes: Math.max(0, Math.trunc(doc.likes ?? 0)),
    dislikes: Math.max(0, Math.trunc(doc.dislikes ?? 0)),
    viewerVote,
  }
}

/** One lookup for the caller's votes on a batch of reviews. */
async function viewerVotesFor(
  reviewIds: string[],
  voterKey: string | null,
): Promise<Map<string, ShopReviewVote>> {
  const votes = new Map<string, ShopReviewVote>()
  if (!voterKey || reviewIds.length === 0) return votes
  const rows = await (await getDb())
    .collection<ShopReviewVoteDoc>(VOTES_COLLECTION)
    .find({ reviewId: { $in: reviewIds }, voterKey })
    .toArray()
  for (const row of rows) votes.set(row.reviewId, row.value === 1 ? 'like' : 'dislike')
  return votes
}

/** The deleted-author ids for a batch of reviews, resolved in one lookup. */
async function deletedAuthorIds(userIds: string[]): Promise<Set<string>> {
  const unique = [...new Set(userIds.filter(Boolean))]
  if (unique.length === 0) return new Set()
  const known = new Set(
    [...(await existingAuthorIds(unique))].map((id) => String(id).toLowerCase()),
  )
  return new Set(unique.filter((id) => !known.has(String(id).toLowerCase())))
}

/** One grouped read for the designs a catalogue page is listing. */
export async function getShopReviewSummaries(
  productIds: readonly string[],
): Promise<Map<string, ShopRatingSummary>> {
  const summaries = new Map<string, ShopRatingSummary>()
  const unique = [...new Set(productIds.filter(Boolean))]
  for (const productId of unique) summaries.set(productId, { ...EMPTY_SHOP_RATING_SUMMARY })
  if (unique.length === 0) return summaries

  await ensureIndexes()
  const rows = await (await getDb())
    .collection<ShopReviewDoc>(COLLECTION)
    .aggregate<{
      _id: { productId: string; rating: number }
      count: number
    }>([
      { $match: { productId: { $in: unique }, status: 'published' } },
      {
        $group: {
          _id: { productId: '$productId', rating: '$rating' },
          count: { $sum: 1 },
        },
      },
    ])
    .toArray()

  const counts = new Map<string, Partial<Record<'1' | '2' | '3' | '4' | '5', number>>>()
  for (const row of rows) {
    const key = String(Math.min(5, Math.max(1, Math.trunc(row._id.rating)))) as
      | '1'
      | '2'
      | '3'
      | '4'
      | '5'
    const productCounts = counts.get(row._id.productId) ?? {}
    productCounts[key] = (productCounts[key] ?? 0) + row.count
    counts.set(row._id.productId, productCounts)
  }
  for (const productId of unique) {
    summaries.set(productId, summarizeShopRatings(counts.get(productId) ?? {}))
  }
  return summaries
}

export type ShopReviewVoteResult =
  | { ok: true; likes: number; dislikes: number; viewerVote: ShopReviewVote | null }
  | { ok: false; reason: 'not_found' | 'invalid' }

/**
 * Records, changes or clears one reader's vote on a published review.
 *
 * One row per (review, voter) makes repeated clicks idempotent: sending the
 * same vote again removes it, sending the other vote switches it. The review's
 * cached counters are recomputed from the vote rows after every change, so an
 * interrupted update self-heals on the next vote instead of drifting.
 */
export async function voteShopReview(
  reviewId: string,
  voterKey: string,
  value: ShopReviewVote | null,
  now: number = Date.now(),
): Promise<ShopReviewVoteResult> {
  if (!ObjectId.isValid(reviewId) || voterKey.length === 0) {
    return { ok: false, reason: 'invalid' }
  }
  if (value !== null && value !== 'like' && value !== 'dislike') {
    return { ok: false, reason: 'invalid' }
  }
  await ensureIndexes()
  const db = await getDb()
  const reviews = db.collection<ShopReviewDoc>(COLLECTION)
  const doc = await reviews.findOne({ _id: new ObjectId(reviewId), status: 'published' })
  if (!doc) return { ok: false, reason: 'not_found' }

  const votes = db.collection<ShopReviewVoteDoc>(VOTES_COLLECTION)
  const existing = await votes.findOne({ reviewId, voterKey })
  const nextValue: 1 | -1 | null =
    value === null || (existing && existing.value === (value === 'like' ? 1 : -1))
      ? null
      : value === 'like'
        ? 1
        : -1

  const at = new Date(now)
  if (nextValue === null) {
    await votes.deleteOne({ reviewId, voterKey })
  } else if (existing) {
    await votes.updateOne(
      { reviewId, voterKey },
      { $set: { value: nextValue, updatedAt: at } },
    )
  } else {
    try {
      await votes.insertOne({ reviewId, voterKey, value: nextValue, createdAt: at, updatedAt: at })
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error
      await votes.updateOne(
        { reviewId, voterKey },
        { $set: { value: nextValue, updatedAt: at } },
      )
    }
  }

  const [likes, dislikes] = await Promise.all([
    votes.countDocuments({ reviewId, value: 1 }),
    votes.countDocuments({ reviewId, value: -1 }),
  ])
  await reviews.updateOne(
    { _id: doc._id },
    { $set: { likes, dislikes, updatedAt: at } },
  )
  return {
    ok: true,
    likes,
    dislikes,
    viewerVote: nextValue === 1 ? 'like' : nextValue === -1 ? 'dislike' : null,
  }
}

export async function getShopReviewSummary(productId: string): Promise<ShopRatingSummary> {
  return (await getShopReviewSummaries([productId])).get(productId) ?? {
    ...EMPTY_SHOP_RATING_SUMMARY,
  }
}

/** Published reviews, newest first, plus the caller's own review and eligibility. */
export async function getShopReviewPage(
  productId: string,
  viewerId: string | null,
  voterKey: string | null = viewerId ? `user:${viewerId}` : null,
): Promise<ShopReviewsPayload> {
  await ensureIndexes()
  const collection = (await getDb()).collection<ShopReviewDoc>(COLLECTION)
  const [docs, ownDoc, summary, order] = await Promise.all([
    collection
      .find({ productId, status: 'published' })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray(),
    viewerId
      ? collection.findOne({ productId, userId: viewerId, status: { $ne: 'deleted' } })
      : Promise.resolve(null),
    getShopReviewSummary(productId),
    viewerId ? findReviewableShopOrder(viewerId, productId) : Promise.resolve(null),
  ])

  const authors = [...docs.map((doc) => doc.userId)]
  if (ownDoc) authors.push(ownDoc.userId)
  const deletedAuthors = await deletedAuthorIds(authors)
  const reviewIds = docs.map((doc) => doc._id.toHexString())
  if (ownDoc) reviewIds.push(ownDoc._id.toHexString())
  const votes = await viewerVotesFor(reviewIds, voterKey)

  return {
    reviews: docs.map((doc) =>
      toView(
        doc as WithId<ShopReviewDoc>,
        viewerId ?? '',
        deletedAuthors,
        false,
        votes.get(doc._id.toHexString()) ?? null,
      ),
    ),
    ownReview: ownDoc
      ? toView(
          ownDoc as WithId<ShopReviewDoc>,
          viewerId ?? '',
          deletedAuthors,
          true,
          votes.get(ownDoc._id.toHexString()) ?? null,
        )
      : null,
    summary,
    eligible: Boolean(order),
    signedIn: Boolean(viewerId),
  }
}

/** True when the caller already has a non-deleted review on this product. */
export async function hasOwnShopReview(productId: string, userId: string): Promise<boolean> {
  if (!productId || !userId) return false
  await ensureIndexes()
  const doc = await (await getDb())
    .collection<ShopReviewDoc>(COLLECTION)
    .findOne({ productId, userId, status: { $ne: 'deleted' } }, { projection: { _id: 1 } })
  return doc !== null
}

export type CreateShopReviewResult =
  | { ok: true; review: ShopReviewView }
  | { ok: false; reason: 'already_reviewed' }

/**
 * Creates the caller's review, or revives a soft-deleted one so the buyer's
 * single review slot is reusable. The unique index settles a concurrent race.
 */
export async function createShopReview(
  productId: string,
  userId: string,
  orderReferenceId: string,
  author: { name: string; image: string | null },
  input: { rating: number; title: string; body: string; photos: string[] },
): Promise<CreateShopReviewResult> {
  await ensureIndexes()
  const collection = (await getDb()).collection<ShopReviewDoc>(COLLECTION)
  const existing = await collection.findOne({ productId, userId })
  if (existing && existing.status !== 'deleted') {
    return { ok: false, reason: 'already_reviewed' }
  }

  const now = new Date()
  const doc: ShopReviewDoc = {
    productId,
    userId,
    orderReferenceId,
    rating: input.rating,
    title: input.title,
    body: input.body,
    photos: input.photos,
    status: 'published',
    userName: author.name,
    userImage: author.image,
    createdAt: now,
    updatedAt: now,
    editedAt: null,
    hiddenAt: null,
    hiddenBy: null,
    hiddenReason: null,
    deletedAt: null,
    likes: 0,
    dislikes: 0,
  }

  if (existing) {
    const result = await collection.updateOne(
      { _id: existing._id, status: 'deleted' },
      { $set: doc },
    )
    if (result.modifiedCount !== 1) return { ok: false, reason: 'already_reviewed' }
    // A revived review is a new review: drop votes cast on the deleted text.
    await (await getDb())
      .collection<ShopReviewVoteDoc>(VOTES_COLLECTION)
      .deleteMany({ reviewId: existing._id.toHexString() })
    return {
      ok: true,
      review: toView({ ...doc, _id: existing._id }, userId, new Set(), true),
    }
  }

  try {
    const result = await collection.insertOne(doc)
    return {
      ok: true,
      review: toView({ ...doc, _id: result.insertedId }, userId, new Set(), true),
    }
  } catch (error) {
    // A concurrent create hit the unique (productId, userId) index.
    if ((error as { code?: number }).code === 11000) {
      return { ok: false, reason: 'already_reviewed' }
    }
    throw error
  }
}

/** The caller's own review. Hidden rows stay visible to their author. */
export async function updateShopReview(
  id: string,
  userId: string,
  input: { rating: number; title: string; body: string; photos: string[] },
): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const now = new Date()
  const previous = await (await getDb())
    .collection<ShopReviewDoc>(COLLECTION)
    .findOneAndUpdate(
      { _id: new ObjectId(id), userId, status: { $ne: 'deleted' } },
      {
        $set: {
          rating: input.rating,
          title: input.title,
          body: input.body,
          photos: input.photos,
          editedAt: now,
          updatedAt: now,
        },
      },
      { returnDocument: 'before' },
    )
  if (!previous) return false
  const kept = new Set(input.photos)
  await releaseReviewPhotos((previous.photos ?? []).filter((url) => !kept.has(url)))
  return true
}

/**
 * Frees the blobs behind a review's photos once the row no longer references
 * them. `deleteShopImage` keeps any URL another record still uses, so a repeated
 * or partial cleanup cannot strip someone else's photo.
 */
async function releaseReviewPhotos(urls: readonly string[] | undefined): Promise<void> {
  if (!urls || urls.length === 0) return
  await Promise.all(
    urls.map(async (url) => {
      try {
        await deleteShopImage(url)
      } catch (error) {
        // The review is already deleted; storage cleanup must not turn a
        // successful delete into an error for the caller.
        console.warn(
          `[shop] review photo cleanup failed: ${
            error instanceof Error ? error.message : 'unknown error'
          }`,
        )
      }
    }),
  )
}

/** Soft-deletes the caller's own review, clears its text and frees its photos. */
export async function deleteShopReview(id: string, userId: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const now = new Date()
  const deleted = await (await getDb())
    .collection<ShopReviewDoc>(COLLECTION)
    .findOneAndUpdate(
      { _id: new ObjectId(id), userId, status: { $ne: 'deleted' } },
      {
        $set: {
          status: 'deleted',
          title: '',
          body: '',
          photos: [],
          deletedAt: now,
          updatedAt: now,
        },
      },
    )
  if (!deleted) return false
  await Promise.all([
    releaseReviewPhotos(deleted.photos),
    (await getDb())
      .collection<ShopReviewVoteDoc>(VOTES_COLLECTION)
      .deleteMany({ reviewId: deleted._id.toHexString() }),
  ])
  return true
}

/** Hides every published review that was backed by a refunded order. */
export async function hideShopReviewsForOrder(orderReferenceId: string): Promise<number> {
  if (!orderReferenceId) return 0
  await ensureIndexes()
  const now = new Date()
  const result = await (await getDb()).collection<ShopReviewDoc>(COLLECTION).updateMany(
    { orderReferenceId, status: 'published' },
    {
      $set: {
        status: 'hidden',
        hiddenAt: now,
        hiddenBy: 'system:refund',
        hiddenReason: 'refunded',
        updatedAt: now,
      },
    },
  )
  return result.modifiedCount
}

export async function hideShopReview(
  id: string,
  adminEmail: string | null,
  reason: string,
): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const now = new Date()
  const result = await (await getDb()).collection<ShopReviewDoc>(COLLECTION).updateOne(
    { _id: new ObjectId(id), status: 'published' },
    {
      $set: {
        status: 'hidden',
        hiddenAt: now,
        hiddenBy: adminEmail,
        hiddenReason: reason || null,
        updatedAt: now,
      },
    },
  )
  return result.modifiedCount === 1
}

export async function unhideShopReview(id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const now = new Date()
  const result = await (await getDb()).collection<ShopReviewDoc>(COLLECTION).updateOne(
    // Refund hiding is final: restoring it would put a refunded purchase back
    // into the public average. A moderator can still unhide their own hides.
    { _id: new ObjectId(id), status: 'hidden', hiddenBy: { $ne: 'system:refund' } },
    {
      $set: {
        status: 'published',
        hiddenAt: null,
        hiddenBy: null,
        hiddenReason: null,
        updatedAt: now,
      },
    },
  )
  return result.modifiedCount === 1
}

export async function softDeleteShopReview(
  id: string,
  adminEmail: string | null,
): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const now = new Date()
  const deleted = await (await getDb())
    .collection<ShopReviewDoc>(COLLECTION)
    .findOneAndUpdate(
      { _id: new ObjectId(id), status: { $ne: 'deleted' } },
      {
        $set: {
          status: 'deleted',
          title: '',
          body: '',
          photos: [],
          deletedAt: now,
          hiddenBy: adminEmail,
          updatedAt: now,
        },
      },
    )
  if (!deleted) return false
  await Promise.all([
    releaseReviewPhotos(deleted.photos),
    (await getDb())
      .collection<ShopReviewVoteDoc>(VOTES_COLLECTION)
      .deleteMany({ reviewId: deleted._id.toHexString() }),
  ])
  return true
}

export const ADMIN_REVIEWS_PAGE_SIZE = 20

/** Makes a user query a literal substring, never a regular expression. */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export interface ShopReviewAdminPage {
  reviews: ShopReviewAdminItem[]
  total: number
  page: number
  pageSize: number
}

/** How many reviews sit in each status, for the admin summary cards. */
export async function getAdminShopReviewStatusCounts(): Promise<
  Record<ShopReviewStatus, number>
> {
  await ensureIndexes()
  const db = await getDb()
  const rows = await db
    .collection<ShopReviewDoc>(COLLECTION)
    .aggregate<{ _id: ShopReviewStatus; count: number }>([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ])
    .toArray()
  const counts: Record<ShopReviewStatus, number> = { published: 0, hidden: 0, deleted: 0 }
  for (const row of rows) counts[row._id] = row.count
  return counts
}

/**
 * Admin list, newest first, paginated and optionally scoped to one design.
 * Deleted rows are included so history stays visible.
 */
export async function listAdminShopReviews(
  status: ShopReviewStatus | null,
  options: {
    productId?: string | null
    page?: number
    pageSize?: number
    /** Only reviews that carry at least one uploaded photo. */
    hasPhotos?: boolean
    /** Only reviews with at least one like. */
    hasLikes?: boolean
    /** Only reviews with at least one dislike. */
    hasDislikes?: boolean
    /** Only reviews with this exact star rating (1-5). */
    rating?: number | null
    /** Ordering; newest first unless a vote sort is requested. */
    sort?: 'newest' | 'likes' | 'dislikes'
    /** Matches the product name, buyer name, title or body, case-insensitively. */
    query?: string
    /** Designs whose name matched the query, resolved by the caller. */
    queryProductIds?: string[]
  } = {},
): Promise<ShopReviewAdminPage> {
  await ensureIndexes()
  const pageSize = Math.min(
    100,
    Math.max(1, Math.trunc(options.pageSize ?? ADMIN_REVIEWS_PAGE_SIZE)),
  )
  const page = Math.max(1, Math.trunc(options.page ?? 1))
  const filter: Record<string, unknown> = {}
  if (status) filter.status = status
  if (options.productId) filter.productId = options.productId
  if (options.hasPhotos) filter['photos.0'] = { $exists: true }
  if (options.hasLikes) filter.likes = { $gt: 0 }
  if (options.hasDislikes) filter.dislikes = { $gt: 0 }
  if (
    typeof options.rating === 'number' &&
    Number.isInteger(options.rating) &&
    options.rating >= 1 &&
    options.rating <= 5
  ) {
    filter.rating = options.rating
  }
  const query = (options.query ?? '').trim().slice(0, MAX_ADMIN_REVIEW_QUERY_LENGTH)
  if (query !== '') {
    const pattern = new RegExp(escapeRegex(query), 'i')
    const conditions: Record<string, unknown>[] = [
      { title: pattern },
      { body: pattern },
      { userName: pattern },
    ]
    const productIds = (options.queryProductIds ?? []).filter(Boolean)
    if (productIds.length > 0) conditions.push({ productId: { $in: productIds } })
    filter.$or = conditions
  }

  const collection = (await getDb()).collection<ShopReviewDoc>(COLLECTION)
  const total = await collection.countDocuments(filter)
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const resolvedPage = Math.min(page, pages)
  const sortSpec: Record<string, -1> =
    options.sort === 'likes'
      ? { likes: -1, createdAt: -1 }
      : options.sort === 'dislikes'
        ? { dislikes: -1, createdAt: -1 }
        : { createdAt: -1 }
  const docs = await collection
    .find(filter)
    .sort(sortSpec)
    .skip((resolvedPage - 1) * pageSize)
    .limit(pageSize)
    .toArray()
  const reviews = docs.map((doc) => ({
    id: doc._id.toHexString(),
    productId: doc.productId,
    rating: doc.rating,
    title: doc.title,
    body: doc.body,
    photos: doc.photos ?? [],
    status: doc.status,
    userName: doc.userName,
    userImage: doc.userImage,
    createdAt: doc.createdAt.toISOString(),
    editedAt: doc.editedAt ? doc.editedAt.toISOString() : null,
    hiddenAt: doc.hiddenAt ? doc.hiddenAt.toISOString() : null,
    hiddenBy: doc.hiddenBy,
    hiddenReason: doc.hiddenReason,
    likes: Math.max(0, Math.trunc(doc.likes ?? 0)),
    dislikes: Math.max(0, Math.trunc(doc.dislikes ?? 0)),
  }))
  return { reviews, total, page: resolvedPage, pageSize }
}
