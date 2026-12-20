/**
 * Shared review shapes and pure aggregate math.
 *
 * Kept in the feature layer so both the server repository and the client
 * components can import it without pulling a server module into the browser.
 */

export const SHOP_REVIEW_MAX_TITLE = 80
export const SHOP_REVIEW_MAX_BODY = 600
export const SHOP_REVIEW_MAX_PHOTOS = 3
/** Longest free-text search the admin reviews list accepts. */
export const MAX_ADMIN_REVIEW_QUERY_LENGTH = 100

/**
 * Photos are uploaded first and referenced by their own-app URL, so a review
 * can never point the storefront at an arbitrary remote image.
 */
export const SHOP_REVIEW_PHOTO_PATTERN = /^\/api\/shop\/images\/[a-f0-9]{24}$/

export function isShopReviewPhotoUrl(value: string): boolean {
  return SHOP_REVIEW_PHOTO_PATTERN.test(value)
}

/** One published-review aggregate for a design. */
export interface ShopRatingSummary {
  /** Mean rating rounded to one decimal, or 0 when there are no reviews. */
  average: number
  count: number
  /** Counts keyed by the star value as a string, matching JSON object keys. */
  distribution: Record<'1' | '2' | '3' | '4' | '5', number>
}

export const SHOP_REVIEW_STATUSES = ['published', 'hidden', 'deleted'] as const

export type ShopReviewStatus = (typeof SHOP_REVIEW_STATUSES)[number]

export function isShopReviewStatus(value: unknown): value is ShopReviewStatus {
  return typeof value === 'string' && (SHOP_REVIEW_STATUSES as readonly string[]).includes(value)
}

/** The public review shape. No email, order id, total or address is included. */
export interface ShopReviewView {
  id: string
  userName: string
  userImage: string | null
  /** The author's account is gone; the name is the one they posted under. */
  authorDeleted: boolean
  rating: number
  title: string
  body: string
  /** Photo URLs, uploaded before the review was saved. */
  photos: string[]
  /** ISO dates, because this object crosses the route boundary. */
  createdAt: string
  editedAt: string | null
  /** Hidden from the storefront by a moderator. Only the owner/admin sees it. */
  hidden: boolean
  /** The caller wrote this review. */
  mine: boolean
  /** Readers who liked this review. */
  likes: number
  /** Readers who disliked this review. */
  dislikes: number
  /** The caller's vote on this review, when there is one. */
  viewerVote: ShopReviewVote | null
}

export type ShopReviewVote = 'like' | 'dislike'

/** Anonymous voter ids are random client ids, kept to a safe shape. */
export const SHOP_REVIEW_VOTER_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/

export function normalizeReviewVoterId(value: unknown): string | null {
  return typeof value === 'string' && SHOP_REVIEW_VOTER_ID_PATTERN.test(value)
    ? value
    : null
}

export interface ShopReviewsPayload {
  reviews: ShopReviewView[]
  ownReview: ShopReviewView | null
  summary: ShopRatingSummary
  eligible: boolean
  signedIn: boolean
}

export interface ShopReviewInput {
  rating: number
  title?: string
  body?: string
  photos?: string[]
}

/**
 * Half-star units for each of the five star positions: 2 = full, 1 = half,
 * 0 = empty. The value is clamped to 0-5 and rounded to the nearest half, so an
 * average of 3.5 draws three full stars and one half star rather than four
 * full ones. Kept here (not only in the component) so it can be tested.
 */
export function shopStarFills(value: number): Array<0 | 1 | 2> {
  const halves = Number.isFinite(value)
    ? Math.max(0, Math.min(10, Math.round(value * 2)))
    : 0
  return ([1, 2, 3, 4, 5] as const).map((star) => {
    const units = halves - (star - 1) * 2
    return Math.max(0, Math.min(2, units)) as 0 | 1 | 2
  })
}

/** Empty aggregate used before the first review. */
export const EMPTY_SHOP_RATING_SUMMARY: ShopRatingSummary = {
  average: 0,
  count: 0,
  distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
}

/**
 * Builds the public aggregate from star counts. Rounding happens once here so
 * the card, product header and API never disagree at the display boundary.
 */
export function summarizeShopRatings(
  counts: Partial<Record<'1' | '2' | '3' | '4' | '5', number>>,
): ShopRatingSummary {
  const distribution = { ...EMPTY_SHOP_RATING_SUMMARY.distribution }
  let total = 0
  let count = 0
  for (const star of ['1', '2', '3', '4', '5'] as const) {
    const value = Math.max(0, Math.trunc(counts[star] ?? 0))
    distribution[star] = value
    total += value * Number(star)
    count += value
  }
  if (count === 0) return { ...EMPTY_SHOP_RATING_SUMMARY }
  return {
    average: Math.round((total / count) * 10) / 10,
    count,
    distribution,
  }
}

/** Pure: a review is public product data only while it is published. */
export function isPublicReviewStatus(status: ShopReviewStatus): boolean {
  return status === 'published'
}

/**
 * Pure purchase-eligibility rule. A guest order qualifies only after claiming
 * has set its `userId`; a refunded order never qualifies, even if it was paid
 * before the refund.
 */
export function isReviewableShopOrder(
  order: {
    userId: string | null
    status: string
    refundId?: string | null
    items: readonly { productId: string }[]
  },
  userId: string,
  productId: string,
): boolean {
  return (
    Boolean(userId) &&
    order.userId === userId &&
    order.status === 'paid' &&
    !order.refundId &&
    order.items.some((item) => item.productId === productId)
  )
}
