import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { CRM_CASE_WRITE_RATE_LIMIT } from '@/server/crm/schema'
import { revokeAdvisorCase } from '@/server/crm/repo'
import {
  NO_STORE,
  errorResponse,
  requireSessionUser,
} from '@/server/crm/http'

/**
 * DELETE /api/case-shares/:id -> the client (or an admin) revokes a share.
 * Advisor access ends on the next request because the stored status check runs
 * on every read and write.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-cases',
    key: auth.user.id,
    ...CRM_CASE_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  const result = await revokeAdvisorCase(auth.user, id)
  if (!result.ok) {
    if (result.reason === 'not_found') return errorResponse('not_found', 404)
    return errorResponse('forbidden', 403)
  }

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.case.revoke',
    targetType: 'advisor_case',
    targetId: result.caseId,
    metadata: { status: result.status, repeated: result.alreadyRevoked },
  })
  return NextResponse.json(
    { ok: true, alreadyRevoked: result.alreadyRevoked },
    { headers: NO_STORE },
  )
}
