import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { CASE_DOCUMENT_WRITE_RATE_LIMIT } from '@/server/crm/documentsSchema'
import { deleteCaseDocumentFile, getCaseDocumentFile } from '@/server/crm/documentsRepo'
import { NO_STORE, errorResponse, requireSessionUser } from '@/server/crm/http'

/**
 * GET    /api/case-documents/:id -> private attachment download
 * DELETE /api/case-documents/:id -> delete one file
 *
 * Downloads require a session and case access. The bytes are sent as an
 * attachment with nosniff and private, no-store caching; a missing or foreign
 * id answers 404 so ids cannot be probed. There is no public or token URL.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const { id } = await params
  const file = await getCaseDocumentFile(auth.user, id).catch(() => null)
  if (!file) return errorResponse('not_found', 404)

  return new NextResponse(new Uint8Array(file.data), {
    status: 200,
    headers: {
      'Content-Type': file.contentType,
      'Content-Length': String(file.data.length),
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-documents',
    key: auth.user.id,
    ...CASE_DOCUMENT_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  const result = await deleteCaseDocumentFile(auth.user, id)
  if (!result.ok) {
    if (result.reason === 'not_found') return errorResponse('not_found', 404)
    if (result.reason === 'forbidden') return errorResponse('forbidden', 403)
    return errorResponse('invalid', 400)
  }

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.document.file_delete',
    targetType: 'case_document_file',
    targetId: result.fileId,
    metadata: { caseId: result.caseId, checklistItemId: result.checklistItemId },
  })
  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}
