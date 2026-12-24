import { beforeEach, describe, expect, it, vi } from 'vitest'

const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const credentials = vi.hoisted(() => ({ authenticateApiCredential: vi.fn() }))
const idempotency = vi.hoisted(() => ({
  claimIdempotencyKey: vi.fn(),
  completeIdempotencyKey: vi.fn(),
  releaseIdempotencyKey: vi.fn(),
}))
const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))
const mixesRepo = vi.hoisted(() => ({ listSavedMixes: vi.fn(), findSavedMix: vi.fn() }))
const crmRepo = vi.hoisted(() => ({
  listAdvisorCases: vi.fn(),
  getAdvisorCaseDetail: vi.fn(),
  updateAdvisorCase: vi.fn(),
}))
const tasksRepo = vi.hoisted(() => ({ createTask: vi.fn() }))
const reportsRepo = vi.hoisted(() => ({ getAdvisorReport: vi.fn() }))

vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/api/credentialsRepo', () => credentials)
vi.mock('@/server/api/idempotencyRepo', () => idempotency)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))
vi.mock('@/server/mixes/repo', () => mixesRepo)
vi.mock('@/server/crm/repo', () => crmRepo)
vi.mock('@/server/crm/tasksRepo', () => tasksRepo)
vi.mock('@/server/crm/reportsRepo', () => reportsRepo)

import { GET as getMeta } from '@/app/api/v1/route'
import { GET as listMixes } from '@/app/api/v1/mixes/route'
import { GET as getMixSummary } from '@/app/api/v1/mixes/[id]/summary/route'
import { GET as listCases } from '@/app/api/v1/cases/route'
import {
  GET as getCase,
  PATCH as patchCase,
} from '@/app/api/v1/cases/[id]/route'
import { POST as createTask } from '@/app/api/v1/cases/[id]/tasks/route'
import { GET as getReport } from '@/app/api/v1/reports/route'

const KEY = 'mfk_testkeyvalue1234567890abcdefghijk'
const AUTH_HEADER = { authorization: `Bearer ${KEY}` }

const OWNER = {
  id: 'owner-1',
  email: 'advisor@example.test',
  role: 'advisor',
}

const CREDENTIAL = {
  id: 'cred-1',
  ownerId: OWNER.id,
  ownerEmail: OWNER.email,
  ownerRole: 'advisor' as const,
  scopes: ['mixes:read', 'cases:read', 'cases:workflow', 'tasks:write', 'reports:read'],
  tokenPrefix: 'mfk_testkeyv',
}

const TASK = {
  id: 'task-1',
  caseId: 'case-1',
  title: 'Call the client',
  notes: null,
  stageId: null,
  owner: { id: OWNER.id, name: 'Avi', email: OWNER.email },
  dueAt: new Date('2026-03-11T10:00:00.000Z'),
  timeZone: 'Asia/Jerusalem',
  locale: 'he',
  priority: 'high',
  status: 'open',
  remindAt: null,
  reminderState: 'none',
  createdAt: new Date('2026-12-24T10:00:00.000Z'),
  updatedAt: new Date('2026-12-24T10:00:00.000Z'),
  completedAt: null,
  canManage: true,
}

const REPORT = {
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
}

const idParams = (id: string) => ({ params: Promise.resolve({ id }) })

function getRequest(url: string, headers: Record<string, string> = AUTH_HEADER) {
  return new Request(`https://app.test${url}`, { method: 'GET', headers })
}

function jsonRequest(
  url: string,
  body: unknown,
  options: { method?: string; headers?: Record<string, string> } = {},
) {
  const method = options.method ?? 'POST'
  return new Request(`https://app.test${url}`, {
    method,
    headers: { 'content-type': 'application/json', ...(options.headers ?? {}) },
    body: JSON.stringify(body),
  })
}

async function expectApiError(response: Response, status: number, code: string) {
  expect(response.status).toBe(status)
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(response.headers.get('x-request-id')).toBeTruthy()
  expect(response.headers.get('x-api-version')).toBe('v1')
  const body = (await response.json()) as {
    apiVersion: string
    requestId: string
    error: { code: string; message: string }
  }
  expect(body.apiVersion).toBe('v1')
  expect(body.requestId).toBeTruthy()
  expect(body.error.code).toBe(code)
  expect(body.error.message.length).toBeGreaterThan(0)
  expect(JSON.stringify(body)).not.toContain(KEY)
}

beforeEach(() => {
  vi.clearAllMocks()
  rate.consumeRateLimit.mockResolvedValue(true)
  credentials.authenticateApiCredential.mockResolvedValue({
    ok: true,
    credential: CREDENTIAL,
  })
  idempotency.claimIdempotencyKey.mockResolvedValue({ outcome: 'claimed' })
  idempotency.completeIdempotencyKey.mockResolvedValue(true)
  idempotency.releaseIdempotencyKey.mockResolvedValue(undefined)
  audit.recordAuditEvent.mockResolvedValue(undefined)
  mixesRepo.listSavedMixes.mockResolvedValue([])
  mixesRepo.findSavedMix.mockResolvedValue(null)
  crmRepo.listAdvisorCases.mockResolvedValue({
    cases: [],
    page: 1,
    pageSize: 10,
    total: 0,
    hasMore: false,
  })
  crmRepo.getAdvisorCaseDetail.mockResolvedValue(null)
  crmRepo.updateAdvisorCase.mockResolvedValue({
    ok: true,
    caseId: 'case-1',
    stageId: 'documents',
    nextAction: 'Send documents',
    assignedAdvisorId: 'advisor-1',
    changed: true,
  })
  tasksRepo.createTask.mockResolvedValue({ ok: true, task: TASK })
  reportsRepo.getAdvisorReport.mockResolvedValue({
    report: REPORT,
    scope: 'shared',
    generatedAt: '2026-12-24T10:00:00.000Z',
  })
})

describe('v1 API authentication, scope and role errors', () => {
  it('returns a stable error envelope for missing and invalid keys across routes', async () => {
    await expectApiError((await getMeta(new Request('https://app.test/api/v1'))), 401, 'missing_api_key')
    await expectApiError((await listMixes(getRequest('/api/v1/mixes', {}))), 401, 'missing_api_key')

    credentials.authenticateApiCredential.mockResolvedValue({ ok: false, reason: 'invalid' })
    await expectApiError((await listCases(getRequest('/api/v1/cases'))), 401, 'invalid_api_key')
    await expectApiError((await getReport(getRequest('/api/v1/reports'))), 401, 'invalid_api_key')
    await expectApiError(
      (await patchCase(
        jsonRequest('/api/v1/cases/case-1', { stageId: 'documents' }, { method: 'PATCH', headers: AUTH_HEADER }),
        idParams('case-1'),
      )),
      401,
      'invalid_api_key',
    )
    expect(credentials.authenticateApiCredential).toHaveBeenCalledWith(KEY)
  })

  it('enforces scopes, minimum role and the per-credential rate limit', async () => {
    credentials.authenticateApiCredential.mockResolvedValue({
      ok: true,
      credential: { ...CREDENTIAL, scopes: ['mixes:read'] },
    })
    await expectApiError((await listCases(getRequest('/api/v1/cases'))), 403, 'insufficient_scope')
    await expectApiError(
      (await createTask(
        jsonRequest(
          '/api/v1/cases/case-1/tasks',
          { title: 'Call' },
          { headers: { ...AUTH_HEADER, 'idempotency-key': 'task-key-0001' } },
        ),
        idParams('case-1'),
      )),
      403,
      'insufficient_scope',
    )
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'api-v1-read',
      key: 'cred-1',
      windowSeconds: 60,
      max: 120,
    })
    expect(crmRepo.listAdvisorCases).not.toHaveBeenCalled()

    credentials.authenticateApiCredential.mockResolvedValue({
      ok: true,
      credential: { ...CREDENTIAL, ownerRole: 'client' },
    })
    await expectApiError((await listCases(getRequest('/api/v1/cases'))), 403, 'forbidden')
    await expectApiError((await getReport(getRequest('/api/v1/reports'))), 403, 'forbidden')
    // Mixes stay available to any owner role.
    expect((await listMixes(getRequest('/api/v1/mixes'))).status).toBe(200)

    credentials.authenticateApiCredential.mockResolvedValue({
      ok: true,
      credential: CREDENTIAL,
    })
    rate.consumeRateLimit.mockResolvedValueOnce(false)
    const limited = await listMixes(getRequest('/api/v1/mixes'))
    await expectApiError(limited, 429, 'rate_limited')
    expect(limited.headers.get('retry-after')).toBe('60')

    rate.consumeRateLimit.mockResolvedValueOnce(false)
    await expectApiError(
      (await patchCase(
        jsonRequest('/api/v1/cases/case-1', { stageId: 'documents' }, { method: 'PATCH', headers: AUTH_HEADER }),
        idParams('case-1'),
      )),
      429,
      'rate_limited',
    )
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'api-v1-write',
      key: 'cred-1',
      windowSeconds: 60,
      max: 60,
    })
  })

  it('accepts X-API-Key and returns version discovery without owner email', async () => {
    const response = await getMeta(
      new Request('https://app.test/api/v1', { headers: { 'x-api-key': KEY } }),
    )
    expect(response.status).toBe(200)
    expect(credentials.authenticateApiCredential).toHaveBeenCalledWith(KEY)
    const body = (await response.json()) as {
      apiVersion: string
      requestId: string
      scopes: string[]
      ownerRole: string
      endpoints: unknown[]
      contract: string
    }
    expect(body.apiVersion).toBe('v1')
    expect(body.contract).toBe('v1')
    expect(body.requestId).toBeTruthy()
    expect(body.scopes).toEqual(CREDENTIAL.scopes)
    expect(body.ownerRole).toBe('advisor')
    expect(body.endpoints).toHaveLength(8)
    expect(JSON.stringify(body)).not.toContain(OWNER.email)
    expect(JSON.stringify(body)).not.toContain(KEY)
    expect(response.headers.get('cache-control')).toBe('no-store')
  })
})

describe('v1 mixes and reports routes', () => {
  it('returns only the key owner mixes and scopes summaries to owned ids', async () => {
    mixesRepo.listSavedMixes.mockResolvedValue([
      {
        id: 'mix-1',
        label: 'My mix',
        tracks: [],
        termYears: 20,
        scenario: null,
        createdAt: new Date('2026-12-01T00:00:00.000Z'),
        updatedAt: new Date('2026-12-01T00:00:00.000Z'),
      },
    ])
    const list = await listMixes(getRequest('/api/v1/mixes?userId=someone-else'))
    expect(list.status).toBe(200)
    expect(mixesRepo.listSavedMixes).toHaveBeenCalledWith(OWNER.id)
    const listBody = (await list.json()) as {
      mixes: Array<{ id: string }>
      max: number
      apiVersion: string
      requestId: string
    }
    expect(listBody.apiVersion).toBe('v1')
    expect(listBody.mixes).toHaveLength(1)
    expect(listBody.max).toBeGreaterThan(0)

    await expectApiError(
      (await getMixSummary(getRequest('/api/v1/mixes/mix-1/summary'), idParams('mix-1'))),
      404,
      'not_found',
    )
    expect(mixesRepo.findSavedMix).toHaveBeenCalledWith(OWNER.id, 'mix-1')

    mixesRepo.findSavedMix.mockResolvedValue({
      id: 'mix-1',
      label: 'My mix',
      tracks: [],
      termYears: 20,
      scenario: null,
      createdAt: new Date('2026-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-12-01T00:00:00.000Z'),
    })
    const summary = await getMixSummary(
      getRequest('/api/v1/mixes/mix-1/summary'),
      idParams('mix-1'),
    )
    expect(summary.status).toBe(200)
    const summaryBody = (await summary.json()) as {
      summary: { mixId: string; label: string; propertyValue: null; hasScenario: boolean }
    }
    expect(summaryBody.summary.mixId).toBe('mix-1')
    expect(summaryBody.summary.label).toBe('My mix')
    expect(summaryBody.summary.propertyValue).toBeNull()
    expect(summaryBody.summary.hasScenario).toBe(false)
  })

  it('returns the scoped report and refuses when the owner cannot see reports', async () => {
    const response = await getReport(getRequest('/api/v1/reports'))
    expect(response.status).toBe(200)
    expect(reportsRepo.getAdvisorReport).toHaveBeenCalledWith({
      id: OWNER.id,
      role: 'advisor',
    })
    const body = (await response.json()) as {
      report: { totals: { cases: number } }
      scope: string
      generatedAt: string
      apiVersion: string
    }
    expect(body.scope).toBe('shared')
    expect(body.generatedAt).toBe('2026-12-24T10:00:00.000Z')
    expect(body.report.totals.cases).toBe(0)
    expect(body.apiVersion).toBe('v1')

    reportsRepo.getAdvisorReport.mockResolvedValueOnce(null)
    await expectApiError((await getReport(getRequest('/api/v1/reports'))), 403, 'forbidden')
  })
})

describe('v1 cases routes', () => {
  it('lists scoped cases with validated query parameters', async () => {
    const response = await listCases(getRequest('/api/v1/cases?stage=documents&page=2&pageSize=5'))
    expect(response.status).toBe(200)
    expect(crmRepo.listAdvisorCases).toHaveBeenCalledWith(
      { id: OWNER.id, role: 'advisor' },
      { q: '', page: 2, pageSize: 5, stageId: 'documents' },
    )
    const body = (await response.json()) as {
      cases: unknown[]
      page: number
      total: number
      apiVersion: string
    }
    expect(body).toMatchObject({ cases: [], page: 1, total: 0, apiVersion: 'v1' })

    await expectApiError(
      (await listCases(getRequest('/api/v1/cases?pageSize=999'))),
      400,
      'invalid_query',
    )
    await expectApiError(
      (await listCases(getRequest('/api/v1/cases?unknown=1'))),
      400,
      'invalid_query',
    )
  })

  it('reads one case and maps repository failures to stable errors', async () => {
    await expectApiError(
      (await getCase(getRequest('/api/v1/cases/case-1'), idParams('case-1'))),
      404,
      'not_found',
    )
    crmRepo.getAdvisorCaseDetail.mockResolvedValueOnce({ id: 'case-1', status: 'active' })
    const response = await getCase(getRequest('/api/v1/cases/case-1'), idParams('case-1'))
    expect(response.status).toBe(200)
    const body = (await response.json()) as { case: { id: string }; apiVersion: string }
    expect(body.case.id).toBe('case-1')
    expect(body.apiVersion).toBe('v1')
    expect(crmRepo.getAdvisorCaseDetail).toHaveBeenCalledWith(
      { id: OWNER.id, role: 'advisor' },
      'case-1',
    )
  })

  it('updates case workflow with validation, error mapping and api-source audit metadata', async () => {
    await expectApiError(
      (await patchCase(
        jsonRequest('/api/v1/cases/case-1', {}, { method: 'PATCH', headers: AUTH_HEADER }),
        idParams('case-1'),
      )),
      400,
      'invalid_body',
    )
    expect(crmRepo.updateAdvisorCase).not.toHaveBeenCalled()

    const response = await patchCase(
      jsonRequest(
        '/api/v1/cases/case-1',
        { stageId: 'documents', nextAction: 'Send documents' },
        { method: 'PATCH', headers: AUTH_HEADER },
      ),
      idParams('case-1'),
    )
    expect(response.status).toBe(200)
    const body = (await response.json()) as {
      case: { id: string; stageId: string; changed: boolean }
      apiVersion: string
    }
    expect(body.case).toEqual({
      id: 'case-1',
      stageId: 'documents',
      nextAction: 'Send documents',
      assignedAdvisorId: 'advisor-1',
      changed: true,
    })
    expect(body.apiVersion).toBe('v1')
    expect(crmRepo.updateAdvisorCase).toHaveBeenCalledWith(
      { id: OWNER.id, role: 'advisor' },
      'case-1',
      { stageId: 'documents', nextAction: 'Send documents' },
    )
    expect(audit.recordAuditEvent).toHaveBeenCalledTimes(2)
    const actions = audit.recordAuditEvent.mock.calls.map(
      (call) => (call[0] as { action: string }).action,
    )
    expect(actions).toEqual(['crm.case.stage', 'crm.case.next_action'])
    const record = audit.recordAuditEvent.mock.calls[0][0] as {
      metadata: Record<string, unknown>
    }
    expect(record.metadata).toEqual({
      changed: true,
      source: 'api_key',
      credentialId: 'cred-1',
    })
    expect(JSON.stringify(record.metadata)).not.toContain('Send documents')

    for (const [reason, status, code] of [
      ['not_found', 404, 'not_found'],
      ['forbidden', 403, 'forbidden'],
      ['invalid_stage', 400, 'invalid_stage'],
      ['advisor_not_found', 404, 'advisor_not_found'],
      ['invalid_target', 400, 'invalid_target'],
    ] as const) {
      crmRepo.updateAdvisorCase.mockResolvedValueOnce({ ok: false, reason })
      await expectApiError(
        (await patchCase(
          jsonRequest(
            '/api/v1/cases/case-1',
            { stageId: 'documents' },
            { method: 'PATCH', headers: AUTH_HEADER },
          ),
          idParams('case-1'),
        )),
        status,
        code,
      )
    }
  })
})

describe('v1 task creation with idempotency', () => {
  const validTask = { title: 'Call the client', priority: 'high' }

  it('requires a valid Idempotency-Key header before touching the repository', async () => {
    await expectApiError(
      (await createTask(
        jsonRequest('/api/v1/cases/case-1/tasks', validTask, { headers: AUTH_HEADER }),
        idParams('case-1'),
      )),
      400,
      'idempotency_key_required',
    )
    await expectApiError(
      (await createTask(
        jsonRequest('/api/v1/cases/case-1/tasks', validTask, {
          headers: { ...AUTH_HEADER, 'idempotency-key': 'short' },
        }),
        idParams('case-1'),
      )),
      400,
      'invalid_idempotency_key',
    )
    await expectApiError(
      (await createTask(
        jsonRequest(
          '/api/v1/cases/case-1/tasks',
          { title: '' },
          { headers: { ...AUTH_HEADER, 'idempotency-key': 'task-key-0001' } },
        ),
        idParams('case-1'),
      )),
      400,
      'invalid_body',
    )
    expect(idempotency.claimIdempotencyKey).not.toHaveBeenCalled()
    expect(tasksRepo.createTask).not.toHaveBeenCalled()
  })

  it('creates a task once, stores the response and audits ids and flags only', async () => {
    const response = await createTask(
      jsonRequest('/api/v1/cases/case-1/tasks', validTask, {
        headers: { ...AUTH_HEADER, 'idempotency-key': 'task-key-0001' },
      }),
      idParams('case-1'),
    )
    expect(response.status).toBe(201)
    expect(response.headers.get('idempotency-key')).toBe('task-key-0001')
    expect(response.headers.get('cache-control')).toBe('no-store')
    const body = (await response.json()) as {
      apiVersion: string
      requestId: string
      task: { id: string }
    }
    expect(body.apiVersion).toBe('v1')
    expect(body.requestId).toBeTruthy()
    expect(body.task.id).toBe('task-1')

    expect(idempotency.claimIdempotencyKey).toHaveBeenCalledWith(
      expect.objectContaining({
        credentialId: 'cred-1',
        key: 'task-key-0001',
        now: expect.any(Date),
      }),
    )
    expect(tasksRepo.createTask).toHaveBeenCalledWith(
      { id: OWNER.id, role: 'advisor' },
      'case-1',
      expect.objectContaining({ title: 'Call the client', priority: 'high' }),
      expect.any(Date),
    )
    expect(idempotency.completeIdempotencyKey).toHaveBeenCalledWith(
      expect.objectContaining({
        credentialId: 'cred-1',
        key: 'task-key-0001',
        statusCode: 201,
        body: expect.stringContaining('"task-1"'),
        now: expect.any(Date),
      }),
    )
    const record = audit.recordAuditEvent.mock.calls[0][0] as {
      action: string
      metadata: Record<string, unknown>
    }
    expect(record.action).toBe('crm.task.create')
    expect(record.metadata).toEqual({
      caseId: 'case-1',
      priority: 'high',
      status: 'open',
      hasDue: true,
      reminder: false,
      source: 'api_key',
      credentialId: 'cred-1',
    })
    expect(JSON.stringify(record.metadata)).not.toContain('Call the client')
  })

  it('replays a stored response for a retry without creating a duplicate', async () => {
    const storedBody = JSON.stringify({
      apiVersion: 'v1',
      requestId: 'first-request',
      task: TASK,
    })
    idempotency.claimIdempotencyKey.mockResolvedValueOnce({
      outcome: 'replay',
      statusCode: 201,
      body: storedBody,
      expiresAt: new Date('2026-12-25T10:00:00.000Z'),
    })
    const response = await createTask(
      jsonRequest('/api/v1/cases/case-1/tasks', validTask, {
        headers: { ...AUTH_HEADER, 'idempotency-key': 'task-key-0001' },
      }),
      idParams('case-1'),
    )
    expect(response.status).toBe(201)
    expect(response.headers.get('idempotent-replayed')).toBe('true')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.text()).toBe(storedBody)
    expect(tasksRepo.createTask).not.toHaveBeenCalled()
    expect(idempotency.completeIdempotencyKey).not.toHaveBeenCalled()
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
  })

  it('refuses conflicting and concurrent duplicate keys', async () => {
    idempotency.claimIdempotencyKey.mockResolvedValueOnce({ outcome: 'conflict' })
    await expectApiError(
      (await createTask(
        jsonRequest('/api/v1/cases/case-1/tasks', validTask, {
          headers: { ...AUTH_HEADER, 'idempotency-key': 'task-key-0001' },
        }),
        idParams('case-1'),
      )),
      409,
      'idempotency_conflict',
    )
    idempotency.claimIdempotencyKey.mockResolvedValueOnce({ outcome: 'in_progress' })
    await expectApiError(
      (await createTask(
        jsonRequest('/api/v1/cases/case-1/tasks', validTask, {
          headers: { ...AUTH_HEADER, 'idempotency-key': 'task-key-0001' },
        }),
        idParams('case-1'),
      )),
      409,
      'idempotency_in_progress',
    )
    expect(tasksRepo.createTask).not.toHaveBeenCalled()
  })

  it('releases the claim on repository failures and safe 500s', async () => {
    for (const [reason, status, code] of [
      ['not_found', 404, 'not_found'],
      ['forbidden', 403, 'forbidden'],
      ['invalid_stage', 400, 'invalid_stage'],
      ['owner_not_found', 404, 'owner_not_found'],
      ['invalid_owner', 400, 'invalid_owner'],
      ['reminder_requires_due', 400, 'reminder_requires_due'],
    ] as const) {
      tasksRepo.createTask.mockResolvedValueOnce({ ok: false, reason })
      await expectApiError(
        (await createTask(
          jsonRequest('/api/v1/cases/case-1/tasks', validTask, {
            headers: { ...AUTH_HEADER, 'idempotency-key': 'task-key-0001' },
          }),
          idParams('case-1'),
        )),
        status,
        code,
      )
      expect(idempotency.releaseIdempotencyKey).toHaveBeenCalledWith('cred-1', 'task-key-0001')
    }
    expect(idempotency.completeIdempotencyKey).not.toHaveBeenCalled()

    idempotency.releaseIdempotencyKey.mockClear()
    tasksRepo.createTask.mockRejectedValueOnce(
      new Error('secret-owner@example.test and task title must not be logged'),
    )
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      await expectApiError(
        (await createTask(
          jsonRequest('/api/v1/cases/case-1/tasks', validTask, {
            headers: { ...AUTH_HEADER, 'idempotency-key': 'task-key-0002' },
          }),
          idParams('case-1'),
        )),
        500,
        'internal_error',
      )
      const logged = errorLog.mock.calls.flat().join(' ')
      expect(logged).toContain('tasks.create')
      expect(logged).toContain('Error')
      expect(logged).not.toContain('secret-owner@example.test')
      expect(logged).not.toContain('must not be logged')
      expect(logged).not.toContain(KEY)
      expect(idempotency.releaseIdempotencyKey).toHaveBeenCalledWith('cred-1', 'task-key-0002')
    } finally {
      errorLog.mockRestore()
    }
  })
})
