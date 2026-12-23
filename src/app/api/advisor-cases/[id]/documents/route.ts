import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  CASE_DOCUMENT_UPLOAD_RATE_LIMIT,
  MAX_CASE_DOCUMENT_BYTES,
  uploadCaseDocumentMetaSchema,
} from '@/server/crm/documentsSchema'
import { uploadCaseDocument } from '@/server/crm/documentsRepo'
import {
  NO_STORE,
  errorResponse,
  requireSessionUser,
} from '@/server/crm/http'

/**
 * POST /api/advisor-cases/:id/documents -> private file upload for a case
 *
 * Accepts multipart form data with `file` and optional `checklistItemId`,
 * `docType` and `title`. The repo decides who may upload (client owner,
 * assigned advisor or admin), sniffs the type from the file bytes and enforces
 * the size and count caps before anything is stored. The file is never logged.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function failureResponse(reason: string) {
  switch (reason) {
    case 'not_found':
      return errorResponse('not_found', 404)
    case 'item_not_found':
      return errorResponse('item_not_found', 404)
    case 'forbidden':
      return errorResponse('forbidden', 403)
    case 'too_large':
      return errorResponse('too_large', 400)
    case 'unsupported':
      return errorResponse('unsupported', 400)
    case 'empty':
      return errorResponse('empty', 400)
    case 'invalid_status':
      return errorResponse('invalid_status', 409)
    case 'file_limit':
    case 'case_limit':
    case 'case_quota':
    case 'item_limit':
      return errorResponse(reason, 409)
    default:
      return errorResponse('invalid', 400)
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'case-document-uploads',
    key: auth.user.id,
    ...CASE_DOCUMENT_UPLOAD_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return errorResponse('invalid', 400)
  }
  const file = form.get('file')
  if (!(file instanceof File) || file.size === 0) return errorResponse('invalid', 400)
  if (file.size > MAX_CASE_DOCUMENT_BYTES) return errorResponse('too_large', 400)

  const metaRaw: Record<string, unknown> = {}
  const checklistItemId = form.get('checklistItemId')
  if (typeof checklistItemId === 'string' && checklistItemId.trim()) {
    metaRaw.checklistItemId = checklistItemId.trim()
  }
  const docType = form.get('docType')
  if (typeof docType === 'string' && docType.trim()) metaRaw.docType = docType.trim()
  const title = form.get('title')
  if (typeof title === 'string' && title.trim()) metaRaw.title = title.trim()

  const parsed = uploadCaseDocumentMetaSchema.safeParse(metaRaw)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await uploadCaseDocument(auth.user, id, file, parsed.data)
  if (!result.ok) return failureResponse(result.reason)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.document.upload',
    targetType: 'case_document_file',
    targetId: result.file.id,
    metadata: {
      caseId: id,
      checklistItemId: result.file.checklistItemId,
      docType: result.file.docType,
      contentType: result.file.contentType,
      size: result.file.size,
    },
  })
  return NextResponse.json({ file: result.file }, { status: 201, headers: NO_STORE })
}
