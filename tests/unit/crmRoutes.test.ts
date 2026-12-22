import { beforeEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const repo = vi.hoisted(() => ({
  createAdvisorCase: vi.fn(),
  listAdvisorCases: vi.fn(),
  getAdvisorCaseDetail: vi.fn(),
  updateAdvisorCase: vi.fn(),
  acceptAdvisorCase: vi.fn(),
  addCaseCollaborator: vi.fn(),
  removeCaseCollaborator: vi.fn(),
  revokeAdvisorCase: vi.fn(),
  listClientCaseShares: vi.fn(),
  getAdvisorPipeline: vi.fn(),
  saveAdvisorPipeline: vi.fn(),
  listCaseNotesForAdvisorCase: vi.fn(),
  addCaseNoteForAdvisorCase: vi.fn(),
  findClientMixOptions: vi.fn(),
}))
const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/crm/repo', () => repo)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))

import { GET as listCases, POST as createCase } from '@/app/api/advisor-cases/route'
import { GET as getClientMixes } from '@/app/api/advisor-cases/client-mixes/route'
import {
  GET as getCase,
  PATCH as patchCase,
} from '@/app/api/advisor-cases/[id]/route'
import { POST as acceptCase } from '@/app/api/advisor-cases/[id]/accept/route'
import { POST as addCollaborator } from '@/app/api/advisor-cases/[id]/collaborators/route'
import { DELETE as removeCollaborator } from '@/app/api/advisor-cases/[id]/collaborators/[advisorId]/route'
import { GET as getPipeline, PUT as putPipeline } from '@/app/api/advisor-pipeline/route'
import {
  GET as getCaseNotes,
  POST as addCaseNote,
} from '@/app/api/advisor-cases/[id]/notes/route'
import { GET as listShares } from '@/app/api/case-shares/route'
import { DELETE as deleteShare } from '@/app/api/case-shares/[id]/route'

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

function rawRequest(url: string, body: string, method = 'POST') {
  return new Request(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body,
  })
}

const idParams = (id: string) => ({ params: Promise.resolve({ id }) })
const collabParams = (id: string, advisorId: string) => ({
  params: Promise.resolve({ id, advisorId }),
})

beforeEach(() => {
  vi.clearAllMocks()
  rate.consumeRateLimit.mockResolvedValue(true)
  audit.recordAuditEvent.mockResolvedValue(undefined)
})

describe('CRM route authentication and role checks', () => {
  it('rejects signed-out requests on every CRM endpoint', async () => {
    session.getServerSession.mockResolvedValue(null)
    const getReq = () => new Request('https://app.test/api/advisor-cases')
    const deleteReq = () =>
      new Request('https://app.test/api/case-shares/case-1', { method: 'DELETE' })

    expect((await listCases(getReq())).status).toBe(401)
    expect((await createCase(jsonRequest('https://app.test/api/advisor-cases', {}))).status).toBe(401)
    expect((await getCase(getReq(), idParams('case-1'))).status).toBe(401)
    expect(
      (await patchCase(jsonRequest('https://app.test/api/advisor-cases/case-1', {}, 'PATCH'), idParams('case-1')))
        .status,
    ).toBe(401)
    expect(
      (await acceptCase(new Request('https://app.test/api/advisor-cases/case-1/accept', { method: 'POST' }), idParams('case-1')))
        .status,
    ).toBe(401)
    expect(
      (await addCollaborator(jsonRequest('https://app.test/api/advisor-cases/case-1/collaborators', {}), idParams('case-1')))
        .status,
    ).toBe(401)
    expect(
      (await removeCollaborator(deleteReq(), collabParams('case-1', 'advisor-2'))).status,
    ).toBe(401)
    expect((await getPipeline()).status).toBe(401)
    expect((await putPipeline(jsonRequest('https://app.test/api/advisor-pipeline', {}, 'PUT'))).status).toBe(401)
    expect((await getCaseNotes(getReq(), idParams('case-1'))).status).toBe(401)
    expect(
      (await addCaseNote(jsonRequest('https://app.test/api/advisor-cases/case-1/notes', {}), idParams('case-1')))
        .status,
    ).toBe(401)
    expect((await listShares()).status).toBe(401)
    expect((await deleteShare(deleteReq(), idParams('case-1'))).status).toBe(401)
    expect(repo.createAdvisorCase).not.toHaveBeenCalled()
    expect(repo.getAdvisorCaseDetail).not.toHaveBeenCalled()
    expect(repo.listClientCaseShares).not.toHaveBeenCalled()
  })

  it('blocks client accounts from advisor-only endpoints', async () => {
    session.getServerSession.mockResolvedValue({ user: CLIENT })
    const req = new Request('https://app.test/api/advisor-cases')

    expect((await listCases(req)).status).toBe(403)
    expect((await getCase(req, idParams('case-1'))).status).toBe(403)
    expect(
      (await patchCase(jsonRequest('https://app.test/api/advisor-cases/case-1', { nextAction: 'x' }, 'PATCH'), idParams('case-1')))
        .status,
    ).toBe(403)
    expect(
      (await acceptCase(new Request('https://app.test/api/advisor-cases/case-1/accept', { method: 'POST' }), idParams('case-1')))
        .status,
    ).toBe(403)
    expect(
      (await addCollaborator(jsonRequest('https://app.test/api/advisor-cases/case-1/collaborators', { advisorEmail: 'a@example.com' }), idParams('case-1')))
        .status,
    ).toBe(403)
    expect(
      (await removeCollaborator(new Request('https://app.test/x', { method: 'DELETE' }), collabParams('case-1', 'a2')))
        .status,
    ).toBe(403)
    expect((await getPipeline()).status).toBe(403)
    expect((await putPipeline(jsonRequest('https://app.test/api/advisor-pipeline', { stages: [] }, 'PUT'))).status).toBe(403)
    expect((await getCaseNotes(req, idParams('case-1'))).status).toBe(403)
    expect(
      (await addCaseNote(jsonRequest('https://app.test/api/advisor-cases/case-1/notes', { body: 'Hi' }), idParams('case-1')))
        .status,
    ).toBe(403)
    expect(repo.getAdvisorCaseDetail).not.toHaveBeenCalled()
  })

  it('lets a signed-in client list their own shares', async () => {
    session.getServerSession.mockResolvedValue({ user: CLIENT })
    repo.listClientCaseShares.mockResolvedValue([{ id: 'case-1', status: 'pending' }])

    const response = await listShares()
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    await expect(response.json()).resolves.toEqual({ shares: [{ id: 'case-1', status: 'pending' }] })
    expect(repo.listClientCaseShares).toHaveBeenCalledWith('client-1')
  })
})

describe('GET /api/advisor-cases/client-mixes', () => {
  it('is admin-only and returns a client saved mixes by email', async () => {
    session.getServerSession.mockResolvedValue(null)
    expect((await getClientMixes(new Request('https://app.test/x'))).status).toBe(401)
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    expect(
      (
        await getClientMixes(
          new Request('https://app.test/api/advisor-cases/client-mixes?clientEmail=client%40example.com'),
        )
      ).status,
    ).toBe(403)

    session.getServerSession.mockResolvedValue({ user: ADMIN })
    repo.findClientMixOptions.mockResolvedValue({
      client: { email: 'client@example.com', name: 'Dana' },
      mixes: [{ id: 'mix-1', label: 'First home' }],
    })
    const response = await getClientMixes(
      new Request('https://app.test/api/advisor-cases/client-mixes?clientEmail=Client%40Example.com'),
    )
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    await expect(response.json()).resolves.toEqual({
      client: { email: 'client@example.com', name: 'Dana' },
      mixes: [{ id: 'mix-1', label: 'First home' }],
    })
    expect(repo.findClientMixOptions).toHaveBeenCalledWith('client@example.com')

    expect(
      (
        await getClientMixes(new Request('https://app.test/api/advisor-cases/client-mixes'))
      ).status,
    ).toBe(400)
    expect(
      (
        await getClientMixes(
          new Request('https://app.test/api/advisor-cases/client-mixes?clientEmail=client%40example.com&role=admin'),
        )
      ).status,
    ).toBe(400)
    repo.findClientMixOptions.mockResolvedValue(null)
    const missing = await getClientMixes(
      new Request('https://app.test/api/advisor-cases/client-mixes?clientEmail=missing%40example.com'),
    )
    expect(missing.status).toBe(404)
    await expect(missing.json()).resolves.toEqual({ error: 'client_not_found' })
  })
})

describe('POST /api/advisor-cases', () => {
  it('shares a mix for a client with consent, rate limits and audits without email metadata', async () => {
    session.getServerSession.mockResolvedValue({ user: CLIENT })
    repo.createAdvisorCase.mockResolvedValue({
      ok: true,
      caseId: 'case-1',
      status: 'pending',
      stageId: 'new',
    })

    const response = await createCase(
      jsonRequest('https://app.test/api/advisor-cases', {
        mixId: 'mix-1',
        advisorEmail: ' Advisor@Example.com ',
        consent: true,
      }),
    )

    expect(response.status).toBe(201)
    expect(response.headers.get('cache-control')).toBe('no-store')
    await expect(response.json()).resolves.toEqual({
      case: { id: 'case-1', status: 'pending', stageId: 'new' },
    })
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'crm-cases',
      key: 'client-1',
      windowSeconds: 60,
      max: 60,
    })
    expect(repo.createAdvisorCase).toHaveBeenCalledWith(
      { id: 'client-1', role: 'client' },
      { mixId: 'mix-1', advisorEmail: 'advisor@example.com', consent: true },
    )
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: 'client-1',
        actorRole: 'client',
        action: 'crm.case.create',
        targetType: 'advisor_case',
        targetId: 'case-1',
        metadata: { status: 'pending', by: 'client' },
      }),
    )
    expect(JSON.stringify(audit.recordAuditEvent.mock.calls[0][0])).not.toContain('advisor@example.com')
  })

  it('lets an admin pass clientEmail and rejects malformed bodies', async () => {
    session.getServerSession.mockResolvedValue({ user: ADMIN })
    repo.createAdvisorCase.mockResolvedValue({
      ok: true,
      caseId: 'case-2',
      status: 'active',
      stageId: 'new',
    })

    const response = await createCase(
      jsonRequest('https://app.test/api/advisor-cases', {
        mixId: 'mix-1',
        advisorEmail: 'advisor@example.com',
        clientEmail: 'client@example.com',
      }),
    )
    expect(response.status).toBe(201)
    expect(repo.createAdvisorCase).toHaveBeenCalledWith(
      { id: 'admin-1', role: 'admin' },
      {
        mixId: 'mix-1',
        advisorEmail: 'advisor@example.com',
        clientEmail: 'client@example.com',
      },
    )

    for (const body of [
      {},
      { mixId: 'mix-1', advisorEmail: 'not-an-email', consent: true },
      { mixId: 'mix-1', advisorEmail: 'advisor@example.com', consent: true, userId: 'other' },
    ]) {
      expect(
        (await createCase(jsonRequest('https://app.test/api/advisor-cases', body))).status,
        JSON.stringify(body),
      ).toBe(400)
    }
    expect(
      (await createCase(rawRequest('https://app.test/api/advisor-cases', '{'))).status,
    ).toBe(400)
    expect(
      (await createCase(jsonRequest('https://app.test/api/advisor-cases', { mixId: 'mix-1', advisorEmail: 'advisor@example.com', consent: 'yes' })))
        .status,
    ).toBe(400)
    expect(repo.createAdvisorCase).toHaveBeenCalledTimes(1)
  })

  it('maps every repository error to a clear status', async () => {
    session.getServerSession.mockResolvedValue({ user: CLIENT })
    const cases: Array<[string, number, string]> = [
      ['forbidden', 403, 'forbidden'],
      ['consent_required', 400, 'consent_required'],
      ['client_not_found', 404, 'client_not_found'],
      ['advisor_not_found', 404, 'advisor_not_found'],
      ['mix_not_found', 404, 'not_found'],
      ['invalid_target', 400, 'invalid_target'],
      ['already_shared', 409, 'already_shared'],
    ]
    for (const [reason, status, error] of cases) {
      repo.createAdvisorCase.mockResolvedValue({ ok: false, reason })
      const response = await createCase(
        jsonRequest('https://app.test/api/advisor-cases', {
          mixId: 'mix-1',
          advisorEmail: 'advisor@example.com',
          consent: true,
        }),
      )
      expect(response.status, reason).toBe(status)
      await expect(response.json()).resolves.toEqual({ error })
    }
    expect(audit.recordAuditEvent).not.toHaveBeenCalled()
  })

  it('rate-limits before reading the body', async () => {
    session.getServerSession.mockResolvedValue({ user: CLIENT })
    rate.consumeRateLimit.mockResolvedValue(false)
    const response = await createCase(rawRequest('https://app.test/api/advisor-cases', '{'))
    expect(response.status).toBe(429)
    await expect(response.json()).resolves.toEqual({ error: 'rate_limited' })
    expect(repo.createAdvisorCase).not.toHaveBeenCalled()
  })
})

describe('GET and PATCH /api/advisor-cases/[id]', () => {
  it('returns a case detail for an advisor and validates list query params', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    repo.listAdvisorCases.mockResolvedValue({ cases: [], page: 1, pageSize: 10, total: 0, hasMore: false })
    repo.getAdvisorCaseDetail.mockResolvedValue({ id: 'case-1', mix: null })

    const list = await listCases(
      new Request('https://app.test/api/advisor-cases?q=Dana&page=2&pageSize=5&stage=new'),
    )
    expect(list.status).toBe(200)
    expect(repo.listAdvisorCases).toHaveBeenCalledWith(
      { id: 'advisor-1', role: 'advisor' },
      { q: 'Dana', page: 2, pageSize: 5, stageId: 'new' },
    )

    expect((await listCases(new Request('https://app.test/api/advisor-cases?page=0'))).status).toBe(400)
    expect((await listCases(new Request('https://app.test/api/advisor-cases?userId=other'))).status).toBe(400)

    const detail = await getCase(new Request('https://app.test/x'), idParams('case-1'))
    expect(detail.status).toBe(200)
    await expect(detail.json()).resolves.toEqual({ case: { id: 'case-1', mix: null } })

    repo.getAdvisorCaseDetail.mockResolvedValue(null)
    expect((await getCase(new Request('https://app.test/x'), idParams('foreign'))).status).toBe(404)
  })

  it('patches stage, next action and assignment and audits each changed field', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    repo.updateAdvisorCase.mockResolvedValue({
      ok: true,
      caseId: 'case-1',
      stageId: 'documents',
      nextAction: 'Send payslips',
      assignedAdvisorId: 'advisor-2',
      changed: true,
    })

    const response = await patchCase(
      jsonRequest(
        'https://app.test/api/advisor-cases/case-1',
        {
          stageId: 'documents',
          nextAction: '  Send payslips  ',
          assignedAdvisorEmail: 'advisor2@example.com',
        },
        'PATCH',
      ),
      idParams('case-1'),
    )
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      case: {
        id: 'case-1',
        stageId: 'documents',
        nextAction: 'Send payslips',
        assignedAdvisorId: 'advisor-2',
        changed: true,
      },
    })
    expect(repo.updateAdvisorCase).toHaveBeenCalledWith(
      { id: 'advisor-1', role: 'advisor' },
      'case-1',
      {
        stageId: 'documents',
        nextAction: 'Send payslips',
        assignedAdvisorEmail: 'advisor2@example.com',
      },
    )
    expect(audit.recordAuditEvent.mock.calls.map((call) => call[0].action)).toEqual([
      'crm.case.stage',
      'crm.case.next_action',
      'crm.case.assign',
    ])
    expect(audit.recordAuditEvent.mock.calls[0][0].targetId).toBe('case-1')
    expect(JSON.stringify(audit.recordAuditEvent.mock.calls)).not.toContain('advisor2@example.com')

    for (const body of [{}, { stageId: 'bad stage' }, { unknown: true }]) {
      expect(
        (await patchCase(jsonRequest('https://app.test/api/advisor-cases/case-1', body, 'PATCH'), idParams('case-1')))
          .status,
        JSON.stringify(body),
      ).toBe(400)
    }
    expect(
      (await patchCase(rawRequest('https://app.test/api/advisor-cases/case-1', '{', 'PATCH'), idParams('case-1')))
        .status,
    ).toBe(400)
  })

  it('patches only stage without recording other audit actions and maps errors', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    repo.updateAdvisorCase.mockResolvedValue({
      ok: true,
      caseId: 'case-1',
      stageId: 'documents',
      nextAction: '',
      assignedAdvisorId: 'advisor-1',
      changed: true,
    })
    const response = await patchCase(
      jsonRequest('https://app.test/api/advisor-cases/case-1', { stageId: 'documents' }, 'PATCH'),
      idParams('case-1'),
    )
    expect(response.status).toBe(200)
    expect(audit.recordAuditEvent.mock.calls.map((call) => call[0].action)).toEqual([
      'crm.case.stage',
    ])

    const errors: Array<[string, number]> = [
      ['not_found', 404],
      ['forbidden', 403],
      ['invalid_stage', 400],
      ['advisor_not_found', 404],
      ['invalid_target', 400],
    ]
    for (const [reason, status] of errors) {
      repo.updateAdvisorCase.mockResolvedValue({ ok: false, reason })
      const failed = await patchCase(
        jsonRequest('https://app.test/api/advisor-cases/case-1', { nextAction: 'x' }, 'PATCH'),
        idParams('case-1'),
      )
      expect(failed.status, reason).toBe(status)
    }
  })
})

describe('accept, collaborators, pipeline and notes routes', () => {
  it('accepts a pending case for the assigned advisor and maps errors', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    repo.acceptAdvisorCase.mockResolvedValue({ ok: true, caseId: 'case-1', status: 'active' })

    const response = await acceptCase(
      new Request('https://app.test/api/advisor-cases/case-1/accept', { method: 'POST' }),
      idParams('case-1'),
    )
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ case: { id: 'case-1', status: 'active' } })
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'crm.case.accept', targetId: 'case-1' }),
    )

    repo.acceptAdvisorCase.mockResolvedValue({ ok: false, reason: 'not_found' })
    expect(
      (
        await acceptCase(
          new Request('https://app.test/x', { method: 'POST' }),
          idParams('foreign'),
        )
      ).status,
    ).toBe(404)
    repo.acceptAdvisorCase.mockResolvedValue({ ok: false, reason: 'not_pending' })
    expect(
      (
        await acceptCase(
          new Request('https://app.test/x', { method: 'POST' }),
          idParams('case-1'),
        )
      ).status,
    ).toBe(409)
  })

  it('adds and removes collaborators with validation and audits share/unshare', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    repo.addCaseCollaborator.mockResolvedValue({
      ok: true,
      caseId: 'case-1',
      collaboratorId: 'advisor-2',
    })

    const added = await addCollaborator(
      jsonRequest('https://app.test/api/advisor-cases/case-1/collaborators', {
        advisorEmail: ' Collab@Example.com ',
      }),
      idParams('case-1'),
    )
    expect(added.status).toBe(201)
    await expect(added.json()).resolves.toEqual({ ok: true, collaboratorId: 'advisor-2' })
    expect(repo.addCaseCollaborator).toHaveBeenCalledWith(
      { id: 'advisor-1', role: 'advisor' },
      'case-1',
      'collab@example.com',
    )
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'crm.case.share', targetId: 'case-1' }),
    )

    expect(
      (
        await addCollaborator(
          jsonRequest('https://app.test/x', { advisorEmail: 'collab@example.com', extra: 1 }),
          idParams('case-1'),
        )
      ).status,
    ).toBe(400)
    const addErrors: Array<[string, number]> = [
      ['not_found', 404],
      ['forbidden', 403],
      ['advisor_not_found', 404],
      ['invalid_target', 400],
      ['already_collaborator', 409],
    ]
    for (const [reason, status] of addErrors) {
      repo.addCaseCollaborator.mockResolvedValue({ ok: false, reason })
      const failed = await addCollaborator(
        jsonRequest('https://app.test/x', { advisorEmail: 'collab@example.com' }),
        idParams('case-1'),
      )
      expect(failed.status, reason).toBe(status)
    }

    repo.removeCaseCollaborator.mockResolvedValue({ ok: true, caseId: 'case-1', removed: true })
    const removed = await removeCollaborator(
      new Request('https://app.test/x', { method: 'DELETE' }),
      collabParams('case-1', 'advisor-2'),
    )
    expect(removed.status).toBe(200)
    expect(repo.removeCaseCollaborator).toHaveBeenCalledWith(
      { id: 'advisor-1', role: 'advisor' },
      'case-1',
      'advisor-2',
    )
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'crm.case.unshare', targetId: 'case-1' }),
    )
    repo.removeCaseCollaborator.mockResolvedValue({ ok: false, reason: 'forbidden' })
    expect(
      (
        await removeCollaborator(
          new Request('https://app.test/x', { method: 'DELETE' }),
          collabParams('case-1', 'advisor-2'),
        )
      ).status,
    ).toBe(403)
  })

  it('reads and updates the advisor pipeline with validation and rate limits', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    repo.getAdvisorPipeline.mockResolvedValue([{ id: 'new', name: null }])
    const get = await getPipeline()
    expect(get.status).toBe(200)
    await expect(get.json()).resolves.toEqual({ stages: [{ id: 'new', name: null }] })
    expect(repo.getAdvisorPipeline).toHaveBeenCalledWith('advisor-1')

    repo.saveAdvisorPipeline.mockResolvedValue({
      ok: true,
      stages: [
        { id: 'new', name: 'Intake' },
        { id: 's_1', name: 'Docs' },
      ],
    })
    const put = await putPipeline(
      jsonRequest(
        'https://app.test/api/advisor-pipeline',
        { stages: [{ id: 'new', name: ' Intake ' }, { name: 'Docs' }] },
        'PUT',
      ),
    )
    expect(put.status).toBe(200)
    expect(repo.saveAdvisorPipeline).toHaveBeenCalledWith('advisor-1', [
      { id: 'new', name: 'Intake' },
      { name: 'Docs' },
    ])
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'crm-pipeline',
      key: 'advisor-1',
      windowSeconds: 60,
      max: 30,
    })
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'crm.pipeline.update',
        metadata: { stageCount: 2 },
      }),
    )

    repo.saveAdvisorPipeline.mockResolvedValue({ ok: false, reason: 'stage_in_use' })
    const inUse = await putPipeline(
      jsonRequest('https://app.test/api/advisor-pipeline', { stages: [{ id: 'docs', name: 'Docs' }] }, 'PUT'),
    )
    expect(inUse.status).toBe(409)
    await expect(inUse.json()).resolves.toEqual({ error: 'stage_in_use' })

    for (const body of [
      { stages: [] },
      { stages: [{ id: 'new', name: null }, { id: 'new', name: 'Dup' }] },
      { stages: [{ name: 'Same' }, { name: 'same' }] },
      { stages: [{ name: 'Ok' }], extra: true },
    ]) {
      expect(
        (await putPipeline(jsonRequest('https://app.test/api/advisor-pipeline', body, 'PUT'))).status,
        JSON.stringify(body),
      ).toBe(400)
    }
  })

  it('lists and adds case notes with author flags, validation, rate limits and audit', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    const notes = [
      { id: 'n1', mixId: 'mix-1', body: 'Client note', authorId: 'client-1', createdAt: new Date(), updatedAt: new Date() },
      { id: 'n2', mixId: 'mix-1', body: 'Mine', authorId: 'advisor-1', createdAt: new Date(), updatedAt: new Date() },
    ]
    repo.listCaseNotesForAdvisorCase.mockResolvedValue({ clientUserId: 'client-1', notes })

    const list = await getCaseNotes(new Request('https://app.test/x'), idParams('case-1'))
    expect(list.status).toBe(200)
    const body = (await list.json()) as { notes: Array<{ authorIsYou: boolean; authorIsClient: boolean }> }
    expect(body.notes.map((note) => [note.authorIsYou, note.authorIsClient])).toEqual([
      [false, true],
      [true, false],
    ])

    repo.listCaseNotesForAdvisorCase.mockResolvedValue(null)
    expect((await getCaseNotes(new Request('https://app.test/x'), idParams('foreign'))).status).toBe(404)

    repo.addCaseNoteForAdvisorCase.mockResolvedValue({
      ok: true,
      note: { id: 'n3', mixId: 'mix-1', body: 'Follow up', authorId: 'advisor-1', createdAt: new Date(), updatedAt: new Date() },
    })
    const created = await addCaseNote(
      jsonRequest('https://app.test/api/advisor-cases/case-1/notes', { body: '  Follow up  ' }),
      idParams('case-1'),
    )
    expect(created.status).toBe(201)
    await expect(created.json()).resolves.toMatchObject({
      note: { id: 'n3', body: 'Follow up', authorIsYou: true, authorIsClient: false },
    })
    expect(repo.addCaseNoteForAdvisorCase).toHaveBeenCalledWith(
      { id: 'advisor-1', role: 'advisor' },
      'case-1',
      'Follow up',
    )
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'crm-case-notes',
      key: 'advisor-1',
      windowSeconds: 60,
      max: 30,
    })
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'crm.case.note', targetId: 'case-1' }),
    )

    for (const body of [{}, { body: '   ' }, { body: 'Hi', userId: 'other' }]) {
      expect(
        (await addCaseNote(jsonRequest('https://app.test/x', body), idParams('case-1'))).status,
        JSON.stringify(body),
      ).toBe(400)
    }
    repo.addCaseNoteForAdvisorCase.mockResolvedValue({ ok: false, reason: 'not_found' })
    expect(
      (await addCaseNote(jsonRequest('https://app.test/x', { body: 'Hi' }), idParams('case-1'))).status,
    ).toBe(404)
  })

  it('revokes a share for the client with audit and error mapping', async () => {
    session.getServerSession.mockResolvedValue({ user: CLIENT })
    repo.revokeAdvisorCase.mockResolvedValue({
      ok: true,
      caseId: 'case-1',
      status: 'revoked',
      alreadyRevoked: false,
    })

    const response = await deleteShare(
      new Request('https://app.test/api/case-shares/case-1', { method: 'DELETE' }),
      idParams('case-1'),
    )
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ ok: true, alreadyRevoked: false })
    expect(repo.revokeAdvisorCase).toHaveBeenCalledWith(
      { id: 'client-1', role: 'client' },
      'case-1',
    )
    expect(audit.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'crm.case.revoke', targetId: 'case-1' }),
    )

    repo.revokeAdvisorCase.mockResolvedValue({ ok: false, reason: 'forbidden' })
    expect(
      (
        await deleteShare(
          new Request('https://app.test/x', { method: 'DELETE' }),
          idParams('case-1'),
        )
      ).status,
    ).toBe(403)
    repo.revokeAdvisorCase.mockResolvedValue({ ok: false, reason: 'not_found' })
    expect(
      (
        await deleteShare(
          new Request('https://app.test/x', { method: 'DELETE' }),
          idParams('case-1'),
        )
      ).status,
    ).toBe(404)
  })
})
