import { beforeEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const repo = vi.hoisted(() => ({ getAdvisorReport: vi.fn() }))
const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/crm/reportsRepo', () => repo)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))

import { GET as getReport } from '@/app/api/advisor-reports/route'
import { GET as exportReport } from '@/app/api/advisor-reports/export/route'
import type { AdvisorReportView } from '@/server/crm/reportsRepo'

const ADVISOR = { id: 'advisor-1', name: 'Avi', email: 'avi@example.test', role: 'advisor' }
const ADMIN = { id: 'admin-1', name: 'Admin', email: 'admin@example.test', role: 'admin' }
const CLIENT = { id: 'client-1', name: 'Dana', email: 'dana@example.test', role: 'client' }

const VIEW: AdvisorReportView = {
  scope: 'shared',
  generatedAt: '2026-03-01T00:00:00.000Z',
  report: {
    totals: { cases: 2 },
    casesByStage: [{ stageId: 'documents', count: 2 }],
    tasks: { open: 3, overdue: 1 },
    workflow: {
      acceptedCases: 1,
      acceptanceAverageDays: 2,
      completedStageTransitions: 1,
      stageDurations: [{ stageId: 'documents', transitions: 1, averageDays: 2 }],
    },
    surveys: {
      total: 2,
      answered: 1,
      responseRatePercent: 50,
      responseRateLowSample: true,
      responses: 2,
      ratingCount: 2,
      ratingAverage: 4.5,
      ratingLowSample: true,
      choiceAnswers: 1,
      textAnswers: 1,
    },
  },
}

beforeEach(() => {
  vi.clearAllMocks()
  rate.consumeRateLimit.mockResolvedValue(true)
  audit.recordAuditEvent.mockResolvedValue(undefined)
  repo.getAdvisorReport.mockResolvedValue(VIEW)
})

describe('advisor report routes', () => {
  it('rejects signed-out and client requests on both routes', async () => {
    session.getServerSession.mockResolvedValue(null)
    expect((await getReport()).status).toBe(401)
    expect((await exportReport()).status).toBe(401)
    expect(repo.getAdvisorReport).not.toHaveBeenCalled()

    session.getServerSession.mockResolvedValue({ user: CLIENT })
    expect((await getReport()).status).toBe(403)
    expect((await exportReport()).status).toBe(403)
    expect(repo.getAdvisorReport).not.toHaveBeenCalled()
  })

  it('returns the scoped report for an advisor and passes the same actor to the scope query', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    const response = await getReport()
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual(VIEW)
    expect(repo.getAdvisorReport).toHaveBeenCalledWith({ id: ADVISOR.id, role: 'advisor' })
  })

  it('exports a private CSV attachment from the same scoped report and audits counts only', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    const response = await exportReport()
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/csv; charset=utf-8')
    expect(response.headers.get('content-disposition')).toMatch(/^attachment;/)
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    const csv = await response.text()
    expect(csv).toContain('cases,total,,2')
    expect(csv).toContain('tasks,overdue,,1')
    expect(csv).toContain('surveys,response_rate_percent,,50')
    expect(csv).toContain('surveys,rating_average,,4.5')
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'advisor-reports-export',
      key: ADVISOR.id,
      windowSeconds: 60,
      max: 30,
    })
    expect(repo.getAdvisorReport).toHaveBeenCalledWith({ id: ADVISOR.id, role: 'advisor' }, expect.any(Date))
    const record = audit.recordAuditEvent.mock.calls[0][0] as {
      action: string
      metadata: Record<string, unknown>
    }
    expect(record.action).toBe('crm.report.export')
    expect(record.metadata).toEqual({ scope: 'shared', cases: 2, surveys: 2 })
  })

  it('applies the admin scope and returns rate_limited when the export bucket is full', async () => {
    session.getServerSession.mockResolvedValue({ user: ADMIN })
    repo.getAdvisorReport.mockResolvedValueOnce({ ...VIEW, scope: 'admin' })
    const response = await exportReport()
    expect(response.status).toBe(200)
    const record = audit.recordAuditEvent.mock.calls[0][0] as {
      metadata: Record<string, unknown>
    }
    expect(record.metadata.scope).toBe('admin')

    rate.consumeRateLimit.mockResolvedValueOnce(false)
    expect((await exportReport()).status).toBe(429)
    expect(audit.recordAuditEvent).toHaveBeenCalledTimes(1)
  })

  it('refuses a report for a caller the repository does not authorize', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    repo.getAdvisorReport.mockResolvedValueOnce(null)
    expect((await getReport()).status).toBe(403)
    repo.getAdvisorReport.mockResolvedValueOnce(null)
    expect((await exportReport()).status).toBe(403)
  })
})
