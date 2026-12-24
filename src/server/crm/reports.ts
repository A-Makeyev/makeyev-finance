import {
  LOW_SAMPLE_MIN,
  isResponseActive,
  responseRatePercent,
  RATING_MAX,
  RATING_MIN,
  type SurveyAnswer,
  type SurveyMilestone,
  type SurveyQuestion,
  type SurveyStatus,
} from './surveys'
import type { TaskStatus } from './tasks'

/**
 * Pure advisor reporting model and CSV export.
 *
 * Every figure comes from a stored CRM record in the caller's scope: cases,
 * their stage history, tasks and survey responses. Nothing is estimated or
 * extrapolated. The screen and the CSV export both use `buildAdvisorReport`
 * on the same scoped input, so the export cannot show different totals or
 * widen access.
 */

export interface ReportCaseRecord {
  id: string
  stageId: string
  status: 'pending' | 'active'
  createdAt: Date
  acceptedAt: Date | null
  stageChanges: Array<{ stageId: string; at: Date }>
}

export interface ReportTaskRecord {
  status: TaskStatus
  dueAt: Date | null
}

export interface ReportSurveyRecord {
  id: string
  caseId: string
  milestone: SurveyMilestone
  status: SurveyStatus
  questions: readonly SurveyQuestion[]
  responses: ReadonlyArray<SurveyAnswerRecord>
}

export interface SurveyAnswerRecord {
  answers: readonly SurveyAnswer[]
  expiresAt: Date
}

export interface AdvisorReportInput {
  cases: readonly ReportCaseRecord[]
  tasks: readonly ReportTaskRecord[]
  surveys: readonly ReportSurveyRecord[]
}

export interface AdvisorReport {
  totals: {
    cases: number
  }
  casesByStage: Array<{ stageId: string; count: number }>
  tasks: {
    open: number
    overdue: number
  }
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

export const REPORT_EXPORT_RATE_LIMIT = { windowSeconds: 60, max: 30 } as const

const DAY_MS = 24 * 60 * 60 * 1000

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/** Rounds to two decimal places. Exported for tests of display boundaries. */
export function roundReportDays(value: number): number {
  return round2(value)
}

/**
 * Builds the scoped advisor report. Overdue tasks are open tasks with a due
 * time strictly before `now`; an exactly-due task is not overdue. Accepted
 * cases average created-to-accepted time, clamped at zero. Stage durations use
 * only completed consecutive stage changes with valid timestamps, so a stage
 * whose start was never recorded is not guessed. Survey figures count only
 * active (non-expired) responses and flag small samples.
 */
export function buildAdvisorReport(input: AdvisorReportInput, now: Date): AdvisorReport {
  const caseCount = input.cases.length

  const stageCounts = new Map<string, number>()
  for (const item of input.cases) {
    stageCounts.set(item.stageId, (stageCounts.get(item.stageId) ?? 0) + 1)
  }
  const casesByStage = [...stageCounts.entries()]
    .map(([stageId, count]) => ({ stageId, count }))
    .sort((a, b) => b.count - a.count || a.stageId.localeCompare(b.stageId))

  let openTasks = 0
  let overdueTasks = 0
  const nowMs = now.getTime()
  for (const task of input.tasks) {
    if (task.status !== 'open') continue
    openTasks += 1
    if (task.dueAt && task.dueAt.getTime() < nowMs) overdueTasks += 1
  }

  let acceptedCases = 0
  let acceptanceTotalMs = 0
  const stageTotals = new Map<string, { transitions: number; totalMs: number }>()
  let completedStageTransitions = 0
  for (const item of input.cases) {
    if (item.acceptedAt) {
      acceptedCases += 1
      const durationMs = Math.max(0, item.acceptedAt.getTime() - item.createdAt.getTime())
      acceptanceTotalMs += durationMs
    }
    const changes = [...item.stageChanges]
      .filter((change) => !Number.isNaN(change.at.getTime()))
      .sort((a, b) => a.at.getTime() - b.at.getTime())
    for (let index = 0; index < changes.length - 1; index += 1) {
      const current = changes[index]
      const next = changes[index + 1]
      const durationMs = next.at.getTime() - current.at.getTime()
      if (durationMs < 0) continue
      const entry = stageTotals.get(current.stageId) ?? { transitions: 0, totalMs: 0 }
      entry.transitions += 1
      entry.totalMs += durationMs
      stageTotals.set(current.stageId, entry)
      completedStageTransitions += 1
    }
  }
  const acceptanceAverageDays =
    acceptedCases > 0 ? round2(acceptanceTotalMs / acceptedCases / DAY_MS) : null
  const stageDurations = [...stageTotals.entries()]
    .map(([stageId, entry]) => ({
      stageId,
      transitions: entry.transitions,
      averageDays: round2(entry.totalMs / entry.transitions / DAY_MS),
    }))
    .sort((a, b) => a.stageId.localeCompare(b.stageId))

  let surveysAnswered = 0
  let totalResponses = 0
  let ratingCount = 0
  let ratingSum = 0
  let choiceAnswers = 0
  let textAnswers = 0
  for (const survey of input.surveys) {
    const active = survey.responses.filter((response) => isResponseActive(response.expiresAt, now))
    if (active.length > 0) surveysAnswered += 1
    totalResponses += active.length
    const questionTypes = new Map(survey.questions.map((question) => [question.id, question.type]))
    for (const response of active) {
      for (const answer of response.answers) {
        const type = questionTypes.get(answer.questionId)
        if (type === 'rating') {
          if (
            typeof answer.value === 'number' &&
            Number.isInteger(answer.value) &&
            answer.value >= RATING_MIN &&
            answer.value <= RATING_MAX
          ) {
            ratingCount += 1
            ratingSum += answer.value
          }
        } else if (type === 'singleChoice') {
          if (typeof answer.value === 'string') choiceAnswers += 1
        } else if (type === 'text') {
          if (typeof answer.value === 'string' && answer.value.trim().length > 0) textAnswers += 1
        }
      }
    }
  }
  const surveysTotal = input.surveys.length
  const ratingAverage = ratingCount > 0 ? round2(ratingSum / ratingCount) : null

  return {
    totals: { cases: caseCount },
    casesByStage,
    tasks: { open: openTasks, overdue: overdueTasks },
    workflow: {
      acceptedCases,
      acceptanceAverageDays,
      completedStageTransitions,
      stageDurations,
    },
    surveys: {
      total: surveysTotal,
      answered: surveysAnswered,
      responseRatePercent: responseRatePercent(surveysAnswered, surveysTotal),
      responseRateLowSample: surveysTotal < LOW_SAMPLE_MIN,
      responses: totalResponses,
      ratingCount,
      ratingAverage,
      ratingLowSample: ratingCount < LOW_SAMPLE_MIN,
      choiceAnswers,
      textAnswers,
    },
  }
}

function csvCell(value: string | number | boolean | null): string {
  if (value === null) return ''
  const text = String(value)
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

function csvRow(cells: Array<string | number | boolean | null>): string {
  return cells.map(csvCell).join(',')
}

/**
 * Flattens the report to CSV rows. The header is stable and the values are the
 * same numbers returned by `buildAdvisorReport` for the same input.
 */
export function reportToCsv(report: AdvisorReport): string {
  const rows: string[] = [csvRow(['section', 'metric', 'detail', 'value'])]
  rows.push(csvRow(['cases', 'total', null, report.totals.cases]))
  for (const stage of report.casesByStage) {
    rows.push(csvRow(['cases', 'by_stage', stage.stageId, stage.count]))
  }
  rows.push(csvRow(['tasks', 'open', null, report.tasks.open]))
  rows.push(csvRow(['tasks', 'overdue', null, report.tasks.overdue]))
  rows.push(csvRow(['workflow', 'accepted_cases', null, report.workflow.acceptedCases]))
  rows.push(
    csvRow([
      'workflow',
      'acceptance_average_days',
      null,
      report.workflow.acceptanceAverageDays,
    ]),
  )
  rows.push(
    csvRow([
      'workflow',
      'completed_stage_transitions',
      null,
      report.workflow.completedStageTransitions,
    ]),
  )
  for (const stage of report.workflow.stageDurations) {
    rows.push(csvRow(['workflow', 'stage_transitions', stage.stageId, stage.transitions]))
    rows.push(csvRow(['workflow', 'stage_average_days', stage.stageId, stage.averageDays]))
  }
  rows.push(csvRow(['surveys', 'total', null, report.surveys.total]))
  rows.push(csvRow(['surveys', 'answered', null, report.surveys.answered]))
  rows.push(
    csvRow(['surveys', 'response_rate_percent', null, report.surveys.responseRatePercent]),
  )
  rows.push(
    csvRow([
      'surveys',
      'response_rate_low_sample',
      null,
      report.surveys.responseRateLowSample,
    ]),
  )
  rows.push(csvRow(['surveys', 'responses', null, report.surveys.responses]))
  rows.push(csvRow(['surveys', 'rating_count', null, report.surveys.ratingCount]))
  rows.push(csvRow(['surveys', 'rating_average', null, report.surveys.ratingAverage]))
  rows.push(
    csvRow(['surveys', 'rating_low_sample', null, report.surveys.ratingLowSample]),
  )
  rows.push(csvRow(['surveys', 'choice_answers', null, report.surveys.choiceAnswers]))
  rows.push(csvRow(['surveys', 'text_answers', null, report.surveys.textAnswers]))
  return rows.join('\n') + '\n'
}
