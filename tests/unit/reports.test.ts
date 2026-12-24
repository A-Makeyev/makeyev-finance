import { describe, expect, it } from 'vitest'
import {
  buildAdvisorReport,
  reportToCsv,
  type AdvisorReportInput,
  type AdvisorReport,
} from '@/server/crm/reports'
import type { SurveyQuestion } from '@/server/crm/surveys'

const NOW = new Date('2026-02-01T00:00:00.000Z')

const QUESTIONS: SurveyQuestion[] = [
  { id: 'q1', prompt: 'Rate the process', type: 'rating', required: true, options: [] },
  {
    id: 'q2',
    prompt: 'Best step',
    type: 'singleChoice',
    required: false,
    options: ['Documents', 'Offer'],
  },
  { id: 'q3', prompt: 'Comments', type: 'text', required: false, options: [] },
]

function input(): AdvisorReportInput {
  return {
    cases: [
      {
        id: 'case-a',
        stageId: 'documents',
        status: 'active',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        acceptedAt: new Date('2026-01-03T12:00:00.000Z'),
        stageChanges: [
          { stageId: 'documents', at: new Date('2026-01-05T00:00:00.000Z') },
          { stageId: 'offers', at: new Date('2026-01-07T12:00:00.000Z') },
          { stageId: 'submitted', at: new Date('2026-01-08T00:00:00.000Z') },
        ],
      },
      {
        id: 'case-b',
        stageId: 'submitted',
        status: 'pending',
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
        acceptedAt: null,
        stageChanges: [],
      },
      {
        id: 'case-c',
        stageId: 'documents',
        status: 'active',
        createdAt: new Date('2026-01-04T00:00:00.000Z'),
        acceptedAt: new Date('2026-01-04T00:00:00.000Z'),
        stageChanges: [{ stageId: 'documents', at: new Date('2026-01-06T00:00:00.000Z') }],
      },
    ],
    tasks: [
      { status: 'open', dueAt: new Date('2026-01-31T23:59:59.999Z') },
      // Exactly at now: open but not overdue.
      { status: 'open', dueAt: new Date('2026-02-01T00:00:00.000Z') },
      { status: 'open', dueAt: new Date('2026-02-05T00:00:00.000Z') },
      { status: 'open', dueAt: null },
      { status: 'done', dueAt: new Date('2026-01-01T00:00:00.000Z') },
      { status: 'cancelled', dueAt: new Date('2026-01-01T00:00:00.000Z') },
    ],
    surveys: [
      {
        id: 'survey-1',
        caseId: 'case-a',
        milestone: 'documents',
        status: 'open',
        questions: QUESTIONS,
        responses: [
          {
            answers: [
              { questionId: 'q1', value: 5 },
              { questionId: 'q2', value: 'Documents' },
              { questionId: 'q3', value: 'Great' },
            ],
            expiresAt: new Date('2026-03-01T00:00:00.000Z'),
          },
          {
            answers: [
              { questionId: 'q1', value: 4 },
              { questionId: 'q2', value: 'Documents' },
            ],
            expiresAt: new Date('2026-03-01T00:00:00.000Z'),
          },
          {
            // Expired exactly at now.
            answers: [
              { questionId: 'q1', value: 1 },
              { questionId: 'q2', value: 'Offer' },
              { questionId: 'q3', value: 'Old' },
            ],
            expiresAt: new Date('2026-02-01T00:00:00.000Z'),
          },
        ],
      },
      {
        id: 'survey-2',
        caseId: 'case-b',
        milestone: 'offer',
        status: 'closed',
        questions: QUESTIONS,
        responses: [],
      },
    ],
  }
}

describe('advisor report model', () => {
  it('computes stage counts, tasks, workflow durations and survey outcomes from records', () => {
    const report = buildAdvisorReport(input(), NOW)
    expect(report.totals.cases).toBe(3)
    expect(report.casesByStage).toEqual([
      { stageId: 'documents', count: 2 },
      { stageId: 'submitted', count: 1 },
    ])
    expect(report.tasks).toEqual({ open: 4, overdue: 1 })
    expect(report.workflow.acceptedCases).toBe(2)
    // (2.5 days + 0 days) / 2 accepted cases.
    expect(report.workflow.acceptanceAverageDays).toBe(1.25)
    expect(report.workflow.completedStageTransitions).toBe(2)
    expect(report.workflow.stageDurations).toEqual([
      { stageId: 'documents', transitions: 1, averageDays: 2.5 },
      { stageId: 'offers', transitions: 1, averageDays: 0.5 },
    ])
    expect(report.surveys).toEqual({
      total: 2,
      answered: 1,
      responseRatePercent: 50,
      responseRateLowSample: true,
      responses: 2,
      ratingCount: 2,
      ratingAverage: 4.5,
      ratingLowSample: true,
      choiceAnswers: 2,
      textAnswers: 1,
    })
  })

  it('returns null averages and zero counts for an empty scope', () => {
    const report = buildAdvisorReport({ cases: [], tasks: [], surveys: [] }, NOW)
    expect(report).toEqual({
      totals: { cases: 0 },
      casesByStage: [],
      tasks: { open: 0, overdue: 0 },
      workflow: {
        acceptedCases: 0,
        acceptanceAverageDays: null,
        completedStageTransitions: 0,
        stageDurations: [],
      },
      surveys: {
        total: 0,
        answered: 0,
        responseRatePercent: null,
        responseRateLowSample: true,
        responses: 0,
        ratingCount: 0,
        ratingAverage: null,
        ratingLowSample: true,
        choiceAnswers: 0,
        textAnswers: 0,
      },
    })
  })

  it('rounds averages to two decimals and sorts stage changes by time', () => {
    const report = buildAdvisorReport(
      {
        cases: [
          {
            id: 'a',
            stageId: 'offer',
            status: 'active',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            // Accepted before creation: clamped to zero instead of negative.
            acceptedAt: new Date('2025-12-31T00:00:00.000Z'),
            stageChanges: [
              { stageId: 'offer', at: new Date('2026-01-04T00:00:00.000Z') },
              { stageId: 'documents', at: new Date('2026-01-01T00:00:00.000Z') },
            ],
          },
          {
            id: 'b',
            stageId: 'offer',
            status: 'active',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            acceptedAt: new Date('2026-01-02T12:00:00.000Z'),
            stageChanges: [],
          },
        ],
        tasks: [],
        surveys: [
          {
            id: 's',
            caseId: 'a',
            milestone: 'general',
            status: 'open',
            questions: QUESTIONS,
            responses: [
              {
                answers: [{ questionId: 'q1', value: 5 }],
                expiresAt: new Date('2026-12-01T00:00:00.000Z'),
              },
              {
                answers: [{ questionId: 'q1', value: 5 }],
                expiresAt: new Date('2026-12-01T00:00:00.000Z'),
              },
              {
                answers: [{ questionId: 'q1', value: 4 }],
                expiresAt: new Date('2026-12-01T00:00:00.000Z'),
              },
            ],
          },
        ],
      },
      NOW,
    )
    expect(report.workflow.acceptanceAverageDays).toBe(0.75)
    // Sorted changes: documents Jan 1 -> offer Jan 4 = 3 days.
    expect(report.workflow.stageDurations).toEqual([
      { stageId: 'documents', transitions: 1, averageDays: 3 },
    ])
    expect(report.surveys.ratingAverage).toBe(4.67)
    expect(report.surveys.ratingCount).toBe(3)
  })
})

describe('advisor report CSV export', () => {
  it('contains the same totals as the report object', () => {
    const report = buildAdvisorReport(input(), NOW)
    const csv = reportToCsv(report)
    const lines = csv.trimEnd().split('\n')
    expect(lines[0]).toBe('section,metric,detail,value')
    expect(lines).toContain('cases,total,,3')
    expect(lines).toContain('cases,by_stage,documents,2')
    expect(lines).toContain('cases,by_stage,submitted,1')
    expect(lines).toContain('tasks,open,,4')
    expect(lines).toContain('tasks,overdue,,1')
    expect(lines).toContain('workflow,accepted_cases,,2')
    expect(lines).toContain('workflow,acceptance_average_days,,1.25')
    expect(lines).toContain('workflow,completed_stage_transitions,,2')
    expect(lines).toContain('workflow,stage_transitions,documents,1')
    expect(lines).toContain('workflow,stage_average_days,documents,2.5')
    expect(lines).toContain('workflow,stage_average_days,offers,0.5')
    expect(lines).toContain('surveys,total,,2')
    expect(lines).toContain('surveys,answered,,1')
    expect(lines).toContain('surveys,response_rate_percent,,50')
    expect(lines).toContain('surveys,response_rate_low_sample,,true')
    expect(lines).toContain('surveys,responses,,2')
    expect(lines).toContain('surveys,rating_count,,2')
    expect(lines).toContain('surveys,rating_average,,4.5')
    expect(lines).toContain('surveys,rating_low_sample,,true')
    expect(lines).toContain('surveys,choice_answers,,2')
    expect(lines).toContain('surveys,text_answers,,1')
  })

  it('writes null as an empty value and quotes fields with commas', () => {
    const report: AdvisorReport = {
      totals: { cases: 1 },
      casesByStage: [{ stageId: 'stage,west', count: 1 }],
      tasks: { open: 0, overdue: 0 },
      workflow: {
        acceptedCases: 0,
        acceptanceAverageDays: null,
        completedStageTransitions: 0,
        stageDurations: [{ stageId: 'stage"quote', transitions: 0, averageDays: 0 }],
      },
      surveys: {
        total: 0,
        answered: 0,
        responseRatePercent: null,
        responseRateLowSample: true,
        responses: 0,
        ratingCount: 0,
        ratingAverage: null,
        ratingLowSample: true,
        choiceAnswers: 0,
        textAnswers: 0,
      },
    }
    const csv = reportToCsv(report)
    expect(csv).toContain('cases,by_stage,"stage,west",1')
    expect(csv).toContain('workflow,acceptance_average_days,,')
    expect(csv).toContain('workflow,stage_average_days,"stage""quote",0')
    expect(csv).toContain('surveys,response_rate_percent,,')
  })
})
