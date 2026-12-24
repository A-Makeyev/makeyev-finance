import type { Filter } from 'mongodb'
import { getDb } from '../auth/mongo'
import { roleSatisfies } from '../auth/roles'
import {
  ADVISOR_CASES_COLLECTION,
  type CaseAccessInput,
  type CaseHistoryEntry,
  type CaseStatus,
} from './schema'
import { ADVISOR_TASKS_COLLECTION, type TaskStatus } from './tasks'
import {
  SURVEY_RESPONSES_COLLECTION,
  SURVEYS_COLLECTION,
  type SurveyMilestone,
  type SurveyQuestion,
  type SurveyStatus,
} from './surveys'
import { purgeExpiredResponses } from './surveysRepo'
import {
  buildAdvisorReport,
  type AdvisorReport,
  type ReportCaseRecord,
  type ReportSurveyRecord,
  type ReportTaskRecord,
} from './reports'

/**
 * Loads the records in the caller's scope and builds the advisor report.
 *
 * Admins cover every non-revoked case. An advisor covers only non-revoked
 * cases they are assigned to or collaborate on. Tasks and surveys are loaded
 * only for those case ids, so a report can never reach another advisor's
 * cases. The same function feeds the JSON view and the CSV export.
 */

export interface AdvisorReportView {
  report: AdvisorReport
  scope: 'admin' | 'shared'
  generatedAt: string
}

interface CaseReportDoc {
  _id: { toHexString(): string }
  clientUserId: string
  stageId: string
  status: CaseStatus
  createdAt: Date
  acceptedAt: Date | null
  history?: CaseHistoryEntry[]
}

interface TaskReportDoc {
  caseId: string
  status: TaskStatus
  dueAt: Date | null
}

interface SurveyReportDoc {
  _id: { toHexString(): string }
  caseId: string
  milestone: SurveyMilestone
  status: SurveyStatus
  questions: SurveyQuestion[]
}

interface ResponseReportDoc {
  surveyId: string
  answers: Array<{ questionId: string; value: number | string }>
  expiresAt: Date
}

export async function getAdvisorReport(
  actor: CaseAccessInput,
  now: Date = new Date(),
): Promise<AdvisorReportView | null> {
  if (!roleSatisfies(actor.role, 'advisor')) return null
  const db = await getDb()

  const caseFilter: Filter<CaseReportDoc> =
    actor.role === 'admin'
      ? { status: { $ne: 'revoked' } }
      : {
          status: { $ne: 'revoked' },
          $or: [{ assignedAdvisorId: actor.id }, { collaborators: actor.id }],
        }
  const caseDocs = (await db
    .collection<CaseReportDoc>(ADVISOR_CASES_COLLECTION)
    .find(caseFilter)
    .limit(5000)
    .toArray()) as CaseReportDoc[]
  const caseIds = caseDocs.map((doc) => doc._id.toHexString())

  let taskDocs: TaskReportDoc[] = []
  let surveyDocs: SurveyReportDoc[] = []
  let responseDocs: ResponseReportDoc[] = []
  if (caseIds.length > 0) {
    taskDocs = (await db
      .collection<TaskReportDoc>(ADVISOR_TASKS_COLLECTION)
      .find({ caseId: { $in: caseIds } })
      .limit(10_000)
      .toArray()) as TaskReportDoc[]
    surveyDocs = (await db
      .collection<SurveyReportDoc>(SURVEYS_COLLECTION)
      .find({ caseId: { $in: caseIds } })
      .limit(2000)
      .toArray()) as SurveyReportDoc[]
    const surveyIds = surveyDocs.map((doc) => doc._id.toHexString())
    if (surveyIds.length > 0) {
      try {
        await purgeExpiredResponses(db, now)
      } catch (error) {
        console.error(
          `[reports] expired response purge failed: ${
            error instanceof Error ? error.name : 'unknown error'
          }`,
        )
      }
      responseDocs = (await db
        .collection<ResponseReportDoc>(SURVEY_RESPONSES_COLLECTION)
        .find({ surveyId: { $in: surveyIds }, expiresAt: { $gt: now } })
        .limit(10_000)
        .toArray()) as ResponseReportDoc[]
    }
  }

  const cases: ReportCaseRecord[] = caseDocs
    .filter((doc) => doc.status === 'pending' || doc.status === 'active')
    .map((doc) => ({
      id: doc._id.toHexString(),
      stageId: doc.stageId,
      status: doc.status as 'pending' | 'active',
      createdAt: doc.createdAt,
      acceptedAt: doc.acceptedAt instanceof Date ? doc.acceptedAt : null,
      stageChanges: (Array.isArray(doc.history) ? doc.history : [])
        .filter(
          (entry) =>
            entry.action === 'stageChanged' &&
            typeof entry.detail === 'string' &&
            entry.at instanceof Date,
        )
        .map((entry) => ({ stageId: entry.detail as string, at: entry.at })),
    }))

  const tasks: ReportTaskRecord[] = taskDocs.map((doc) => ({
    status: doc.status,
    dueAt: doc.dueAt instanceof Date ? doc.dueAt : null,
  }))

  const responsesBySurvey = new Map<string, ResponseReportDoc[]>()
  for (const response of responseDocs) {
    const list = responsesBySurvey.get(response.surveyId) ?? []
    list.push(response)
    responsesBySurvey.set(response.surveyId, list)
  }
  const surveys: ReportSurveyRecord[] = surveyDocs.map((doc) => ({
    id: doc._id.toHexString(),
    caseId: doc.caseId,
    milestone: doc.milestone,
    status: doc.status,
    questions: Array.isArray(doc.questions) ? doc.questions : [],
    responses: (responsesBySurvey.get(doc._id.toHexString()) ?? []).map((response) => ({
      answers: response.answers,
      expiresAt: response.expiresAt,
    })),
  }))

  return {
    report: buildAdvisorReport({ cases, tasks, surveys }, now),
    scope: actor.role === 'admin' ? 'admin' : 'shared',
    generatedAt: now.toISOString(),
  }
}
