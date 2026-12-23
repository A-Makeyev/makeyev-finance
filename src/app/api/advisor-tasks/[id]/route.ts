import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { TASK_WRITE_RATE_LIMIT, updateTaskInputSchema } from '@/server/crm/tasks'
import { deleteTask, updateTask } from '@/server/crm/tasksRepo'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
} from '@/server/crm/http'

/**
 * PATCH  /api/advisor-tasks/:id -> edit, complete, cancel, reassign or change
 *                                  a task's reminder
 * DELETE /api/advisor-tasks/:id -> remove the task
 *
 * Only the assigned advisor or an admin can write; the repo loads the task's
 * case and recomputes access on every call.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function taskFailureResponse(reason: string) {
  switch (reason) {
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

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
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
  const parsed = updateTaskInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await updateTask(auth.user, id, parsed.data)
  if (!result.ok) return taskFailureResponse(result.reason)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: parsed.data.status !== undefined ? 'crm.task.complete' : 'crm.task.update',
    targetType: 'advisor_task',
    targetId: result.task.id,
    metadata: {
      caseId: result.caseId,
      status: result.task.status,
      changed: result.changed,
      priority: result.task.priority,
      hasDue: result.task.dueAt !== null,
      reminder: result.task.remindAt !== null,
    },
  })
  return NextResponse.json(
    { task: result.task, changed: result.changed },
    { headers: NO_STORE },
  )
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-tasks',
    key: auth.user.id,
    ...TASK_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  const result = await deleteTask(auth.user, id)
  if (!result.ok) return taskFailureResponse(result.reason)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.task.delete',
    targetType: 'advisor_task',
    targetId: result.taskId,
    metadata: { caseId: result.caseId },
  })
  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}
