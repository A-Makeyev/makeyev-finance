import { NextResponse, type NextRequest } from 'next/server'
import { checkText } from '@/lib/moderation'
import { getServerSession } from '@/server/auth/session'
import { clientIp } from '@/server/contact/request'
import { consumeRateLimit } from '@/server/ratelimit'
import { getStorefrontDesign } from '@/server/shop/products'
import { createShopQuestion, getShopQuestionPage } from '@/server/shop/questions'
import {
  SHOP_QUESTION_IP_RATE_LIMIT,
  SHOP_QUESTION_RATE_LIMIT,
  shopQuestionInputSchema,
} from '@/server/shop/questionSchema'

/**
 * Product questions for one design.
 *
 * GET  /api/shop/products/:slug/questions -> published questions plus the
 *                                            caller's own hidden state
 * POST /api/shop/products/:slug/questions -> creates the caller's question
 *
 * Reading is public. Asking requires a signed-in account; the author name is
 * taken from the session, never from the request body. One open question per
 * account and product is enforced by the repository and its unique index.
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
  try {
    const page = await getShopQuestionPage(slug, session?.user.id ?? null)
    return json(page)
  } catch (error) {
    console.error(
      `[shop] question read failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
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
    bucket: 'shop-questions',
    key: session.user.id,
    ...SHOP_QUESTION_RATE_LIMIT,
  })
  if (!allowed) return json({ error: 'rate_limited' }, 429)
  const ipAllowed = await consumeRateLimit({
    bucket: 'shop-questions-ip',
    key: clientIp(request.headers),
    ...SHOP_QUESTION_IP_RATE_LIMIT,
  })
  if (!ipAllowed) return json({ error: 'rate_limited' }, 429)

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return json({ error: 'invalid' }, 400)
  }

  const parsed = shopQuestionInputSchema.safeParse(payload)
  if (!parsed.success) return json({ error: 'invalid' }, 400)

  const verdict = checkText(parsed.data.body)
  if (!verdict.ok) {
    console.warn(
      `[shop] question blocked by moderation: ${verdict.matchedIds.join(',')}`,
    )
    return json({ error: 'blocked', ids: verdict.matchedIds }, 422)
  }

  try {
    const result = await createShopQuestion(
      slug,
      session.user.id,
      {
        name: session.user.name ?? '',
        image: session.user.image ?? null,
      },
      parsed.data,
    )
    if (!result.ok) return json({ error: result.reason }, 409)
    return json({ question: result.question }, 201)
  } catch (error) {
    console.error(
      `[shop] question create failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return json({ error: 'unavailable' }, 503)
  }
}
