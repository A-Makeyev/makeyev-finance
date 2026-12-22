import { NextResponse } from 'next/server'
import { clientMixesQuerySchema } from '@/server/crm/schema'
import { findClientMixOptions } from '@/server/crm/repo'
import { NO_STORE, errorResponse, requireAdvisorUser } from '@/server/crm/http'

/**
 * GET /api/advisor-cases/client-mixes?clientEmail=... -> admin only lookup of a
 * client account's saved mix labels, used to create a case for that client.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response
  if (auth.user.role !== 'admin') return errorResponse('forbidden', 403)

  const url = new URL(request.url)
  const params: Record<string, string> = {}
  url.searchParams.forEach((value, key) => {
    if (!(key in params)) params[key] = value
  })
  const parsed = clientMixesQuerySchema.safeParse(params)
  if (!parsed.success) return errorResponse('invalid', 400)

  const options = await findClientMixOptions(parsed.data.clientEmail)
  if (!options) return errorResponse('client_not_found', 404)
  return NextResponse.json(options, { headers: NO_STORE })
}
