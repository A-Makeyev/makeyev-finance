import { NextResponse } from 'next/server'
import { parseTaskListQuery } from '@/server/crm/tasks'
import { listMyTasks } from '@/server/crm/tasksRepo'
import { NO_STORE, errorResponse, requireAdvisorUser } from '@/server/crm/http'

/**
 * GET /api/advisor-tasks -> the signed-in advisor's own tasks across the
 * cases they can still access, with filter and pagination.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const params = new URL(request.url).searchParams
  const query = parseTaskListQuery(Object.fromEntries(params.entries()))
  if (!query) return errorResponse('invalid', 400)

  const result = await listMyTasks(auth.user, query)
  if (!result) return errorResponse('forbidden', 403)
  return NextResponse.json(result, { headers: NO_STORE })
}
