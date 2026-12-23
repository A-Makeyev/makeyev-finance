import { NextResponse } from 'next/server'
import { getPersonalTaskSummary, getTeamWorkload } from '@/server/crm/tasksRepo'
import { NO_STORE, requireAdvisorUser } from '@/server/crm/http'

/**
 * GET /api/advisor-workload -> personal task counts plus the counts-only team
 * workload report. Admins see every advisor; advisors see themselves and the
 * advisors they share an active case with. No client or task details are
 * returned by this route.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const now = new Date()
  const [personal, team] = await Promise.all([
    getPersonalTaskSummary(auth.user, now),
    getTeamWorkload(auth.user, now),
  ])
  return NextResponse.json(
    {
      personal: {
        open: personal.open,
        overdue: personal.overdue,
        dueSoon: personal.dueSoon,
        completedLast30Days: personal.completedLast30Days,
      },
      team,
      scope: auth.user.role === 'admin' ? 'admin' : 'shared',
    },
    { headers: NO_STORE },
  )
}
