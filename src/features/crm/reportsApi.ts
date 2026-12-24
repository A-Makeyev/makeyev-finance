'use client'

import { useQuery } from '@tanstack/react-query'

/** Client access to the scoped advisor report. The server owns the scope. */

export interface AdvisorReport {
  totals: { cases: number }
  casesByStage: Array<{ stageId: string; count: number }>
  tasks: { open: number; overdue: number }
  workflow: {
    acceptedCases: number
    acceptanceAverageDays: number | null
    completedStageTransitions: number
    stageDurations: Array<{ stageId: string; transitions: number; averageDays: number }>
  }
  surveys: {
    total: number
    answered: number
    responseRatePercent: number | null
    responseRateLowSample: boolean
    responses: number
    ratingCount: number
    ratingAverage: number | null
    ratingLowSample: boolean
    choiceAnswers: number
    textAnswers: number
  }
}

export interface AdvisorReportView {
  report: AdvisorReport
  scope: 'admin' | 'shared'
  generatedAt: string
}

export const ADVISOR_REPORT_EXPORT_URL = '/api/advisor-reports/export'

export function useAdvisorReport(enabled = true) {
  return useQuery({
    queryKey: ['advisor-reports'] as const,
    queryFn: async (): Promise<AdvisorReportView> => {
      const response = await fetch('/api/advisor-reports', { method: 'GET' })
      if (!response.ok) throw new Error('report_failed')
      return (await response.json()) as AdvisorReportView
    },
    enabled,
    staleTime: 15_000,
  })
}
