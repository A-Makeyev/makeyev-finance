import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  CHECKLIST_WRITE_RATE_LIMIT,
  createChecklistItemInputSchema,
} from '@/server/crm/documentsSchema'
import { createChecklistItem, listCaseChecklist } from '@/server/crm/documentsRepo'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
  requireSessionUser,
} from '@/server/crm/http'

/**
 * GET  /api/advisor-cases/:id/checklist -> document requests and file metadata
 * POST /api/advisor-cases/:id/checklist -> request a document from the client
 *
 * Reads follow the case access matrix, so the client sees requests on their
 * own case; creating a request is limited to the assigned advisor or an admin.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const { id } = await params
  const result = await listCaseChecklist(auth.user, id)
  if (!result) return errorResponse('not_found', 404)
  return NextResponse.json(result, { headers: NO_STORE })
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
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
  const parsed = createChecklistItemInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await createChecklistItem(auth.user, id, parsed.data)
  if (!result.ok) {
    switch (result.reason) {
      case 'not_found':
        return errorResponse('not_found', 404)
      case 'forbidden':
        return errorResponse('forbidden', 403)
      case 'item_limit':
        return errorResponse('item_limit', 409)
      default:
        return errorResponse('invalid', 400)
    }
  }

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.document.request',
    targetType: 'case_checklist_item',
    targetId: result.item.id,
    metadata: {
      caseId: id,
      docType: result.item.docType,
      required: result.item.required,
      hasDue: result.item.dueDate !== null,
    },
  })
  return NextResponse.json({ item: result.item }, { status: 201, headers: NO_STORE })
}
