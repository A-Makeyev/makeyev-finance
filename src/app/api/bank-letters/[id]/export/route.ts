import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { BANK_LETTER_EXPORT_RATE_LIMIT } from '@/server/crm/lettersSchema'
import { getBankLetterForExport } from '@/server/crm/lettersRepo'
import { letterFailureResponse } from '@/server/crm/lettersHttp'
import { NO_STORE, errorResponse, requireSessionUser } from '@/server/crm/http'

/**
 * GET /api/bank-letters/:id/export -> approved package attachment.
 *
 * The package renders only from the stored approved letter and frozen snapshot.
 * Drafts are refused. The response is an attachment with nosniff and private,
 * no-store caching; the route records an audit event with ids and flags only.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-bank-letters-export',
    key: auth.user.id,
    ...BANK_LETTER_EXPORT_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  const result = await getBankLetterForExport(auth.user, id)
  if (!result.ok) return letterFailureResponse(result.reason)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.bank_letter.export',
    targetType: 'case_bank_letter',
    targetId: result.letterId,
    metadata: {
      caseId: result.caseId,
      status: result.status,
      templateVersion: result.templateVersion,
    },
  })

  return new NextResponse(result.html, {
    status: 200,
    headers: {
      ...NO_STORE,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': String(Buffer.byteLength(result.html, 'utf8')),
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(result.filename)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}
