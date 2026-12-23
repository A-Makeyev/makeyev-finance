import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import {
  BANK_LETTER_CREATE_RATE_LIMIT,
  createBankLetterInputSchema,
} from '@/server/crm/lettersSchema'
import { createBankLetter, listCaseBankLetters } from '@/server/crm/lettersRepo'
import { letterFailureResponse } from '@/server/crm/lettersHttp'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
  requireSessionUser,
} from '@/server/crm/http'

/**
 * GET  /api/advisor-cases/:id/bank-letters -> letters visible to the caller
 * POST /api/advisor-cases/:id/bank-letters -> create a draft from deal values
 *
 * Any case viewer can list; clients and collaborators receive approved letters
 * only. Creating a draft is limited to the assigned advisor or an admin on a
 * non-revoked case, and the snapshot is captured server-side.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSessionUser()
  if (!auth.ok) return auth.response

  const { id } = await params
  const result = await listCaseBankLetters(auth.user, id)
  if (!result) return errorResponse('not_found', 404)
  return NextResponse.json(result, { headers: NO_STORE })
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-bank-letters-create',
    key: auth.user.id,
    ...BANK_LETTER_CREATE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = createBankLetterInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await createBankLetter(auth.user, id, parsed.data)
  if (!result.ok) return letterFailureResponse(result.reason)

  const letter = result.letter
  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.bank_letter.create',
    targetType: 'case_bank_letter',
    targetId: letter.id,
    metadata: {
      caseId: result.caseId,
      templateId: letter.templateId,
      templateVersion: letter.templateVersion,
      locale: letter.locale,
      missingCount: letter.missingFields.length,
      hasLink: letter.officialLink !== null,
    },
  })
  return NextResponse.json({ letter }, { status: 201, headers: NO_STORE })
}
