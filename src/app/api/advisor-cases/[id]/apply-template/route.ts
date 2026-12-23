import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { TASK_WRITE_RATE_LIMIT, applyTemplateInputSchema } from '@/server/crm/tasks'
import { applyTaskTemplate } from '@/server/crm/tasksRepo'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
} from '@/server/crm/http'

/**
 * POST /api/advisor-cases/:id/apply-template
 *
 * Creates one independent task per template item, owned by the applying
 * advisor, with due times relative to the apply date. The case access check
 * runs in the repo before anything is inserted.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-tasks',
    key: auth.user.id,
    ...TASK_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = applyTemplateInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await applyTaskTemplate(auth.user, id, parsed.data)
  if (!result.ok) {
    switch (result.reason) {
      case 'not_found':
        return errorResponse('not_found', 404)
      case 'forbidden':
        return errorResponse('forbidden', 403)
      case 'template_not_found':
        return errorResponse('template_not_found', 404)
      case 'invalid_stage':
        return errorResponse('invalid_stage', 400)
      case 'invalid_owner':
        return errorResponse('invalid_owner', 400)
      default:
        return errorResponse('invalid', 400)
    }
  }

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.task_template.apply',
    targetType: 'advisor_case',
    targetId: id,
    metadata: {
      templateId: result.templateId,
      taskCount: result.tasks.length,
    },
  })
  return NextResponse.json(
    { tasks: result.tasks, taskCount: result.tasks.length },
    { status: 201, headers: NO_STORE },
  )
}
