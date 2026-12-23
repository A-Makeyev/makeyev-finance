import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { createTaskInputSchema, TASK_WRITE_RATE_LIMIT } from '@/server/crm/tasks'
import { createTask, listCaseTasks } from '@/server/crm/tasksRepo'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
  requireSessionUser,
} from '@/server/crm/http'

/**
 * GET  /api/advisor-cases/:id/tasks -> tasks on a case the caller can view
 * POST /api/advisor-cases/:id/tasks -> create a task on a case the caller manages
 *
 * Reads follow the case access matrix, so a client sees tasks on their own
 * case read-only. Writes require the assigned advisor or an admin, and the
 * repo recomputes access from the stored case on every call.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const { id } = await params
  const result = await listCaseTasks(auth.user, id)
  if (!result) return errorResponse('not_found', 404)
  return NextResponse.json(
    { tasks: result.tasks, access: result.access, canManage: result.canManage },
    { headers: NO_STORE },
  )
}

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
  const parsed = createTaskInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await createTask(auth.user, id, parsed.data)
  if (!result.ok) {
    switch (result.reason) {
      case 'not_found':
        return errorResponse('not_found', 404)
      case 'forbidden':
        return errorResponse('forbidden', 403)
      case 'invalid_stage':
        return errorResponse('invalid_stage', 400)
      case 'owner_not_found':
        return errorResponse('owner_not_found', 404)
      case 'invalid_owner':
        return errorResponse('invalid_owner', 400)
      case 'reminder_requires_due':
        return errorResponse('reminder_requires_due', 400)
      default:
        return errorResponse('invalid', 400)
    }
  }

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.task.create',
    targetType: 'advisor_task',
    targetId: result.task.id,
    metadata: {
      caseId: id,
      priority: result.task.priority,
      status: result.task.status,
      hasDue: result.task.dueAt !== null,
      reminder: result.task.remindAt !== null,
    },
  })
  return NextResponse.json({ task: result.task }, { status: 201, headers: NO_STORE })
}
