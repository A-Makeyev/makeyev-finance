import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  SURVEY_WRITE_RATE_LIMIT,
  createSurveyInputSchema,
} from '@/server/crm/surveys'
import { createSurvey, listCaseSurveys } from '@/server/crm/surveysRepo'
import { surveyFailureResponse } from '@/server/crm/surveysHttp'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
  requireSessionUser,
} from '@/server/crm/http'

/**
 * GET  /api/advisor-cases/:id/surveys -> surveys on a case the caller can view
 * POST /api/advisor-cases/:id/surveys -> create a survey on a managed case
 *
 * The client role receives questions and a submitted flag only. Results and
 * response counts are returned to advisor roles with case access.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const { id } = await params
  const result = await listCaseSurveys(auth.user, id)
  if (!result) return errorResponse('not_found', 404)
  return NextResponse.json(result, { headers: NO_STORE })
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-surveys',
    key: auth.user.id,
    ...SURVEY_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = createSurveyInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await createSurvey(auth.user, id, parsed.data)
  if (!result.ok) return surveyFailureResponse(result.reason)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.survey.create',
    targetType: 'case_survey',
    targetId: result.survey.id,
    metadata: {
      caseId: id,
      milestone: result.survey.milestone,
      retentionDays: result.survey.retentionDays,
      questionCount: result.survey.questions.length,
      status: result.survey.status,
    },
  })
  return NextResponse.json({ survey: result.survey }, { status: 201, headers: NO_STORE })
}
