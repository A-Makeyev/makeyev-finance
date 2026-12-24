import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  SURVEY_WRITE_RATE_LIMIT,
  updateSurveyInputSchema,
} from '@/server/crm/surveys'
import { deleteSurvey, getSurveyDetail, updateSurvey } from '@/server/crm/surveysRepo'
import { surveyFailureResponse } from '@/server/crm/surveysHttp'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
  requireSessionUser,
} from '@/server/crm/http'

/**
 * GET    /api/surveys/:id -> survey view; aggregate results for advisor roles
 * PATCH  /api/surveys/:id -> edit configuration or close/reopen a survey
 * DELETE /api/surveys/:id -> delete a survey and its responses
 *
 * Configuration edits are refused after a response exists so stored answers
 * always match the questions that were shown. Access is recomputed from the
 * stored case on every request.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const { id } = await params
  const survey = await getSurveyDetail(auth.user, id)
  if (!survey) return errorResponse('not_found', 404)
  return NextResponse.json({ survey }, { headers: NO_STORE })
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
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
  const parsed = updateSurveyInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await updateSurvey(auth.user, id, parsed.data)
  if (!result.ok) return surveyFailureResponse(result.reason)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.survey.update',
    targetType: 'case_survey',
    targetId: result.survey.id,
    metadata: {
      caseId: result.survey.caseId,
      status: result.survey.status,
      configChanged:
        parsed.data.title !== undefined ||
        parsed.data.intro !== undefined ||
        parsed.data.milestone !== undefined ||
        parsed.data.retentionDays !== undefined ||
        parsed.data.questions !== undefined,
      changed: result.changed,
    },
  })
  return NextResponse.json(
    { survey: result.survey, changed: result.changed },
    { headers: NO_STORE },
  )
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-surveys',
    key: auth.user.id,
    ...SURVEY_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  const result = await deleteSurvey(auth.user, id)
  if (!result.ok) return surveyFailureResponse(result.reason)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.survey.delete',
    targetType: 'case_survey',
    targetId: result.surveyId,
    metadata: {
      caseId: result.caseId,
      deletedResponses: result.deletedResponses,
    },
  })
  return NextResponse.json({ ok: true, surveyId: result.surveyId }, { headers: NO_STORE })
}
