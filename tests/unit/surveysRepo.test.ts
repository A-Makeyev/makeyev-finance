import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import { deleteSavedMix } from '@/server/mixes/repo'
import { purgeUserData } from '@/server/auth/deleteAccount'
import {
  SURVEY_RESPONSES_COLLECTION,
  SURVEYS_COLLECTION,
  type CreateSurveyInput,
} from '@/server/crm/surveys'
import {
  createSurvey,
  deleteSurvey,
  getSurveyDetail,
  listCaseSurveys,
  listSurveyResponses,
  submitSurveyResponse,
  updateSurvey,
} from '@/server/crm/surveysRepo'
import type { CaseAccessInput } from '@/server/crm/schema'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = new MongoClient(mongo.getUri())
  await client.connect()
  database.db = client.db('surveys-repo-test')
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

const NOW = new Date('2026-12-24T10:00:00.000Z')
const DAY_MS = 24 * 60 * 60 * 1000

async function insertCase(
  db: Db,
  input: {
    clientUserId: string
    assignedAdvisorId: string | null
    collaborators?: string[]
    mixId?: string
    status?: 'pending' | 'active' | 'revoked'
  },
): Promise<string> {
  const result = await db.collection('advisor_cases').insertOne({
    clientUserId: input.clientUserId,
    mixId: input.mixId ?? 'mix-1',
    assignedAdvisorId: input.assignedAdvisorId,
    status: input.status ?? 'active',
    stageId: 'documents',
    nextAction: '',
    collaborators: input.collaborators ?? [],
    createdBy: input.clientUserId,
    createdAt: NOW,
    updatedAt: NOW,
    acceptedAt: NOW,
    history: [],
  })
  return result.insertedId.toHexString()
}

async function seedActors(db: Db) {
  const ids = {
    clientId: new ObjectId().toHexString(),
    advisorId: new ObjectId().toHexString(),
    collaboratorId: new ObjectId().toHexString(),
    outsiderId: new ObjectId().toHexString(),
    adminId: new ObjectId().toHexString(),
  }
  await db.collection('user').insertMany([
    { _id: new ObjectId(ids.clientId), email: 'dana@example.test', name: 'Dana', role: 'client' },
    { _id: new ObjectId(ids.advisorId), email: 'avi@example.test', name: 'Avi', role: 'advisor' },
    {
      _id: new ObjectId(ids.collaboratorId),
      email: 'noa@example.test',
      name: 'Noa',
      role: 'advisor',
    },
    { _id: new ObjectId(ids.outsiderId), email: 'out@example.test', name: 'Out', role: 'advisor' },
    { _id: new ObjectId(ids.adminId), email: 'admin@example.test', name: 'Admin', role: 'admin' },
  ])
  const actors = {
    client: { id: ids.clientId, role: 'client' } as CaseAccessInput,
    advisor: { id: ids.advisorId, role: 'advisor' } as CaseAccessInput,
    collaborator: { id: ids.collaboratorId, role: 'advisor' } as CaseAccessInput,
    outsider: { id: ids.outsiderId, role: 'advisor' } as CaseAccessInput,
    admin: { id: ids.adminId, role: 'admin' } as CaseAccessInput,
  }
  return { ids, actors }
}

function surveyInput(overrides: Partial<CreateSurveyInput> = {}): CreateSurveyInput {
  return {
    title: 'Documents milestone feedback',
    milestone: 'documents',
    retentionDays: 30,
    questions: [
      { id: 'q1', prompt: 'How was the process?', type: 'rating', required: true },
      {
        id: 'q2',
        prompt: 'Which step helped most?',
        type: 'singleChoice',
        options: ['Documents', 'Offer'],
      },
      { id: 'q3', prompt: 'Anything else?', type: 'text' },
    ],
    ...overrides,
  }
}

function responseInput(overrides: Record<string, unknown> = {}) {
  return {
    consent: true,
    attribution: 'named' as const,
    answers: [
      { questionId: 'q1', value: 5 },
      { questionId: 'q2', value: 'Documents' },
      { questionId: 'q3', value: 'Clear and fast' },
    ],
    ...overrides,
  }
}

describe('survey access matrix and creation', () => {
  it('lets the assigned advisor and admin manage while collaborators read and clients only see questions', async () => {
    const db = database.db!
    const { ids, actors } = await seedActors(db)
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      collaborators: [ids.collaboratorId],
    })

    expect(await createSurvey(actors.collaborator, caseId, surveyInput(), NOW)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(await createSurvey(actors.client, caseId, surveyInput(), NOW)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(await createSurvey(actors.outsider, caseId, surveyInput(), NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(await createSurvey(actors.advisor, 'bad-id', surveyInput(), NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })

    const created = await createSurvey(actors.advisor, caseId, surveyInput(), NOW)
    expect(created.ok).toBe(true)
    if (!created.ok) throw new Error('create failed')
    expect(created.survey).toMatchObject({
      caseId,
      title: 'Documents milestone feedback',
      milestone: 'documents',
      retentionDays: 30,
      status: 'open',
      responseCount: 0,
      submitted: null,
      canRespond: null,
      canManage: true,
    })
    expect(created.survey.questions[1].options).toEqual(['Documents', 'Offer'])
    expect(created.survey.questions[0].required).toBe(true)

    const adminCreated = await createSurvey(
      actors.admin,
      caseId,
      surveyInput({ milestone: 'general', title: 'General feedback' }),
      NOW,
    )
    expect(adminCreated.ok).toBe(true)

    const advisorList = await listCaseSurveys(actors.advisor, caseId, NOW)
    expect(advisorList?.surveys).toHaveLength(2)
    expect(advisorList?.canManage).toBe(true)
    expect(advisorList?.access).toBe('assignedAdvisor')

    const collabList = await listCaseSurveys(actors.collaborator, caseId, NOW)
    expect(collabList?.surveys).toHaveLength(2)
    expect(collabList?.canManage).toBe(false)
    expect(collabList?.surveys[0].responseCount).toBe(0)

    const clientList = await listCaseSurveys(actors.client, caseId, NOW)
    expect(clientList?.surveys).toHaveLength(2)
    expect(clientList?.canManage).toBe(false)
    expect(clientList?.surveys[0].responseCount).toBeNull()
    expect(clientList?.surveys[0].submitted).toBe(false)
    expect(clientList?.surveys[0].canRespond).toBe(true)
    expect(clientList?.surveys[0].canManage).toBe(false)

    expect(await listCaseSurveys(actors.outsider, caseId, NOW)).toBeNull()
    expect(await listCaseSurveys(actors.advisor, 'bad-id', NOW)).toBeNull()
  })

  it('caps a case at ten surveys', async () => {
    const db = database.db!
    const { ids, actors } = await seedActors(db)
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
    })
    await db.collection(SURVEYS_COLLECTION).insertMany(
      Array.from({ length: 10 }, () => ({
        caseId,
        clientUserId: ids.clientId,
        createdBy: ids.advisorId,
        createdByRole: 'advisor',
        title: 'Existing',
        intro: null,
        milestone: 'general',
        retentionDays: 90,
        questions: [
          { id: 'q1', prompt: 'Q', type: 'text', required: false, options: [] },
        ],
        status: 'open',
        closedAt: null,
        createdAt: NOW,
        updatedAt: NOW,
      })),
    )
    expect(await createSurvey(actors.advisor, caseId, surveyInput(), NOW)).toEqual({
      ok: false,
      reason: 'survey_limit',
    })
  })
})

describe('survey responses, consent, attribution and retention', () => {
  it('requires explicit consent, validates answers and accepts one response from the client owner', async () => {
    const db = database.db!
    const { ids, actors } = await seedActors(db)
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      collaborators: [ids.collaboratorId],
    })
    const created = await createSurvey(actors.advisor, caseId, surveyInput(), NOW)
    if (!created.ok) throw new Error('create failed')
    const surveyId = created.survey.id

    expect(
      await submitSurveyResponse(
        actors.client,
        surveyId,
        responseInput({ consent: false }),
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'consent_required' })

    expect(
      await submitSurveyResponse(
        actors.client,
        surveyId,
        responseInput({ answers: [] }),
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'missing_required' })

    expect(
      await submitSurveyResponse(
        actors.client,
        surveyId,
        responseInput({ answers: [{ questionId: 'q1', value: 9 }] }),
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'invalid_answer' })

    // Advisors and outsiders cannot answer as the client.
    expect(await submitSurveyResponse(actors.advisor, surveyId, responseInput(), NOW)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(await submitSurveyResponse(actors.outsider, surveyId, responseInput(), NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })

    const submitted = await submitSurveyResponse(actors.client, surveyId, responseInput(), NOW)
    expect(submitted.ok).toBe(true)
    if (!submitted.ok) throw new Error('submit failed')
    expect(submitted.attribution).toBe('named')
    expect(submitted.expiresAt.toISOString()).toBe(
      new Date(NOW.getTime() + 30 * DAY_MS).toISOString(),
    )

    expect(await submitSurveyResponse(actors.client, surveyId, responseInput(), NOW)).toEqual({
      ok: false,
      reason: 'already_responded',
    })

    const stored = await db.collection(SURVEY_RESPONSES_COLLECTION).findOne({ surveyId })
    expect(stored).toMatchObject({
      caseId,
      clientUserId: ids.clientId,
      consent: true,
      attribution: 'named',
    })
    expect(stored?.consentAt).toEqual(NOW)

    const clientDetail = await getSurveyDetail(actors.client, surveyId, NOW)
    expect(clientDetail).toMatchObject({
      submitted: true,
      canRespond: false,
      responseCount: null,
      aggregate: null,
    })

    expect(await listSurveyResponses(actors.client, surveyId, NOW)).toEqual({
      ok: false,
      reason: 'forbidden',
    })

    const advisorDetail = await getSurveyDetail(actors.advisor, surveyId, NOW)
    expect(advisorDetail?.responseCount).toBe(1)
    expect(advisorDetail?.aggregate?.responseCount).toBe(1)
    expect(advisorDetail?.aggregate?.questions[0]).toMatchObject({
      questionId: 'q1',
      type: 'rating',
      count: 1,
      average: 5,
      lowSample: true,
    })

    const advisorResponses = await listSurveyResponses(actors.advisor, surveyId, NOW)
    expect(advisorResponses.ok).toBe(true)
    if (!advisorResponses.ok) return
    expect(advisorResponses.responses).toHaveLength(1)
    expect(advisorResponses.responses[0]).toMatchObject({
      surveyId,
      attribution: 'named',
      attributed: true,
      clientName: 'Dana',
      clientEmail: 'dana@example.test',
    })
    expect(advisorResponses.responses[0].answers).toEqual([
      { questionId: 'q1', value: 5 },
      { questionId: 'q2', value: 'Documents' },
      { questionId: 'q3', value: 'Clear and fast' },
    ])

    const collabResponses = await listSurveyResponses(actors.collaborator, surveyId, NOW)
    expect(collabResponses.ok).toBe(true)
    expect(await listSurveyResponses(actors.outsider, surveyId, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })
  })

  it('hides client identity on anonymous responses', async () => {
    const db = database.db!
    const { ids, actors } = await seedActors(db)
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
    })
    const created = await createSurvey(actors.advisor, caseId, surveyInput(), NOW)
    if (!created.ok) throw new Error('create failed')

    const submitted = await submitSurveyResponse(
      actors.client,
      created.survey.id,
      responseInput({ attribution: 'anonymous', answers: [{ questionId: 'q1', value: 4 }] }),
      NOW,
    )
    expect(submitted.ok).toBe(true)

    const responses = await listSurveyResponses(actors.advisor, created.survey.id, NOW)
    if (!responses.ok) throw new Error('list failed')
    expect(responses.responses[0]).toMatchObject({
      attribution: 'anonymous',
      attributed: false,
      clientName: null,
      clientEmail: null,
    })
    expect(JSON.stringify(responses.responses)).not.toContain('dana@example.test')
    expect(JSON.stringify(responses.responses)).not.toContain('Dana')
    expect(JSON.stringify(responses.responses)).not.toContain(ids.clientId)
  })

  it('locks configuration edits after a response, allows close and reopen, and blocks responses when closed', async () => {
    const db = database.db!
    const { ids, actors } = await seedActors(db)
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      collaborators: [ids.collaboratorId],
    })
    const created = await createSurvey(actors.advisor, caseId, surveyInput(), NOW)
    if (!created.ok) throw new Error('create failed')
    const surveyId = created.survey.id

    const edited = await updateSurvey(
      actors.advisor,
      surveyId,
      { title: 'Updated title', retentionDays: 90 },
      NOW,
    )
    expect(edited.ok).toBe(true)
    if (edited.ok) {
      expect(edited.survey.title).toBe('Updated title')
      expect(edited.survey.retentionDays).toBe(90)
      expect(edited.changed).toBe(true)
    }

    const unchanged = await updateSurvey(actors.advisor, surveyId, { title: 'Updated title' }, NOW)
    expect(unchanged).toMatchObject({ ok: true, changed: false })

    const closed = await updateSurvey(actors.advisor, surveyId, { status: 'closed' }, NOW)
    expect(closed.ok).toBe(true)
    if (closed.ok) {
      expect(closed.survey.status).toBe('closed')
      expect(closed.survey.closedAt).toEqual(NOW)
    }
    expect(
      await submitSurveyResponse(actors.client, surveyId, responseInput(), NOW),
    ).toEqual({ ok: false, reason: 'closed' })

    const reopened = await updateSurvey(actors.advisor, surveyId, { status: 'open' }, NOW)
    expect(reopened.ok).toBe(true)
    if (reopened.ok) expect(reopened.survey.closedAt).toBeNull()

    expect(
      await updateSurvey(actors.collaborator, surveyId, { title: 'Nope' }, NOW),
    ).toEqual({ ok: false, reason: 'forbidden' })
    expect(await updateSurvey(actors.outsider, surveyId, { title: 'Nope' }, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })

    const submitted = await submitSurveyResponse(actors.client, surveyId, responseInput(), NOW)
    expect(submitted.ok).toBe(true)
    if (submitted.ok) {
      // Snapshot uses the retention updated before submission (90 days).
      expect(submitted.expiresAt.toISOString()).toBe(
        new Date(NOW.getTime() + 90 * DAY_MS).toISOString(),
      )
    }
    expect(
      await updateSurvey(actors.advisor, surveyId, { title: 'Too late' }, NOW),
    ).toEqual({ ok: false, reason: 'locked' })
    // Status changes are still allowed after a response.
    expect(
      await updateSurvey(actors.advisor, surveyId, { status: 'closed' }, NOW),
    ).toMatchObject({ ok: true })
  })

  it('filters and purges expired responses on read and lets the client answer once more afterwards', async () => {
    const db = database.db!
    const { ids, actors } = await seedActors(db)
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      collaborators: [ids.collaboratorId],
    })
    const created = await createSurvey(
      actors.advisor,
      caseId,
      surveyInput({ retentionDays: 30 }),
      NOW,
    )
    if (!created.ok) throw new Error('create failed')
    const surveyId = created.survey.id
    expect(
      (await submitSurveyResponse(actors.client, surveyId, responseInput(), NOW)).ok,
    ).toBe(true)

    const beforeExpiry = new Date(NOW.getTime() + 30 * DAY_MS - 1)
    const active = await getSurveyDetail(actors.advisor, surveyId, beforeExpiry)
    expect(active?.responseCount).toBe(1)
    expect((await listSurveyResponses(actors.collaborator, surveyId, beforeExpiry)).ok).toBe(true)

    // Exactly at expiry the response is inactive and purged.
    const atExpiry = new Date(NOW.getTime() + 30 * DAY_MS)
    const expired = await getSurveyDetail(actors.advisor, surveyId, atExpiry)
    expect(expired?.responseCount).toBe(0)
    expect(expired?.aggregate?.responseCount).toBe(0)
    expect(
      await db.collection(SURVEY_RESPONSES_COLLECTION).countDocuments({ surveyId }),
    ).toBe(0)

    const clientAfter = await getSurveyDetail(actors.client, surveyId, atExpiry)
    expect(clientAfter?.submitted).toBe(false)
    expect(clientAfter?.canRespond).toBe(true)

    const second = await submitSurveyResponse(
      actors.client,
      surveyId,
      responseInput({ attribution: 'anonymous', answers: [{ questionId: 'q1', value: 3 }] }),
      atExpiry,
    )
    expect(second.ok).toBe(true)
    expect(await db.collection(SURVEY_RESPONSES_COLLECTION).countDocuments({ surveyId })).toBe(1)
  })

  it('applies revocation to advisors and collaborators immediately while the client keeps read access', async () => {
    const db = database.db!
    const { ids, actors } = await seedActors(db)
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      collaborators: [ids.collaboratorId],
    })
    const created = await createSurvey(actors.advisor, caseId, surveyInput(), NOW)
    if (!created.ok) throw new Error('create failed')
    const surveyId = created.survey.id

    await db
      .collection('advisor_cases')
      .updateOne({ _id: new ObjectId(caseId) }, { $set: { status: 'revoked' } })

    expect(await listCaseSurveys(actors.advisor, caseId, NOW)).toBeNull()
    expect(await listCaseSurveys(actors.collaborator, caseId, NOW)).toBeNull()
    expect(await getSurveyDetail(actors.advisor, surveyId, NOW)).toBeNull()
    expect(await createSurvey(actors.admin, caseId, surveyInput(), NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(await updateSurvey(actors.admin, surveyId, { status: 'closed' }, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(await deleteSurvey(actors.admin, surveyId)).toEqual({
      ok: false,
      reason: 'not_found',
    })

    const clientList = await listCaseSurveys(actors.client, caseId, NOW)
    expect(clientList?.surveys).toHaveLength(1)
    expect(clientList?.surveys[0].canRespond).toBe(false)
    const clientDetail = await getSurveyDetail(actors.client, surveyId, NOW)
    expect(clientDetail?.canRespond).toBe(false)
    expect(clientDetail?.aggregate).toBeNull()
    expect(
      await submitSurveyResponse(actors.client, surveyId, responseInput(), NOW),
    ).toEqual({ ok: false, reason: 'closed' })

    // Admin can still read the survey but cannot manage it on a revoked case.
    const adminDetail = await getSurveyDetail(actors.admin, surveyId, NOW)
    expect(adminDetail?.responseCount).toBe(0)
    expect(adminDetail?.canManage).toBe(false)
    expect((await listSurveyResponses(actors.admin, surveyId, NOW)).ok).toBe(true)
    expect(await listSurveyResponses(actors.advisor, surveyId, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })
  })
})

describe('survey deletion and purge helpers', () => {
  it('deletes a survey with its responses and removes surveys when a mix is deleted', async () => {
    const db = database.db!
    const { ids, actors } = await seedActors(db)
    const mixId = new ObjectId().toHexString()
    await db.collection('saved_mixes').insertOne({
      _id: new ObjectId(mixId),
      userId: ids.clientId,
      label: 'Mix',
      termYears: 20,
      tracks: [],
      scenario: null,
      createdAt: NOW,
      updatedAt: NOW,
    })
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      collaborators: [ids.collaboratorId],
      mixId,
    })
    const first = await createSurvey(actors.advisor, caseId, surveyInput(), NOW)
    const second = await createSurvey(actors.advisor, caseId, surveyInput(), NOW)
    if (!first.ok || !second.ok) throw new Error('create failed')
    await submitSurveyResponse(actors.client, first.survey.id, responseInput(), NOW)

    expect(await deleteSurvey(actors.collaborator, second.survey.id)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    const removed = await deleteSurvey(actors.advisor, second.survey.id)
    expect(removed).toMatchObject({ ok: true, surveyId: second.survey.id, deletedResponses: 0 })
    expect(await db.collection(SURVEYS_COLLECTION).countDocuments({ caseId })).toBe(1)

    const withResponse = await deleteSurvey(actors.admin, first.survey.id)
    expect(withResponse).toMatchObject({ ok: true, deletedResponses: 1 })
    expect(await db.collection(SURVEY_RESPONSES_COLLECTION).countDocuments({})).toBe(0)

    const third = await createSurvey(actors.advisor, caseId, surveyInput(), NOW)
    if (!third.ok) throw new Error('create failed')
    await submitSurveyResponse(actors.client, third.survey.id, responseInput(), NOW)
    expect(await deleteSavedMix(ids.clientId, mixId)).toBe(true)
    expect(await db.collection(SURVEYS_COLLECTION).countDocuments({ caseId })).toBe(0)
    expect(await db.collection(SURVEY_RESPONSES_COLLECTION).countDocuments({ caseId })).toBe(0)
  })

  it('purges client surveys on account deletion and keeps surveys on an active reassigned case', async () => {
    const db = database.db!
    const { ids, actors } = await seedActors(db)
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
    })
    const created = await createSurvey(actors.advisor, caseId, surveyInput(), NOW)
    if (!created.ok) throw new Error('create failed')
    await submitSurveyResponse(actors.client, created.survey.id, responseInput(), NOW)

    const otherClientId = new ObjectId().toHexString()
    const otherAdvisorId = new ObjectId().toHexString()
    const otherCaseId = await insertCase(db, {
      clientUserId: otherClientId,
      assignedAdvisorId: ids.advisorId,
    })
    const other = await createSurvey(actors.advisor, otherCaseId, surveyInput(), NOW)
    if (!other.ok) throw new Error('other create failed')
    // Reassign the other active case before deleting the advisor account.
    await db
      .collection('advisor_cases')
      .updateOne(
        { _id: new ObjectId(otherCaseId) },
        { $set: { assignedAdvisorId: otherAdvisorId } },
      )

    await purgeUserData(ids.clientId)
    expect(await db.collection(SURVEYS_COLLECTION).countDocuments({ caseId })).toBe(0)
    expect(await db.collection(SURVEY_RESPONSES_COLLECTION).countDocuments({ caseId })).toBe(0)

    await purgeUserData(ids.advisorId)
    expect(await db.collection(SURVEYS_COLLECTION).countDocuments({ caseId: otherCaseId })).toBe(1)
    expect(await db.collection(SURVEY_RESPONSES_COLLECTION).countDocuments({})).toBe(0)
    expect(await db.collection(SURVEYS_COLLECTION).countDocuments({})).toBe(1)
  })
})
