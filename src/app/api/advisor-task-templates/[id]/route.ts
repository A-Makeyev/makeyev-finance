import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { TASK_TEMPLATE_RATE_LIMIT, taskTemplateInputSchema } from '@/server/crm/tasks'
import { deleteTaskTemplate, updateTaskTemplate } from '@/server/crm/tasksRepo'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
} from '@/server/crm/http'

/**
 * PUT    /api/advisor-task-templates/:id -> replace name and items
 * DELETE /api/advisor-task-templates/:id -> delete the caller's own template
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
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

  const { id } = await params
  const result = await updateTaskTemplate(auth.user, id, parsed.data)
  if (!result.ok) {
    if (result.reason === 'template_not_found') return errorResponse('not_found', 404)
    if (result.reason === 'invalid_stage') return errorResponse('invalid_stage', 400)
    return errorResponse('forbidden', 403)
  }

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.task_template.update',
    targetType: 'advisor_task_template',
    targetId: result.template.id,
    metadata: { itemCount: result.template.items.length, created: false },
  })
  return NextResponse.json({ template: result.template }, { headers: NO_STORE })
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-task-templates',
    key: auth.user.id,
    ...TASK_TEMPLATE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  const result = await deleteTaskTemplate(auth.user, id)
  if (!result.ok) {
    return result.reason === 'template_not_found'
      ? errorResponse('not_found', 404)
      : errorResponse('forbidden', 403)
  }

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.task_template.update',
    targetType: 'advisor_task_template',
    targetId: result.templateId,
    metadata: { deleted: true },
  })
  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}
