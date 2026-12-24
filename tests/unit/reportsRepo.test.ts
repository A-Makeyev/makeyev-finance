import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import { getAdvisorReport } from '@/server/crm/reportsRepo'
import { reportToCsv } from '@/server/crm/reports'
import {
  SURVEY_RESPONSES_COLLECTION,
  SURVEYS_COLLECTION,
} from '@/server/crm/surveys'
import type { CaseAccessInput } from '@/server/crm/schema'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = new MongoClient(mongo.getUri())
  await client.connect()
  database.db = client.db('reports-repo-test')
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

beforeEach(async () => {
  for (const collection of await database.db!.collections()) {
    await collection.deleteMany({})
  }
})

const NOW = new Date('2026-03-01T00:00:00.000Z')
const DAY_MS = 24 * 60 * 60 * 1000

async function insertCase(
  db: Db,
  input: {
    clientUserId: string
    assignedAdvisorId: string | null
    collaborators?: string[]
    status?: 'pending' | 'active' | 'revoked'
    stageId?: string
    createdAt?: Date
    acceptedAt?: Date | null
    history?: Array<{ action: string; actorId: string; actorRole: string; at: Date; detail: string | null }>
  },
): Promise<string> {
  const result = await db.collection('advisor_cases').insertOne({
    clientUserId: input.clientUserId,
    mixId: 'mix-1',
    assignedAdvisorId: input.assignedAdvisorId,
    status: input.status ?? 'active',
    stageId: input.stageId ?? 'new',
    nextAction: '',
    collaborators: input.collaborators ?? [],
    createdBy: input.clientUserId,
    createdAt: input.createdAt ?? new Date(NOW.getTime() - 10 * DAY_MS),
    updatedAt: NOW,
    acceptedAt: input.acceptedAt === undefined ? null : input.acceptedAt,
    history: input.history ?? [],
  })
  return result.insertedId.toHexString()
}

async function insertSurvey(
  db: Db,
  input: {
    caseId: string
    clientUserId: string
    questions: Array<{ id: string; prompt: string; type: 'rating' | 'singleChoice' | 'text'; required: boolean; options: string[] }>
  },
): Promise<string> {
  const result = await db.collection(SURVEYS_COLLECTION).insertOne({
    caseId: input.caseId,
    clientUserId: input.clientUserId,
    createdBy: 'advisor-a',
    createdByRole: 'advisor',
    title: 'Feedback',
    intro: null,
    milestone: 'general',
    retentionDays: 30,
    questions: input.questions,
    status: 'open',
    closedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
  })
  return result.insertedId.toHexString()
}

describe('advisor report scope and source records', () => {
  it('scopes cases, tasks and surveys to the caller and enforces the same data set for the export', async () => {
    const db = database.db!
    const clientA = new ObjectId().toHexString()
    const clientB = new ObjectId().toHexString()
    const advisorA: CaseAccessInput = { id: 'advisor-a', role: 'advisor' }
    const advisorB: CaseAccessInput = { id: 'advisor-b', role: 'advisor' }
    const admin: CaseAccessInput = { id: 'admin-1', role: 'admin' }
    const client: CaseAccessInput = { id: clientA, role: 'client' }

    // Case 1: assigned to advisor A, accepted in 2 days, moved documents -> offers.
    const case1 = await insertCase(db, {
      clientUserId: clientA,
      assignedAdvisorId: advisorA.id,
      stageId: 'offers',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      acceptedAt: new Date('2026-01-03T00:00:00.000Z'),
      history: [
        {
          action: 'stageChanged',
          actorId: advisorA.id,
          actorRole: 'advisor',
          at: new Date('2026-01-04T00:00:00.000Z'),
          detail: 'documents',
        },
        {
          action: 'stageChanged',
          actorId: advisorA.id,
          actorRole: 'advisor',
          at: new Date('2026-01-06T00:00:00.000Z'),
          detail: 'offers',
        },
      ],
    })
    // Case 2: shared with advisor A as collaborator.
    const case2 = await insertCase(db, {
      clientUserId: clientB,
      assignedAdvisorId: advisorB.id,
      collaborators: [advisorA.id],
      status: 'pending',
      stageId: 'new',
    })
    // Case 3: belongs to advisor B only.
    const case3 = await insertCase(db, {
      clientUserId: clientB,
      assignedAdvisorId: advisorB.id,
      stageId: 'documents',
    })
    // Case 4: revoked, assigned to advisor A; excluded from every report.
    const case4 = await insertCase(db, {
      clientUserId: clientA,
      assignedAdvisorId: advisorA.id,
      status: 'revoked',
      stageId: 'closed',
    })

    await db.collection('advisor_tasks').insertMany([
      { caseId: case1, status: 'open', dueAt: new Date('2026-02-01T00:00:00.000Z') },
      { caseId: case2, status: 'open', dueAt: new Date('2026-04-01T00:00:00.000Z') },
      { caseId: case3, status: 'open', dueAt: new Date('2026-02-01T00:00:00.000Z') },
      { caseId: case4, status: 'open', dueAt: new Date('2026-02-01T00:00:00.000Z') },
    ])

    const questions = [
      { id: 'q1', prompt: 'Rate', type: 'rating' as const, required: true, options: [] },
    ]
    const survey1 = await insertSurvey(db, { caseId: case1, clientUserId: clientA, questions })
    const survey3 = await insertSurvey(db, { caseId: case3, clientUserId: clientB, questions })
    await insertSurvey(db, { caseId: case2, clientUserId: clientB, questions })
    await db.collection(SURVEY_RESPONSES_COLLECTION).insertMany([
      {
        surveyId: survey1,
        caseId: case1,
        clientUserId: clientA,
        consent: true,
        consentAt: NOW,
        attribution: 'named',
        answers: [{ questionId: 'q1', value: 5 }],
        submittedAt: new Date('2026-02-01T00:00:00.000Z'),
        expiresAt: new Date('2026-04-01T00:00:00.000Z'),
      },
      {
        // Expired response must not count anywhere.
        surveyId: survey3,
        caseId: case3,
        clientUserId: clientB,
        consent: true,
        consentAt: NOW,
        attribution: 'anonymous',
        answers: [{ questionId: 'q1', value: 1 }],
        submittedAt: new Date('2026-01-01T00:00:00.000Z'),
        expiresAt: NOW,
      },
      {
        surveyId: survey3,
        caseId: case3,
        clientUserId: clientB,
        consent: true,
        consentAt: NOW,
        attribution: 'anonymous',
        answers: [{ questionId: 'q1', value: 4 }],
        submittedAt: new Date('2026-01-10T00:00:00.000Z'),
        expiresAt: new Date('2026-04-01T00:00:00.000Z'),
      },
    ])

    // Clients never get a report.
    expect(await getAdvisorReport(client, NOW)).toBeNull()

    const forA = await getAdvisorReport(advisorA, NOW)
    expect(forA?.scope).toBe('shared')
    expect(forA?.generatedAt).toBe(NOW.toISOString())
    expect(forA?.report.totals.cases).toBe(2)
    expect(forA?.report.casesByStage).toEqual([
      { stageId: 'new', count: 1 },
      { stageId: 'offers', count: 1 },
    ])
    expect(forA?.report.tasks).toEqual({ open: 2, overdue: 1 })
    expect(forA?.report.workflow).toEqual({
      acceptedCases: 1,
      acceptanceAverageDays: 2,
      completedStageTransitions: 1,
      stageDurations: [{ stageId: 'documents', transitions: 1, averageDays: 2 }],
    })
    expect(forA?.report.surveys).toEqual({
      total: 2,
      answered: 1,
      responseRatePercent: 50,
      responseRateLowSample: true,
      responses: 1,
      ratingCount: 1,
      ratingAverage: 5,
      ratingLowSample: true,
      choiceAnswers: 0,
      textAnswers: 0,
    })

    const forB = await getAdvisorReport(advisorB, NOW)
    expect(forB?.report.totals.cases).toBe(2)
    expect(forB?.report.casesByStage).toEqual([
      { stageId: 'documents', count: 1 },
      { stageId: 'new', count: 1 },
    ])
    expect(forB?.report.tasks).toEqual({ open: 2, overdue: 1 })
    expect(forB?.report.surveys).toMatchObject({
      total: 2,
      answered: 1,
      responseRatePercent: 50,
      responses: 1,
      ratingCount: 1,
      ratingAverage: 4,
    })
    expect(forB?.report.casesByStage).not.toEqual(forA?.report.casesByStage)

    const forAdmin = await getAdvisorReport(admin, NOW)
    expect(forAdmin?.scope).toBe('admin')
    expect(forAdmin?.report.totals.cases).toBe(3)
    expect(forAdmin?.report.casesByStage).toEqual([
      { stageId: 'documents', count: 1 },
      { stageId: 'new', count: 1 },
      { stageId: 'offers', count: 1 },
    ])
    expect(forAdmin?.report.tasks).toEqual({ open: 3, overdue: 2 })
    expect(forAdmin?.report.surveys).toMatchObject({
      total: 3,
      answered: 2,
      responseRatePercent: 66.7,
      responses: 2,
      ratingCount: 2,
      ratingAverage: 4.5,
    })

    // The exported CSV is built from the same scoped report object.
    const csvA = reportToCsv(forA!.report)
    const csvAdmin = reportToCsv(forAdmin!.report)
    expect(csvA).toContain('cases,total,,2')
    expect(csvAdmin).toContain('cases,total,,3')
    expect(csvA).toContain('surveys,rating_average,,5')
    expect(csvAdmin).toContain('surveys,rating_average,,4.5')
    expect(csvA).not.toContain('cases,by_stage,documents')
    expect(csvAdmin).toContain('cases,by_stage,documents,1')
  })
})
