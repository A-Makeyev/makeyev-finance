import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  SURVEY_RESPONSE_RATE_LIMIT,
  submitSurveyResponseInputSchema,
} from '@/server/crm/surveys'
import { listSurveyResponses, submitSurveyResponse } from '@/server/crm/surveysRepo'
import { surveyFailureResponse } from '@/server/crm/surveysHttp'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
  requireSessionUser,
} from '@/server/crm/http'

/**
 * GET  /api/surveys/:id/responses -> active responses for advisor roles only
 * POST /api/surveys/:id/responses -> the case client submits one response
 *
 * A response requires explicit consent and stores the chosen attribution.
 * Anonymous responses never return the client's name or email; only the
 * boolean attribution is exposed. Clients cannot read this endpoint.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const { id } = await params
  const result = await listSurveyResponses(auth.user, id)
  if (!result.ok) return surveyFailureResponse(result.reason)
  return NextResponse.json({ responses: result.responses }, { headers: NO_STORE })
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-survey-responses',
    key: auth.user.id,
    ...SURVEY_RESPONSE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = submitSurveyResponseInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await submitSurveyResponse(auth.user, id, parsed.data)
  if (!result.ok) return surveyFailureResponse(result.reason)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.survey.response.submit',
    targetType: 'case_survey',
    targetId: result.surveyId,
    metadata: {
      caseId: result.caseId,
      attribution: result.attribution,
      attributed: result.attribution === 'named',
    },
  })
  return NextResponse.json(
    {
      ok: true,
      response: {
        submittedAt: result.submittedAt,
        expiresAt: result.expiresAt,
        attribution: result.attribution,
      },
    },
    { status: 201, headers: NO_STORE },
  )
}
