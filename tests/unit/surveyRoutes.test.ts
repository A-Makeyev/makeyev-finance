import { beforeEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const repo = vi.hoisted(() => ({
  listCaseSurveys: vi.fn(),
  createSurvey: vi.fn(),
  getSurveyDetail: vi.fn(),
  updateSurvey: vi.fn(),
  deleteSurvey: vi.fn(),
  submitSurveyResponse: vi.fn(),
  listSurveyResponses: vi.fn(),
}))
const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/crm/surveysRepo', () => repo)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))

import {
  GET as listCaseSurveys,
  POST as createSurvey,
} from '@/app/api/advisor-cases/[id]/surveys/route'
import {
  GET as getSurvey,
  PATCH as updateSurvey,
  DELETE as deleteSurvey,
} from '@/app/api/surveys/[id]/route'
import {
  GET as listResponses,
  POST as submitResponse,
} from '@/app/api/surveys/[id]/responses/route'

const CLIENT = { id: 'client-1', name: 'Dana', email: 'dana@example.test', role: 'client' }
const ADVISOR = { id: 'advisor-1', name: 'Avi', email: 'avi@example.test', role: 'advisor' }
const ADMIN = { id: 'admin-1', name: 'Admin', email: 'admin@example.test', role: 'admin' }

function jsonRequest(url: string, body: unknown, method = 'POST') {
  return new Request(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const idParams = (id: string) => ({ params: Promise.resolve({ id }) })

const SURVEY = {
  id: 'survey-1',
  caseId: 'case-1',
  title: 'Documents feedback',
  intro: null,
  milestone: 'documents',
  retentionDays: 30,
  questions: [
    { id: 'q1', prompt: 'How was it?', type: 'rating', required: true, options: [] },
  ],
  status: 'open',
  closedAt: null,
  createdAt: new Date('2026-12-24T10:00:00.000Z'),
  updatedAt: new Date('2026-12-24T10:00:00.000Z'),
  responseCount: 0,
  submitted: null,
  canRespond: null,
  canManage: true,
}

const VALID_CREATE = {
  title: 'Documents feedback',
  milestone: 'documents',
  retentionDays: 30,
  questions: [{ id: 'q1', prompt: 'How was it?', type: 'rating', required: true }],
}

const VALID_RESPONSE = {
  consent: true,
  attribution: 'named',
  answers: [{ questionId: 'q1', value: 5 }],
}

beforeEach(() => {
  vi.clearAllMocks()
  rate.consumeRateLimit.mockResolvedValue(true)
  audit.recordAuditEvent.mockResolvedValue(undefined)
  repo.listCaseSurveys.mockResolvedValue({
    surveys: [SURVEY],
    access: 'assignedAdvisor',
    canManage: true,
  })
  repo.createSurvey.mockResolvedValue({ ok: true, survey: SURVEY })
  repo.getSurveyDetail.mockResolvedValue({ ...SURVEY, aggregate: null })
  repo.updateSurvey.mockResolvedValue({ ok: true, survey: SURVEY, changed: true })
  repo.deleteSurvey.mockResolvedValue({
    ok: true,
    surveyId: 'survey-1',
    caseId: 'case-1',
    deletedResponses: 1,
  })
  repo.submitSurveyResponse.mockResolvedValue({
    ok: true,
    surveyId: 'survey-1',
    caseId: 'case-1',
    attribution: 'named',
    submittedAt: new Date('2026-12-24T10:00:00.000Z'),
    expiresAt: new Date('2027-01-23T10:00:00.000Z'),
  })
  repo.listSurveyResponses.mockResolvedValue({ ok: true, responses: [] })
})

describe('survey route authentication and role checks', () => {
  it('rejects signed-out requests on every survey endpoint', async () => {
    session.getServerSession.mockResolvedValue(null)
    const getReq = () => new Request('https://app.test/api/surveys/survey-1')
    const delReq = () => new Request('https://app.test/api/surveys/survey-1', { method: 'DELETE' })

    expect((await listCaseSurveys(getReq(), idParams('case-1'))).status).toBe(401)
    expect((await createSurvey(jsonRequest('https://app.test/x', VALID_CREATE), idParams('case-1'))).status).toBe(401)
    expect((await getSurvey(getReq(), idParams('survey-1'))).status).toBe(401)
    expect((await updateSurvey(jsonRequest('https://app.test/x', { status: 'closed' }, 'PATCH'), idParams('survey-1'))).status).toBe(401)
    expect((await deleteSurvey(delReq(), idParams('survey-1'))).status).toBe(401)
    expect((await listResponses(getReq(), idParams('survey-1'))).status).toBe(401)
    expect((await submitResponse(jsonRequest('https://app.test/x', VALID_RESPONSE), idParams('survey-1'))).status).toBe(401)
    expect(repo.createSurvey).not.toHaveBeenCalled()
    expect(repo.submitSurveyResponse).not.toHaveBeenCalled()
  })

  it('lets a client read the case surveys and submit a response but blocks management and results', async () => {
    session.getServerSession.mockResolvedValue({ user: CLIENT })
    repo.listCaseSurveys.mockResolvedValue({
      surveys: [{ ...SURVEY, responseCount: null, submitted: false, canRespond: true, canManage: false }],
      access: 'client',
      canManage: false,
    })

    expect((await listCaseSurveys(new Request('https://app.test/x'), idParams('case-1'))).status).toBe(200)
    expect((await getSurvey(new Request('https://app.test/x'), idParams('survey-1'))).status).toBe(200)
    expect((await createSurvey(jsonRequest('https://app.test/x', VALID_CREATE), idParams('case-1'))).status).toBe(403)
    expect((await updateSurvey(jsonRequest('https://app.test/x', { status: 'closed' }, 'PATCH'), idParams('survey-1'))).status).toBe(403)
    expect((await deleteSurvey(new Request('https://app.test/x', { method: 'DELETE' }), idParams('survey-1'))).status).toBe(403)
    expect((await listResponses(new Request('https://app.test/x'), idParams('survey-1'))).status).toBe(403)

    const submitted = await submitResponse(
      jsonRequest('https://app.test/x', VALID_RESPONSE),
      idParams('survey-1'),
    )
    expect(submitted.status).toBe(201)
  })

  it('lets an admin and collaborators read results while writes stay limited to advisor routes', async () => {
    session.getServerSession.mockResolvedValue({ user: ADMIN })
    expect((await listResponses(new Request('https://app.test/x'), idParams('survey-1'))).status).toBe(200)
    expect((await updateSurvey(jsonRequest('https://app.test/x', { status: 'closed' }, 'PATCH'), idParams('survey-1'))).status).toBe(200)
  })
})

describe('survey routes validation, rate limits and audit', () => {
  it('creates a survey and audits ids, milestone and counts without title or prompts', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    const response = await createSurvey(
      jsonRequest('https://app.test/api/advisor-cases/case-1/surveys', VALID_CREATE),
      idParams('case-1'),
    )
    expect(response.status).toBe(201)
    expect(repo.createSurvey).toHaveBeenCalledWith(
      { id: ADVISOR.id, role: 'advisor' },
      'case-1',
      expect.objectContaining({ title: 'Documents feedback', milestone: 'documents' }),
    )
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'crm-surveys',
      key: ADVISOR.id,
      windowSeconds: 60,
      max: 60,
    })
    const record = audit.recordAuditEvent.mock.calls[0][0] as {
      action: string
      metadata: Record<string, unknown>
    }
    expect(record.action).toBe('crm.survey.create')
    expect(record.metadata).toEqual({
      caseId: 'case-1',
      milestone: 'documents',
      retentionDays: 30,
      questionCount: 1,
      status: 'open',
    })
    expect(JSON.stringify(record.metadata)).not.toContain('Documents feedback')
    expect(JSON.stringify(record.metadata)).not.toContain('How was it?')
  })

  it('rejects invalid bodies and maps repository failures to the right status', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    expect(
      (await createSurvey(jsonRequest('https://app.test/x', { title: 'No questions' }), idParams('case-1'))).status,
    ).toBe(400)
    expect(repo.createSurvey).not.toHaveBeenCalled()

    repo.createSurvey.mockResolvedValueOnce({ ok: false, reason: 'forbidden' })
    expect(
      (await createSurvey(jsonRequest('https://app.test/x', VALID_CREATE), idParams('case-1'))).status,
    ).toBe(403)
    repo.createSurvey.mockResolvedValueOnce({ ok: false, reason: 'survey_limit' })
    expect(
      (await createSurvey(jsonRequest('https://app.test/x', VALID_CREATE), idParams('case-1'))).status,
    ).toBe(409)
    repo.createSurvey.mockResolvedValueOnce({ ok: false, reason: 'not_found' })
    expect(
      (await createSurvey(jsonRequest('https://app.test/x', VALID_CREATE), idParams('case-1'))).status,
    ).toBe(404)

    expect(
      (await updateSurvey(jsonRequest('https://app.test/x', {}, 'PATCH'), idParams('survey-1'))).status,
    ).toBe(400)
    repo.updateSurvey.mockResolvedValueOnce({ ok: false, reason: 'locked' })
    expect(
      (await updateSurvey(jsonRequest('https://app.test/x', { title: 'New' }, 'PATCH'), idParams('survey-1'))).status,
    ).toBe(409)

    repo.deleteSurvey.mockResolvedValueOnce({ ok: false, reason: 'not_found' })
    expect(
      (await deleteSurvey(new Request('https://app.test/x', { method: 'DELETE' }), idParams('survey-1'))).status,
    ).toBe(404)
  })

  it('audits survey updates and deletes with counts and flags only', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    const updated = await updateSurvey(
      jsonRequest('https://app.test/x', { title: 'New title', status: 'closed' }, 'PATCH'),
      idParams('survey-1'),
    )
    expect(updated.status).toBe(200)
    const updateRecord = audit.recordAuditEvent.mock.calls[0][0] as {
      action: string
      metadata: Record<string, unknown>
    }
    expect(updateRecord.action).toBe('crm.survey.update')
    expect(updateRecord.metadata).toEqual({
      caseId: 'case-1',
      status: 'open',
      configChanged: true,
      changed: true,
    })

    const deleted = await deleteSurvey(
      new Request('https://app.test/x', { method: 'DELETE' }),
      idParams('survey-1'),
    )
    expect(deleted.status).toBe(200)
    expect(await deleted.json()).toEqual({ ok: true, surveyId: 'survey-1' })
    const deleteRecord = audit.recordAuditEvent.mock.calls[1][0] as {
      action: string
      metadata: Record<string, unknown>
    }
    expect(deleteRecord.action).toBe('crm.survey.delete')
    expect(deleteRecord.metadata).toEqual({ caseId: 'case-1', deletedResponses: 1 })
  })

  it('validates and maps response submissions and audits attribution without answer content', async () => {
    session.getServerSession.mockResolvedValue({ user: CLIENT })
    expect(
      (await submitResponse(
        jsonRequest('https://app.test/x', { ...VALID_RESPONSE, consent: 'yes' }),
        idParams('survey-1'),
      )).status,
    ).toBe(400)
    const bad = await submitResponse(
      jsonRequest('https://app.test/x', { ...VALID_RESPONSE, attribution: 'public' }),
      idParams('survey-1'),
    )
    expect(bad.status).toBe(400)
    expect(repo.submitSurveyResponse).not.toHaveBeenCalled()

    expect(
      (await submitResponse(jsonRequest('https://app.test/x', VALID_RESPONSE), idParams('survey-1'))).status,
    ).toBe(201)
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'crm-survey-responses',
      key: CLIENT.id,
      windowSeconds: 60,
      max: 20,
    })
    const record = audit.recordAuditEvent.mock.calls[0][0] as {
      action: string
      metadata: Record<string, unknown>
    }
    expect(record.action).toBe('crm.survey.response.submit')
    expect(record.metadata).toEqual({
      caseId: 'case-1',
      attribution: 'named',
      attributed: true,
    })

    for (const [reason, status] of [
      ['consent_required', 400],
      ['missing_required', 400],
      ['invalid_answer', 400],
      ['closed', 400],
      ['already_responded', 409],
      ['forbidden', 403],
      ['not_found', 404],
    ] as const) {
      repo.submitSurveyResponse.mockResolvedValueOnce({ ok: false, reason })
      const response = await submitResponse(
        jsonRequest('https://app.test/x', VALID_RESPONSE),
        idParams('survey-1'),
      )
      expect(response.status).toBe(status)
    }
  })

  it('returns rate_limited when a write bucket is exhausted', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    rate.consumeRateLimit.mockResolvedValue(false)
    expect(
      (await createSurvey(jsonRequest('https://app.test/x', VALID_CREATE), idParams('case-1'))).status,
    ).toBe(429)
    expect(
      (await updateSurvey(jsonRequest('https://app.test/x', { status: 'closed' }, 'PATCH'), idParams('survey-1'))).status,
    ).toBe(429)
    expect(
      (await deleteSurvey(new Request('https://app.test/x', { method: 'DELETE' }), idParams('survey-1'))).status,
    ).toBe(429)
    session.getServerSession.mockResolvedValue({ user: CLIENT })
    expect(
      (await submitResponse(jsonRequest('https://app.test/x', VALID_RESPONSE), idParams('survey-1'))).status,
    ).toBe(429)
    expect(repo.createSurvey).not.toHaveBeenCalled()
    expect(repo.submitSurveyResponse).not.toHaveBeenCalled()
  })
})
