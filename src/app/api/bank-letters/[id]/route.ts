import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  BANK_LETTER_WRITE_RATE_LIMIT,
  updateBankLetterInputSchema,
} from '@/server/crm/lettersSchema'
import { deleteBankLetter, updateBankLetter } from '@/server/crm/lettersRepo'
import { letterFailureResponse } from '@/server/crm/lettersHttp'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
} from '@/server/crm/http'

/**
 * PATCH  /api/bank-letters/:id -> edit recipient, subject, body or the chosen
 *                                official channel link (approval clears)
 * DELETE /api/bank-letters/:id -> delete one letter
 *
 * Only the assigned advisor or an admin on a non-revoked case can edit or
 * delete; the repo reloads the letter's case and authorizes every call.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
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
  const parsed = updateBankLetterInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await updateBankLetter(auth.user, id, parsed.data)
  if (!result.ok) return letterFailureResponse(result.reason)

  if (result.changed) {
    await recordAuditEvent({
      ...auditActor(auth.user),
      action: 'crm.bank_letter.update',
      targetType: 'case_bank_letter',
      targetId: result.letter.id,
      metadata: {
        caseId: result.caseId,
        status: result.letter.status,
        reopened: result.reopened,
        hasLink: result.letter.officialLink !== null,
        missingCount: result.letter.missingFields.length,
      },
    })
  }
  return NextResponse.json(
    { letter: result.letter, changed: result.changed, reopened: result.reopened },
    { headers: NO_STORE },
  )
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-bank-letters',
    key: auth.user.id,
    ...BANK_LETTER_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const { id } = await params
  const result = await deleteBankLetter(auth.user, id)
  if (!result.ok) return letterFailureResponse(result.reason)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.bank_letter.delete',
    targetType: 'case_bank_letter',
    targetId: result.letterId,
    metadata: { caseId: result.caseId, status: result.status },
  })
  return NextResponse.json({ ok: true }, { headers: NO_STORE })
}
