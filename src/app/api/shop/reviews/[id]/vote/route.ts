import { NextResponse, type NextRequest } from 'next/server'
import { clientIp } from '@/server/contact/request'
import { normalizeReviewVoterId } from '@/features/shop/reviews'
import { getServerSession } from '@/server/auth/session'
import { consumeRateLimit } from '@/server/ratelimit'
import { FORM_JSON_MAX_BYTES, readJsonBody } from '@/server/http/jsonBody'
import { SHOP_REVIEW_VOTE_RATE_LIMIT } from '@/server/shop/reviewSchema'
import { voteShopReview } from '@/server/shop/reviews'

/**
 * POST /api/shop/reviews/:id/vote -> set, switch or clear the caller's vote.
 *
 * Signed-in readers are keyed by their user id; guests send a random browser
 * id that is validated here. One vote row per (review, voter) prevents repeat
 * votes, and the route is rate-limited by voter and by IP.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE })
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession()

  const read = await readJsonBody(request, FORM_JSON_MAX_BYTES)
  if (!read.ok) return json({ error: read.error }, read.status)
  const payload = read.value
  if (typeof payload !== 'object' || payload === null) return json({ error: 'invalid' }, 400)
  const body = payload as { value?: unknown; voterId?: unknown }
  const rawValue = body.value
  if (rawValue !== 'like' && rawValue !== 'dislike' && rawValue !== null) {
    return json({ error: 'invalid' }, 400)
  }
  const value = rawValue as 'like' | 'dislike' | null

  let voterKey: string
  if (session) {
    voterKey = `user:${session.user.id}`
  } else {
    const anonId = normalizeReviewVoterId(body.voterId)
    if (!anonId) return json({ error: 'invalid' }, 400)
    voterKey = `anon:${anonId}`
  }

  const allowed = await consumeRateLimit({
    bucket: 'shop-review-votes',
    key: voterKey,
    ...SHOP_REVIEW_VOTE_RATE_LIMIT,
  })
  const allowedByIp = await consumeRateLimit({
    bucket: 'shop-review-votes-ip',
    key: clientIp(request.headers),
    ...SHOP_REVIEW_VOTE_RATE_LIMIT,
  })
  if (!allowed || !allowedByIp) return json({ error: 'rate_limited' }, 429)

  const { id } = await params
  try {
    const result = await voteShopReview(id, voterKey, value)
    if (!result.ok) {
      return json(
        { error: result.reason },
        result.reason === 'not_found' ? 404 : 400,
      )
    }
    return json(result)
  } catch (error) {
    console.error(
      `[shop] review vote failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    )
    return json({ error: 'unavailable' }, 503)
  }
}
