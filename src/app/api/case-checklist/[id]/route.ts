import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  CHECKLIST_WRITE_RATE_LIMIT,
  updateChecklistItemInputSchema,
} from '@/server/crm/documentsSchema'
import { deleteChecklistItem, updateChecklistItem } from '@/server/crm/documentsRepo'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
} from '@/server/crm/http'

/**
 * PATCH  /api/case-checklist/:id -> review or edit a document request
 * DELETE /api/case-checklist/:id -> remove a request and its files
 *
 * Only the assigned advisor or an admin can review; the repo reloads the
 * item's case and validates every status transition on the server.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function failureResponse(reason: string) {
  switch (reason) {
    case 'not_found':
      return errorResponse('not_found', 404)
    case 'forbidden':
      return errorResponse('forbidden', 403)
    case 'invalid_transition':
      return errorResponse('invalid_transition', 400)
    case 'item_limit':
      return errorResponse('item_limit', 409)
    default:
      return errorResponse('invalid', 400)
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-documents',
    key: auth.user.id,
    ...CHECKLIST_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = updateChecklistItemInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await updateChecklistItem(auth.user, id, parsed.data)
  if (!result.ok) return failureResponse(result.reason)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.document.review',
    targetType: 'case_checklist_item',
    targetId: result.item.id,
    metadata: {
      caseId: result.caseId,
      status: result.item.status,
      changed: result.changed,
      docType: result.item.docType,
      hasNote: result.item.note !== null,
    },
  })
  return NextResponse.json(
    { item: result.item, changed: result.changed },
    { headers: NO_STORE },
  )
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-documents',
    key: auth.user.id,
    ...CHECKLIST_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  const result = await deleteChecklistItem(auth.user, id)
  if (!result.ok) return failureResponse(result.reason)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.document.delete',
    targetType: 'case_checklist_item',
    targetId: result.itemId,
    metadata: { caseId: result.caseId, removedFiles: result.removedFiles },
  })
  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}
