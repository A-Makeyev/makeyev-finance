import { NextResponse, type NextRequest } from 'next/server'
import { isShopSlugFormat } from '@/features/shop/product'
import { getServerSession } from '@/server/auth/session'
import { consumeRateLimit } from '@/server/ratelimit'
import { saveShopImage } from '@/server/shop/images'
import { findReviewableShopOrder } from '@/server/shop/repo'
import { hasOwnShopReview } from '@/server/shop/reviews'
import { SHOP_REVIEW_PHOTO_RATE_LIMIT } from '@/server/shop/reviewSchema'

/**
 * POST /api/shop/reviews/photos -> stores one review photo, returns its URL
 *
 * The review itself is a JSON write, so photos go up first and the review body
 * carries only the returned paths (the schema rejects anything else). A session
 * is required, the uploader must be a verified buyer of the product or already
 * own a review on it, the size and image type are checked by the shared shop
 * image store, and the upload is rate-limited per user.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

/** Review photos are screenshots and fit pics, not print files: keep them small. */
const MAX_REVIEW_PHOTO_BYTES = 4 * 1024 * 1024

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE })
}

export async function POST(request: NextRequest) {
  const session = await getServerSession()
  if (!session) return json({ error: 'unauthenticated' }, 401)

  const allowed = await consumeRateLimit({
    bucket: 'shop-review-photos',
    key: session.user.id,
    ...SHOP_REVIEW_PHOTO_RATE_LIMIT,
  })
  if (!allowed) return json({ error: 'rate_limited' }, 429)

  let data: FormData
  try {
    data = await request.formData()
  } catch {
    return json({ error: 'invalid' }, 400)
  }
  const file = data.get('file')
  const slug = data.get('slug')
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_REVIEW_PHOTO_BYTES) {
    return json({ error: 'invalid' }, 400)
  }
  if (!isShopSlugFormat(slug)) return json({ error: 'invalid' }, 400)

  try {
    const [order, ownReview] = await Promise.all([
      findReviewableShopOrder(session.user.id, slug),
      hasOwnShopReview(slug, session.user.id),
    ])
    if (!order && !ownReview) return json({ error: 'not_eligible' }, 403)
  } catch (error) {
    console.error(
      `[shop] review photo eligibility check failed: ${
        error instanceof Error ? error.name : 'unknown error'
      }`,
    )
    return json({ error: 'unavailable' }, 503)
  }

  try {
    const url = await saveShopImage(file)
    return json({ url }, 201)
  } catch (error) {
    // saveShopImage only throws for an empty, oversized or unsupported file; a
    // database failure is a 503, so the client can tell the two apart.
    const message = error instanceof Error ? error.message : ''
    if (message.includes('[shop] image')) return json({ error: 'invalid' }, 400)
    console.error(`[shop] review photo upload failed: ${message || 'unknown error'}`)
    return json({ error: 'unavailable' }, 503)
  }
}
