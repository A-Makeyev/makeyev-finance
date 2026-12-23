import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { BANK_LETTER_WRITE_RATE_LIMIT } from '@/server/crm/lettersSchema'
import { regenerateBankLetter } from '@/server/crm/lettersRepo'
import { letterFailureResponse } from '@/server/crm/lettersHttp'
import { NO_STORE, errorResponse, requireAdvisorUser } from '@/server/crm/http'

/**
 * POST /api/bank-letters/:id/regenerate -> capture a fresh snapshot from the
 * current saved mix and checklist and rebuild the default draft text.
 *
 * Only drafts can be rebuilt; an approved letter must be edited (which clears
 * approval) before it can change.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-bank-letters',
    key: auth.user.id,
    ...BANK_LETTER_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  const result = await regenerateBankLetter(auth.user, id)
  if (!result.ok) return letterFailureResponse(result.reason)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.bank_letter.update',
    targetType: 'case_bank_letter',
    targetId: result.letter.id,
    metadata: {
      caseId: result.caseId,
      status: result.letter.status,
      regenerated: true,
      missingCount: result.missingCount,
      templateVersion: result.letter.templateVersion,
    },
  })
  return NextResponse.json(
    { letter: result.letter, missingCount: result.missingCount },
    { headers: NO_STORE },
  )
}
