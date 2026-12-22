import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { CRM_CASE_WRITE_RATE_LIMIT } from '@/server/crm/schema'
import { removeCaseCollaborator } from '@/server/crm/repo'
import { NO_STORE, errorResponse, requireAdvisorUser } from '@/server/crm/http'

/**
 * DELETE /api/advisor-cases/:id/collaborators/:advisorId -> remove a
 * collaborator (assigned advisor/admin) or leave a shared case (the
 * collaborator themselves). Access ends on the next request.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; advisorId: string }> },
) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-cases',
    key: auth.user.id,
    ...CRM_CASE_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id, advisorId } = await params
  const result = await removeCaseCollaborator(auth.user, id, advisorId)
  if (!result.ok) {
    if (result.reason === 'not_found') return errorResponse('not_found', 404)
    return errorResponse('forbidden', 403)
  }

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.case.unshare',
    targetType: 'advisor_case',
    targetId: result.caseId,
    metadata: { role: 'collaborator' },
  })
  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}
