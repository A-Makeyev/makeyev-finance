import { NextResponse } from 'next/server'
import { auditActor, recordAuditEvent } from '@/server/audit/log'
import { consumeRateLimit } from '@/server/ratelimit'
import { REPORT_EXPORT_RATE_LIMIT, reportToCsv } from '@/server/crm/reports'
import { getAdvisorReport } from '@/server/crm/reportsRepo'
import { errorResponse, requireAdvisorUser } from '@/server/crm/http'

/**
 * GET /api/advisor-reports/export -> CSV attachment of the same scoped report.
 *
 * The route uses the same session role check, scope query and pure report
 * builder as GET /api/advisor-reports, so the export cannot show wider data or
 * different totals. The file is a private attachment with no-store caching and
 * the audit record carries counts and scope only.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireAdvisorUser()
  if (!auth.ok) return auth.response

  const allowed = await consumeRateLimit({
    bucket: 'advisor-reports-export',
    key: auth.user.id,
    ...REPORT_EXPORT_RATE_LIMIT,
  })
  if (!allowed) return errorResponse('rate_limited', 429)

  const now = new Date()
  const view = await getAdvisorReport(auth.user, now)
  if (!view) return errorResponse('forbidden', 403)

  await recordAuditEvent({
    ...auditActor(auth.user),
    action: 'crm.report.export',
    targetType: 'advisor_report',
    targetId: auth.user.id,
    metadata: {
      scope: view.scope,
      cases: view.report.totals.cases,
      surveys: view.report.surveys.total,
    },
  })

  const csv = reportToCsv(view.report)
  const filename = `advisor-report-${now.toISOString().slice(0, 10)}.csv`
  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Length': String(Buffer.byteLength(csv, 'utf8')),
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}
