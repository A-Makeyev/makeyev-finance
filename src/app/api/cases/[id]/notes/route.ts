import { NextResponse } from 'next/server'
import { getServerSession } from '@/server/auth/session'
import { consumeRateLimit } from '@/server/ratelimit'
import { CASE_NOTE_RATE_LIMIT, caseNoteInputSchema } from '@/server/cases/schema'
import { createCaseNote, listCaseNotes } from '@/server/cases/notes'

/**
 * Dated case notes for one of the caller's own saved mixes.
 *
 * GET  /api/cases/:mixId/notes -> notes oldest first (404 when the mix is not
 *                                  the caller's)
 * POST /api/cases/:mixId/notes -> adds one note to an owned mix
 *
 * Ownership comes only from the server session; the repo re-checks the mix on
 * every call and scopes each query by the caller's user id.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

function unauthorised() {
  return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE })
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession()
  if (!session) return unauthorised()

  const { id } = await params
  const notes = await listCaseNotes(session.user.id, id)
  if (!notes) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
  }
  return NextResponse.json(
    { notes: notes.map((note) => ({ ...note, canEdit: note.authorId === session.user.id })) },
    { headers: NO_STORE },
  )
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession()
  if (!session) return unauthorised()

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
  const result = await createCaseNote(session.user.id, id, parsed.data.body)
  if (!result.ok) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
  }
  return NextResponse.json(
    {
      note: {
        ...result.note,
        canEdit: result.note.authorId === session.user.id,
      },
    },
    { status: 201, headers: NO_STORE },
  )
}
