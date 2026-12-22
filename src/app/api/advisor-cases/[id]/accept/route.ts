import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { CRM_CASE_WRITE_RATE_LIMIT } from '@/server/crm/schema'
import { acceptAdvisorCase } from '@/server/crm/repo'
import { NO_STORE, errorResponse, requireAdvisorUser } from '@/server/crm/http'

/**
 * POST /api/advisor-cases/:id/accept -> the assigned advisor accepts a pending
 * client share and the case becomes active.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-cases',
    key: auth.user.id,
    ...CRM_CASE_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  const result = await acceptAdvisorCase(auth.user, id)
  if (!result.ok) {
    if (result.reason === 'not_found') return errorResponse('not_found', 404)
    return errorResponse('not_pending', 409)
  }

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.case.accept',
    targetType: 'advisor_case',
    targetId: result.caseId,
    metadata: { status: result.status },
  })
  return NextResponse.json(
    { case: { id: result.caseId, status: result.status } },
    { headers: NO_STORE },
  )
}
