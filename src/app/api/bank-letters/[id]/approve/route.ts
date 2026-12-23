import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  BANK_LETTER_WRITE_RATE_LIMIT,
  approveBankLetterInputSchema,
} from '@/server/crm/lettersSchema'
import { approveBankLetter } from '@/server/crm/lettersRepo'
import { letterFailureResponse } from '@/server/crm/lettersHttp'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
} from '@/server/crm/http'

/**
 * POST /api/bank-letters/:id/approve -> review approval for export.
 *
 * When the draft still has missing fields the request must carry
 * `acknowledgeMissing: true`. Approval stores the template version, snapshot
 * hash, content hash, approver and time.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-bank-letters',
    key: auth.user.id,
    ...BANK_LETTER_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = approveBankLetterInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await approveBankLetter(auth.user, id, parsed.data)
  if (!result.ok) return letterFailureResponse(result.reason)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.bank_letter.approve',
    targetType: 'case_bank_letter',
    targetId: result.letter.id,
    metadata: {
      caseId: result.caseId,
      status: result.letter.status,
      templateVersion: result.letter.approvedTemplateVersion,
      missingCount: result.missingCount,
      acknowledgeMissing: result.acknowledgeMissing,
      hasHashes: result.letter.snapshotHash !== null && result.letter.contentHash !== null,
    },
  })
  return NextResponse.json(
    {
      letter: result.letter,
      missingCount: result.missingCount,
      acknowledgeMissing: result.acknowledgeMissing,
    },
    { headers: NO_STORE },
  )
}
