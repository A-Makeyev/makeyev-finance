import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  SUBMISSION_WRITE_RATE_LIMIT,
  createSubmissionEventInputSchema,
} from '@/server/crm/lettersSchema'
import {
  createSubmissionEvent,
  listSubmissionEvents,
} from '@/server/crm/lettersRepo'
import { letterFailureResponse } from '@/server/crm/lettersHttp'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
  requireSessionUser,
} from '@/server/crm/http'

/**
 * GET  /api/advisor-cases/:id/submissions -> advisor-reported submission log
 * POST /api/advisor-cases/:id/submissions -> record one advisor-reported entry
 *
 * The log is advisor-side: the assigned advisor and admins write, collaborators
 * read, and clients do not see it. Every entry is stamped `advisor_reported`
 * by the server; it is not a bank receipt or confirmation.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const { id } = await params
  const result = await listSubmissionEvents(auth.user, id)
  if (!result) return errorResponse('not_found', 404)
  return NextResponse.json(result, { headers: NO_STORE })
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-submissions',
    key: auth.user.id,
    ...SUBMISSION_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = createSubmissionEventInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await createSubmissionEvent(auth.user, id, parsed.data)
  if (!result.ok) return letterFailureResponse(result.reason)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.submission.record',
    targetType: 'case_submission_event',
    targetId: result.event.id,
    metadata: {
      caseId: result.caseId,
      channel: result.event.channel,
      hasLetter: result.event.letterId !== null,
      hasReference: result.event.reference !== null,
      hasNote: result.event.note !== null,
      source: result.event.source,
    },
  })
  return NextResponse.json({ event: result.event }, { status: 201, headers: NO_STORE })
}
