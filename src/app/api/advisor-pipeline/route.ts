import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  CRM_PIPELINE_RATE_LIMIT,
  updatePipelineInputSchema,
} from '@/server/crm/schema'
import { getAdvisorPipeline, saveAdvisorPipeline } from '@/server/crm/repo'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
} from '@/server/crm/http'

/**
 * GET /api/advisor-pipeline -> the signed-in advisor's pipeline stages
 * PUT /api/advisor-pipeline -> replace the stage list (add, rename, reorder,
 *                              remove). A stage still used by a case cannot
 *                              be removed.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response
  const stages = await getAdvisorPipeline(auth.user.id)
  return NextResponse.json({ stages }, { headers: NO_STORE })
}

export async function PUT(request: Request) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-pipeline',
    key: auth.user.id,
    ...CRM_PIPELINE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = updatePipelineInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const result = await saveAdvisorPipeline(auth.user.id, parsed.data.stages)
  if (!result.ok) return errorResponse('stage_in_use', 409)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.pipeline.update',
    targetType: 'advisor_pipeline',
    targetId: auth.user.id,
    metadata: { stageCount: result.stages.length },
  })
  return NextResponse.json({ stages: result.stages }, { headers: NO_STORE })
}
