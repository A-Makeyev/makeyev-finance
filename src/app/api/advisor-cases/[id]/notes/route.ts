import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { caseNoteInputSchema } from '@/server/cases/schema'
import { CRM_CASE_NOTE_RATE_LIMIT } from '@/server/crm/schema'
import { addCaseNoteForAdvisorCase, listCaseNotesForAdvisorCase } from '@/server/crm/repo'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
} from '@/server/crm/http'

/**
 * GET  /api/advisor-cases/:id/notes -> notes on the client's shared case
 * POST /api/advisor-cases/:id/notes -> add a dated note as the signed-in
 *                                      advisor, collaborator or admin
 *
 * Notes keep using the owner-scoped `case_notes` collection; the case access
 * check decides whether the caller may read or add one.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const { id } = await params
  const result = await listCaseNotesForAdvisorCase(auth.user, id)
  if (!result) return errorResponse('not_found', 404)
  return NextResponse.json(
    {
      notes: result.notes.map((note) => ({
        ...note,
        authorIsYou: note.authorId === auth.user.id,
        authorIsClient: note.authorId === result.clientUserId,
      })),
    },
    { headers: NO_STORE },
  )
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-case-notes',
    key: auth.user.id,
    ...CRM_CASE_NOTE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = caseNoteInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await addCaseNoteForAdvisorCase(auth.user, id, parsed.data.body)
  if (!result.ok) return errorResponse('not_found', 404)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.case.note',
    targetType: 'advisor_case',
    targetId: id,
    metadata: { scope: 'crm_case' },
  })
  return NextResponse.json(
    {
      note: {
        ...result.note,
        authorIsYou: true,
        authorIsClient: false,
      },
    },
    { status: 201, headers: NO_STORE },
  )
}
