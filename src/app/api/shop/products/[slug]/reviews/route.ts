import { NextResponse, type NextRequest } from 'next/server'
import { checkText } from '@/lib/moderation'
import { getServerSession } from '@/server/auth/session'
import { consumeRateLimit } from '@/server/ratelimit'
import { getStorefrontDesign } from '@/server/shop/products'
import { createShopReview, getShopReviewPage } from '@/server/shop/reviews'
import { normalizeReviewVoterId } from '@/features/shop/reviews'
import { findReviewableShopOrder } from '@/server/shop/repo'
import {
  SHOP_REVIEW_RATE_LIMIT,
  reviewTextForModeration,
  shopReviewInputSchema,
} from '@/server/shop/reviewSchema'

/**
 * Reviews for one design.
 *
 * GET  /api/shop/products/:slug/reviews -> published reviews plus aggregate,
 *                                          the caller's own review and eligibility
 * POST /api/shop/products/:slug/reviews -> creates the caller's verified review
 *
 * Reading is public. Writing requires a session AND a paid, unrefunded order
 * that contains this design, checked here from the session and the order store.
 * Nothing about the user id, order id or aggregate is accepted from the client.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE })
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params
  const design = await getStorefrontDesign(slug)
  if (!design) return json({ error: 'not_found' }, 404)

  const session = await getServerSession()
  const anonId = normalizeReviewVoterId(_request.nextUrl.searchParams.get('voterId'))
  // A signed-in reader is keyed by user id inside the repository; only an
  // anonymous browser id needs to be passed as the extra voter key.
  const anonKey = session || !anonId ? null : `anon:${anonId}`
  try {
    const page = anonKey
      ? await getShopReviewPage(slug, session?.user.id ?? null, anonKey)
      : await getShopReviewPage(slug, session?.user.id ?? null)
    return json(page)
  } catch (error) {
    console.error(
      `[shop] review read failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    )
    return json({ error: 'unavailable' }, 503)
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params
  const design = await getStorefrontDesign(slug)
  if (!design) return json({ error: 'not_found' }, 404)

  const session = await getServerSession()
  if (!session) return json({ error: 'unauthenticated' }, 401)

  const allowed = await consumeRateLimit({
    bucket: 'shop-reviews',
    key: session.user.id,
    ...SHOP_REVIEW_RATE_LIMIT,
  })
  if (!allowed) return json({ error: 'rate_limited' }, 429)

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return json({ error: 'invalid' }, 400)
  }

  const parsed = shopReviewInputSchema.safeParse(payload)
  if (!parsed.success) return json({ error: 'invalid' }, 400)

  const verdict = checkText(reviewTextForModeration(parsed.data))
  if (!verdict.ok) {
    console.warn(`[shop] review blocked by moderation: ${verdict.matchedIds.join(',')}`)
    return json({ error: 'blocked', ids: verdict.matchedIds }, 422)
  }

  const order = await findReviewableShopOrder(session.user.id, slug)
  if (!order) return json({ error: 'not_eligible' }, 403)

  try {
    const result = await createShopReview(
      slug,
      session.user.id,
      order.referenceId,
      {
        name: session.user.name ?? '',
        image: session.user.image ?? null,
      },
      parsed.data,
    )
    if (!result.ok) return json({ error: result.reason }, 409)
    return json({ review: result.review }, 201)
  } catch (error) {
    console.error(
      `[shop] review create failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    )
    return json({ error: 'unavailable' }, 503)
  }
}
