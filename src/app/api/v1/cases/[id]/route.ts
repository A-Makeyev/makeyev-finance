import { auditActor, recordAuditEvent } from '@/server/audit/log'
import {
  getAdvisorCaseDetail,
  updateAdvisorCase,
  type UpdateAdvisorCaseResult,
} from '@/server/crm/repo'
import { updateAdvisorCaseInputSchema } from '@/server/crm/schema'
import {
  apiErrorResponse,
  apiJsonResponse,
  apiOwnerActor,
  authorizeApiRequest,
  readApiJsonBody,
  runApiOperation,
} from '@/server/api/http'

/**
 * GET   /api/v1/cases/:id -> case detail with the live saved mix
 * PATCH /api/v1/cases/:id -> stage, next action and/or advisor reassignment
 *
 * GET requires cases:read; PATCH requires cases:workflow and the write rate
 * limit. Both require an advisor or admin owner role and use the existing CRM
 * access rules, so a revoked or reassigned case answers 404 on the next call.
 * PATCH records the same audit actions as the browser route with an API source
 * flag and credential id, never request bodies or secrets.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function updateFailure(
  result: Extract<UpdateAdvisorCaseResult, { ok: false }>,
  requestId: string,
) {
  switch (result.reason) {
    case 'not_found':
      return apiErrorResponse('not_found', 'The case was not found.', 404, requestId)
    case 'forbidden':
      return apiErrorResponse('forbidden', 'This key owner cannot manage this case.', 403, requestId)
    case 'invalid_stage':
      return apiErrorResponse('invalid_stage', 'The stage is not on the pipeline.', 400, requestId)
    case 'advisor_not_found':
      return apiErrorResponse('advisor_not_found', 'The advisor was not found.', 404, requestId)
    case 'invalid_target':
      return apiErrorResponse('invalid_target', 'The advisor cannot be assigned to this case.', 400, requestId)
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeApiRequest(request, { scope: 'cases:read', minRole: 'advisor' })
  if (!auth.ok) return auth.response
  return runApiOperation('cases.get', auth.auth, async () => {
    const { id } = await params
    const detail = await getAdvisorCaseDetail(apiOwnerActor(auth.auth), id)
    if (!detail) {
      return apiErrorResponse('not_found', 'The case was not found.', 404, auth.auth.requestId)
    }
    return apiJsonResponse(auth.auth, { case: detail })
  })
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeApiRequest(request, {
    scope: 'cases:workflow',
    minRole: 'advisor',
    write: true,
  })
  if (!auth.ok) return auth.response
  return runApiOperation('cases.update', auth.auth, async () => {
    const body = await readApiJsonBody(request, auth.auth.requestId)
    if (!body.ok) return body.response
    const parsed = updateAdvisorCaseInputSchema.safeParse(body.data)
    if (!parsed.success) {
      return apiErrorResponse(
        'invalid_body',
        'Provide stageId, nextAction or assignedAdvisorEmail.',
        400,
        auth.auth.requestId,
      )
    }
    const { id } = await params
    const result = await updateAdvisorCase(apiOwnerActor(auth.auth), id, parsed.data)
    if (!result.ok) return updateFailure(result, auth.auth.requestId)

    const auditBase = {
      ...auditActor(auth.auth.owner),
      targetType: 'advisor_case',
      targetId: result.caseId,
      metadata: {
        changed: result.changed,
        source: 'api_key',
        credentialId: auth.auth.credentialId,
      },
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

    return apiJsonResponse(auth.auth, {
      case: {
        id: result.caseId,
        stageId: result.stageId,
        nextAction: result.nextAction,
        assignedAdvisorId: result.assignedAdvisorId,
        changed: result.changed,
      },
    })
  })
}
