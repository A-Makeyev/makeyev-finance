import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { SUBMISSION_WRITE_RATE_LIMIT } from '@/server/crm/lettersSchema'
import { deleteSubmissionEvent } from '@/server/crm/lettersRepo'
import { letterFailureResponse } from '@/server/crm/lettersHttp'
import { NO_STORE, errorResponse, requireAdvisorUser } from '@/server/crm/http'

/**
 * DELETE /api/case-submissions/:id -> remove an advisor-reported log entry.
 *
 * Only the assigned advisor or an admin on a non-revoked case can delete.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-submissions',
    key: auth.user.id,
    ...SUBMISSION_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  const result = await deleteSubmissionEvent(auth.user, id)
  if (!result.ok) return letterFailureResponse(result.reason)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.submission.delete',
    targetType: 'case_submission_event',
    targetId: result.eventId,
    metadata: { caseId: result.caseId, channel: result.channel },
  })
  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}
