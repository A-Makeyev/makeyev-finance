import { NextResponse } from 'next/server'
import { getServerSession } from '@/server/auth/session'
import { consumeRateLimit } from '@/server/ratelimit'
import { CASE_NOTE_RATE_LIMIT, caseNoteInputSchema } from '@/server/cases/schema'
import { deleteCaseNote, updateCaseNote } from '@/server/cases/notes'

/**
 * PATCH  /api/case-notes/:id -> edits one of the caller's own notes
 * DELETE /api/case-notes/:id -> deletes one of the caller's own notes
 *
 * Both are owner-scoped by the session user id. A malformed id and another
 * user's note answer the same 404, so ids cannot be probed.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE })
  }

  const allowed = await consumeRateLimit({
    bucket: 'case-notes',
    key: session.user.id,
    ...CASE_NOTE_RATE_LIMIT,
  })
  if (!allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: NO_STORE })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid' }, { status: 400, headers: NO_STORE })
  }

  const parsed = caseNoteInputSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid' }, { status: 400, headers: NO_STORE })
  }

  const { id } = await params
  const note = await updateCaseNote(session.user.id, id, parsed.data.body)
  if (!note) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
  }
  return NextResponse.json({ note }, { headers: NO_STORE })
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession()
  if (!session) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE })
  }

  const allowed = await consumeRateLimit({
    bucket: 'case-notes',
    key: session.user.id,
    ...CASE_NOTE_RATE_LIMIT,
  })
  if (!allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: NO_STORE })
  }

  const { id } = await params
  const deleted = await deleteCaseNote(session.user.id, id)
  if (!deleted) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}
