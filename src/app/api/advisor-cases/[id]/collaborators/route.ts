import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { CRM_CASE_WRITE_RATE_LIMIT, addCollaboratorInputSchema } from '@/server/crm/schema'
import { addCaseCollaborator } from '@/server/crm/repo'
import {
  NO_STORE,
  errorResponse,
  readJsonBody,
  requireAdvisorUser,
} from '@/server/crm/http'

/**
 * POST /api/advisor-cases/:id/collaborators -> explicitly share a case with
 * another advisor account by email. Only the assigned advisor or an admin may
 * share; the collaborator gains read access and can add notes.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'crm-cases',
    key: auth.user.id,
    ...CRM_CASE_WRITE_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const body = await readJsonBody(request)
  if (!body.ok) return body.response
  const parsed = addCollaboratorInputSchema.safeParse(body.data)
  if (!parsed.success) return errorResponse('invalid', 400)

  const { id } = await params
  const result = await addCaseCollaborator(auth.user, id, parsed.data.advisorEmail)
  if (!result.ok) {
    switch (result.reason) {
      case 'not_found':
        return errorResponse('not_found', 404)
      case 'forbidden':
        return errorResponse('forbidden', 403)
      case 'advisor_not_found':
        return errorResponse('advisor_not_found', 404)
      case 'invalid_target':
        return errorResponse('invalid_target', 400)
      case 'already_collaborator':
        return errorResponse('already_collaborator', 409)
    }
  }

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.case.share',
    targetType: 'advisor_case',
    targetId: result.caseId,
    metadata: { role: 'collaborator' },
  })
  return NextResponse.json(
    { ok: true, collaboratorId: result.collaboratorId },
    { status: 201, headers: NO_STORE },
  )
}
