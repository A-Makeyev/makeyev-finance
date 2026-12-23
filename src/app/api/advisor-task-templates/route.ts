import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { TASK_TEMPLATE_RATE_LIMIT, taskTemplateInputSchema } from '@/server/crm/tasks'
import { createTaskTemplate, listTaskTemplates } from '@/server/crm/tasksRepo'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
} from '@/server/crm/http'

/**
 * GET  /api/advisor-task-templates -> the signed-in advisor's own templates
 * POST /api/advisor-task-templates -> create a template
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response
  const templates = await listTaskTemplates(auth.user)
  return NextResponse.json({ templates }, { headers: NO_STORE })
}

export async function POST(request: Request) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-task-templates',
    key: auth.user.id,
    ...TASK_TEMPLATE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = taskTemplateInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const result = await createTaskTemplate(auth.user, parsed.data)
  if (!result.ok) {
    if (result.reason === 'template_limit') return errorResponse('template_limit', 409)
    if (result.reason === 'invalid_stage') return errorResponse('invalid_stage', 400)
    return errorResponse('forbidden', 403)
  }

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.task_template.update',
    targetType: 'advisor_task_template',
    targetId: result.template.id,
    metadata: { itemCount: result.template.items.length, created: true },
  })
  return NextResponse.json({ template: result.template }, { status: 201, headers: NO_STORE })
}
