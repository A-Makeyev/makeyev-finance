import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { createTask, type TaskFailure } from '@/server/crm/tasksRepo'
import { createTaskInputSchema } from '@/server/crm/tasks'
import {
  API_IDEMPOTENCY_HEADER,
  API_VERSION,
  hashApiRequest,
  isValidIdempotencyKey,
} from '@/server/api/contract'
import {
  API_NO_STORE,
  apiErrorResponse,
  apiOwnerActor,
  authorizeApiRequest,
  readApiJsonBody,
  runApiOperation,
} from '@/server/api/http'
import {
  claimIdempotencyKey,
  completeIdempotencyKey,
  releaseIdempotencyKey,
} from '@/server/api/idempotencyRepo'

/**
 * POST /api/v1/cases/:id/tasks -> create a workflow task on a managed case.
 *
 * Requires tasks:write, an advisor or admin owner role and the write rate
 * limit. The Idempotency-Key header is required: the first request claims the
 * key, stores the completed response for 24 hours, and a retry with the same
 * key and body replays it without creating a second task. A different body
 * under the same key answers 409, and a concurrent duplicate gets 409 while
 * the first request is still running. Failed requests release the claim so a
 * corrected retry is not blocked. Only ids, flags and counts are audited.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function failureResponse(reason: TaskFailure, requestId: string) {
  switch (reason) {
    case 'not_found':
      return apiErrorResponse('not_found', 'The case was not found.', 404, requestId)
    case 'forbidden':
      return apiErrorResponse('forbidden', 'This key owner cannot add tasks to this case.', 403, requestId)
    case 'invalid_stage':
      return apiErrorResponse('invalid_stage', 'The stage is not on the pipeline.', 400, requestId)
    case 'owner_not_found':
      return apiErrorResponse('owner_not_found', 'The task owner was not found.', 404, requestId)
    case 'invalid_owner':
      return apiErrorResponse('invalid_owner', 'The task owner does not have case access.', 400, requestId)
    case 'reminder_requires_due':
      return apiErrorResponse('reminder_requires_due', 'A reminder requires a due time.', 400, requestId)
    default:
      return apiErrorResponse('invalid_body', 'The task input is invalid.', 400, requestId)
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeApiRequest(request, {
    scope: 'tasks:write',
    minRole: 'advisor',
    write: true,
  })
  if (!auth.ok) return auth.response

  return runApiOperation('tasks.create', auth.auth, async () => {
    const rawKey = (request.headers.get(API_IDEMPOTENCY_HEADER) ?? '').trim()
    if (rawKey.length === 0) {
      return apiErrorResponse(
        'idempotency_key_required',
        'Send an Idempotency-Key header with this write request.',
        400,
        auth.auth.requestId,
      )
    }
    if (!isValidIdempotencyKey(rawKey)) {
      return apiErrorResponse(
        'invalid_idempotency_key',
        'The Idempotency-Key must be 8 to 100 letters, digits, underscores or hyphens.',
        400,
        auth.auth.requestId,
      )
    }

    const body = await readApiJsonBody(request, auth.auth.requestId)
    if (!body.ok) return body.response
    const parsed = createTaskInputSchema.safeParse(body.data)
    if (!parsed.success) {
      return apiErrorResponse(
        'invalid_body',
        'The task input is invalid.',
        400,
        auth.auth.requestId,
      )
    }

    const { id } = await params
    const requestHash = hashApiRequest('POST', `/api/v1/cases/${id}/tasks`, body.data)
    const now = new Date()
    const claim = await claimIdempotencyKey({
      credentialId: auth.auth.credentialId,
      key: rawKey,
      requestHash,
      now,
    })
    if (claim.outcome === 'conflict') {
      return apiErrorResponse(
        'idempotency_conflict',
        'This Idempotency-Key was already used with a different request.',
        409,
        auth.auth.requestId,
      )
    }
    if (claim.outcome === 'in_progress') {
      return apiErrorResponse(
        'idempotency_in_progress',
        'A request with this Idempotency-Key is still being processed.',
        409,
        auth.auth.requestId,
      )
    }
    if (claim.outcome === 'replay') {
      return new NextResponse(claim.body, {
        status: claim.statusCode,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          ...API_NO_STORE,
          'X-Request-Id': auth.auth.requestId,
          'X-API-Version': API_VERSION,
          'Idempotent-Replayed': 'true',
        },
      })
    }

    let result
    try {
      result = await createTask(apiOwnerActor(auth.auth), id, parsed.data, now)
    } catch (error) {
      try {
        await releaseIdempotencyKey(auth.auth.credentialId, rawKey)
      } catch {
        // The claim expires with its TTL; never mask the original failure.
      }
      throw error
    }
    if (!result.ok) {
      try {
        await releaseIdempotencyKey(auth.auth.credentialId, rawKey)
      } catch (error) {
        console.error(
          `[api] tasks.create release failed requestId=${auth.auth.requestId}: ${
            error instanceof Error ? error.name : 'unknown error'
          }`,
        )
      }
      return failureResponse(result.reason, auth.auth.requestId)
    }

    const responseBody = JSON.stringify({
      apiVersion: API_VERSION,
      requestId: auth.auth.requestId,
      task: result.task,
    })
    try {
      const stored = await completeIdempotencyKey({
        credentialId: auth.auth.credentialId,
        key: rawKey,
        requestHash,
        statusCode: 201,
        body: responseBody,
        now: new Date(),
      })
      if (!stored) {
        console.error(
          `[api] tasks.create idempotency store missed requestId=${auth.auth.requestId}`,
        )
      }
    } catch (error) {
      console.error(
        `[api] tasks.create idempotency store failed requestId=${auth.auth.requestId}: ${
          error instanceof Error ? error.name : 'unknown error'
        }`,
      )
    }

    await recordAuditEvent({
      ...auditActor(auth.auth.owner),
      action: 'crm.task.create',
      targetType: 'advisor_task',
      targetId: result.task.id,
      metadata: {
        caseId: id,
        priority: result.task.priority,
        status: result.task.status,
        hasDue: result.task.dueAt !== null,
        reminder: result.task.remindAt !== null,
        source: 'api_key',
        credentialId: auth.auth.credentialId,
      },
    })

    return new NextResponse(responseBody, {
      status: 201,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        ...API_NO_STORE,
        'X-Request-Id': auth.auth.requestId,
        'X-API-Version': API_VERSION,
        'Idempotency-Key': rawKey,
      },
    })
  })
}
