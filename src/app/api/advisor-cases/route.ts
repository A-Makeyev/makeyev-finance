import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  CRM_CASE_WRITE_RATE_LIMIT,
  createAdvisorCaseInputSchema,
  parseCaseListQuery,
} from '@/server/crm/schema'
import { createAdvisorCase, listAdvisorCases } from '@/server/crm/repo'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
  requireSessionUser,
} from '@/server/crm/http'

/**
 * GET  /api/advisor-cases -> paginated, searchable case list for an advisor or
 *                           admin (advisors only see assigned or shared cases)
 * POST /api/advisor-cases -> a signed-in client shares one of their own saved
 *                           mixes with an advisor by email; an admin may create
 *                           a case for a client by supplying clientEmail
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const url = new URL(request.url)
  const params: Record<string, string> = {}
  url.searchParams.forEach((value, key) => {
    if (!(key in params)) params[key] = value
  })
  const query = parseCaseListQuery(params)
  if (!query) return errorResponse('invalid', 400)

  const result = await listAdvisorCases(auth.user, query)
  return NextResponse.json(result, { headers: NO_STORE })
}

export async function POST(request: Request) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-cases',
    key: auth.user.id,
    ...CRM_CASE_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = createAdvisorCaseInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const result = await createAdvisorCase(auth.user, parsed.data)
  if (!result.ok) {
    switch (result.reason) {
      case 'forbidden':
        return errorResponse('forbidden', 403)
      case 'consent_required':
        return errorResponse('consent_required', 400)
      case 'client_not_found':
        return errorResponse('client_not_found', 404)
      case 'advisor_not_found':
        return errorResponse('advisor_not_found', 404)
      case 'mix_not_found':
        return errorResponse('not_found', 404)
      case 'invalid_target':
        return errorResponse('invalid_target', 400)
      case 'already_shared':
        return errorResponse('already_shared', 409)
    }
  }

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.case.create',
    targetType: 'advisor_case',
    targetId: result.caseId,
    metadata: { status: result.status, by: auth.user.role },
  })
  return NextResponse.json(
    { case: { id: result.caseId, status: result.status, stageId: result.stageId } },
    { status: 201, headers: NO_STORE },
  )
}
