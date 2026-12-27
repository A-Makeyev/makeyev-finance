import { NextResponse, type NextRequest } from 'next/server'
import { checkText } from '@/lib/moderation'
import { getServerSession } from '@/server/auth/session'
import { consumeRateLimit } from '@/server/ratelimit'
import { deleteShopQuestion, updateShopQuestion } from '@/server/shop/questions'
import {
  SHOP_QUESTION_RATE_LIMIT,
  shopQuestionInputSchema,
} from '@/server/shop/questionSchema'

/**
 * PATCH  /api/shop/questions/:id -> edits the caller's published question
 * DELETE /api/shop/questions/:id -> soft-deletes the caller's own question
 *
 * Ownership comes from the session and is enforced by the repository filter.
 * A malformed id, someone else's question and an already-deleted one all answer
 * 404, so the endpoint cannot be used to probe for question ids.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE })
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession()
  if (!session) return json({ error: 'unauthenticated' }, 401)

  const allowed = await consumeRateLimit({
    bucket: 'shop-questions',
    key: session.user.id,
    ...SHOP_QUESTION_RATE_LIMIT,
  })
  if (!allowed) return json({ error: 'rate_limited' }, 429)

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
      `[shop] question edit blocked by moderation: ${verdict.matchedIds.join(',')}`,
    )
    return json({ error: 'blocked', ids: verdict.matchedIds }, 422)
  }

  const { id } = await params
  const updated = await updateShopQuestion(id, session.user.id, parsed.data)
  if (!updated) return json({ error: 'not_found' }, 404)
  return json({ ok: true })
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession()
  if (!session) return json({ error: 'unauthenticated' }, 401)

  const allowed = await consumeRateLimit({
    bucket: 'shop-questions',
    key: session.user.id,
    ...SHOP_QUESTION_RATE_LIMIT,
  })
  if (!allowed) return json({ error: 'rate_limited' }, 429)

  const { id } = await params
  const deleted = await deleteShopQuestion(id, session.user.id)
  if (!deleted) return json({ error: 'not_found' }, 404)
  return json({ ok: true })
}
