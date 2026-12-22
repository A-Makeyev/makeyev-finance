import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { CRM_CASE_WRITE_RATE_LIMIT, updateAdvisorCaseInputSchema } from '@/server/crm/schema'
import { getAdvisorCaseDetail, updateAdvisorCase } from '@/server/crm/repo'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
} from '@/server/crm/http'

/**
 * GET   /api/advisor-cases/:id -> case detail with the client's live saved mix
 * PATCH /api/advisor-cases/:id -> stage, next action and/or reassignment
 *
 * The repo checks the caller's stored access on every request, so a revoked or
 * reassigned advisor loses access on their next call.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const { id } = await params
  const detail = await getAdvisorCaseDetail(auth.user, id)
  if (!detail) return errorResponse('not_found', 404)
  return NextResponse.json({ case: detail }, { headers: NO_STORE })
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-cases',
    key: auth.user.id,
    ...CRM_CASE_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = updateAdvisorCaseInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await updateAdvisorCase(auth.user, id, parsed.data)
  if (!result.ok) {
    switch (result.reason) {
      case 'not_found':
        return errorResponse('not_found', 404)
      case 'forbidden':
        return errorResponse('forbidden', 403)
      case 'invalid_stage':
        return errorResponse('invalid_stage', 400)
      case 'advisor_not_found':
        return errorResponse('advisor_not_found', 404)
      case 'invalid_target':
        return errorResponse('invalid_target', 400)
    }
  }

  const auditBase = {
    ...auditActor(auth.user),
    targetType: 'advisor_case',
    targetId: result.caseId,
    metadata: { changed: result.changed },
  }
  const audits: Promise<void>[] = []
  if (parsed.data.stageId !== undefined) {
    audits.push(recordAuditEvent({ ...auditBase, action: 'crm.case.stage' }))
  }
  if (parsed.data.nextAction !== undefined) {
    audits.push(recordAuditEvent({ ...auditBase, action: 'crm.case.next_action' }))
  }
  if (parsed.data.assignedAdvisorEmail !== undefined) {
    audits.push(recordAuditEvent({ ...auditBase, action: 'crm.case.assign' }))
  }
  await Promise.all(audits)

  return NextResponse.json(
    {
      case: {
        id: result.caseId,
        stageId: result.stageId,
        nextAction: result.nextAction,
        assignedAdvisorId: result.assignedAdvisorId,
        changed: result.changed,
      },
    },
    { headers: NO_STORE },
  )
}
