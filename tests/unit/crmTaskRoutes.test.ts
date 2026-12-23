import { beforeEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => ({ getServerSession: vi.fn() }))
const rate = vi.hoisted(() => ({ consumeRateLimit: vi.fn() }))
const repo = vi.hoisted(() => ({
  listCaseTasks: vi.fn(),
  createTask: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
  listMyTasks: vi.fn(),
  getPersonalTaskSummary: vi.fn(),
  getTeamWorkload: vi.fn(),
  listTaskTemplates: vi.fn(),
  createTaskTemplate: vi.fn(),
  updateTaskTemplate: vi.fn(),
  deleteTaskTemplate: vi.fn(),
  applyTaskTemplate: vi.fn(),
}))
const audit = vi.hoisted(() => ({ recordAuditEvent: vi.fn() }))

vi.mock('@/server/auth/session', () => session)
vi.mock('@/server/ratelimit', () => rate)
vi.mock('@/server/crm/tasksRepo', () => repo)
vi.mock('@/server/audit/log', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  ...audit,
}))

import { GET as getCaseTasks, POST as createTask } from '@/app/api/advisor-cases/[id]/tasks/route'
import { GET as listMyTasks } from '@/app/api/advisor-tasks/route'
import { PATCH as patchTask, DELETE as deleteTask } from '@/app/api/advisor-tasks/[id]/route'
import { GET as getWorkload } from '@/app/api/advisor-workload/route'
import {
  GET as listTemplates,
  POST as createTemplate,
} from '@/app/api/advisor-task-templates/route'
import {
  PUT as putTemplate,
  DELETE as deleteTemplate,
} from '@/app/api/advisor-task-templates/[id]/route'
import { POST as applyTemplate } from '@/app/api/advisor-cases/[id]/apply-template/route'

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

const TASK = {
  id: 'task-1',
  caseId: 'case-1',
  title: 'Call the client',
  notes: 'Private note',
  stageId: null,
  owner: { id: ADVISOR.id, name: ADVISOR.name, email: ADVISOR.email },
  dueAt: new Date('2026-03-11T10:00:00.000Z'),
  timeZone: 'Asia/Jerusalem',
  locale: 'he',
  priority: 'high',
  status: 'open',
  remindAt: null,
  reminderState: 'none',
  createdAt: new Date('2026-03-10T12:00:00.000Z'),
  updatedAt: new Date('2026-03-10T12:00:00.000Z'),
  completedAt: null,
  canManage: true,
}

beforeEach(() => {
  vi.clearAllMocks()
  rate.consumeRateLimit.mockResolvedValue(true)
  audit.recordAuditEvent.mockResolvedValue(undefined)
  repo.listCaseTasks.mockResolvedValue({ tasks: [TASK], access: 'assignedAdvisor', canManage: true })
  repo.createTask.mockResolvedValue({ ok: true, task: TASK })
  repo.updateTask.mockResolvedValue({ ok: true, task: TASK, caseId: 'case-1', changed: true })
  repo.deleteTask.mockResolvedValue({ ok: true, taskId: 'task-1', caseId: 'case-1' })
  repo.listMyTasks.mockResolvedValue({ tasks: [], page: 1, pageSize: 10, total: 0, hasMore: false })
  repo.getPersonalTaskSummary.mockResolvedValue({
    advisorId: ADVISOR.id,
    open: 1,
    overdue: 0,
    dueSoon: 0,
    completedLast30Days: 0,
  })
  repo.getTeamWorkload.mockResolvedValue([])
  repo.listTaskTemplates.mockResolvedValue([])
  repo.createTaskTemplate.mockResolvedValue({
    ok: true,
    template: { id: 'tpl-1', name: 'Docs', items: [{ title: 'A', dueOffsetDays: 0 }], updatedAt: new Date() },
  })
  repo.updateTaskTemplate.mockResolvedValue({
    ok: true,
    template: { id: 'tpl-1', name: 'Docs', items: [{ title: 'A', dueOffsetDays: 0 }], updatedAt: new Date() },
  })
  repo.deleteTaskTemplate.mockResolvedValue({ ok: true, templateId: 'tpl-1' })
  repo.applyTaskTemplate.mockResolvedValue({
    ok: true,
    tasks: [TASK],
    caseId: 'case-1',
    templateId: 'tpl-1',
  })
})

describe('task route authentication and role checks', () => {
  it('rejects signed-out requests on every task endpoint', async () => {
    session.getServerSession.mockResolvedValue(null)
    const getReq = () => new Request('https://app.test/api/advisor-tasks')
    const deleteReq = () =>
      new Request('https://app.test/api/advisor-tasks/task-1', { method: 'DELETE' })

    expect((await getCaseTasks(getReq(), idParams('case-1'))).status).toBe(401)
    expect((await createTask(jsonRequest('https://app.test/x', { title: 'A' }), idParams('case-1'))).status).toBe(401)
    expect((await listMyTasks(getReq())).status).toBe(401)
    expect((await patchTask(jsonRequest('https://app.test/x', { title: 'B' }, 'PATCH'), idParams('task-1'))).status).toBe(401)
    expect((await deleteTask(deleteReq(), idParams('task-1'))).status).toBe(401)
    expect((await getWorkload()).status).toBe(401)
    expect((await listTemplates()).status).toBe(401)
    expect((await createTemplate(jsonRequest('https://app.test/x', { name: 'D', items: [] }))).status).toBe(401)
    expect((await putTemplate(jsonRequest('https://app.test/x', { name: 'D', items: [] }, 'PUT'), idParams('tpl-1'))).status).toBe(401)
    expect((await deleteTemplate(deleteReq(), idParams('tpl-1'))).status).toBe(401)
    expect((await applyTemplate(jsonRequest('https://app.test/x', { templateId: 'tpl-1' }), idParams('case-1'))).status).toBe(401)
    expect(repo.createTask).not.toHaveBeenCalled()
    expect(repo.applyTaskTemplate).not.toHaveBeenCalled()
  })

  it('lets a client read their own case tasks but blocks every write', async () => {
    session.getServerSession.mockResolvedValue({ user: CLIENT })
    repo.listCaseTasks.mockResolvedValue({ tasks: [TASK], access: 'client', canManage: false })

    const read = await getCaseTasks(new Request('https://app.test/x'), idParams('case-1'))
    expect(read.status).toBe(200)
    const body = (await read.json()) as { canManage: boolean; access: string }
    expect(body.canManage).toBe(false)
    expect(body.access).toBe('client')

    expect((await createTask(jsonRequest('https://app.test/x', { title: 'A' }), idParams('case-1'))).status).toBe(403)
    expect((await listMyTasks(new Request('https://app.test/api/advisor-tasks'))).status).toBe(403)
    expect((await getWorkload()).status).toBe(403)
    expect((await listTemplates()).status).toBe(403)
    expect((await patchTask(jsonRequest('https://app.test/x', { title: 'B' }, 'PATCH'), idParams('task-1'))).status).toBe(403)
    expect((await applyTemplate(jsonRequest('https://app.test/x', { templateId: 'tpl-1' }), idParams('case-1'))).status).toBe(403)
  })
})

describe('task routes validation, rate limits and audit', () => {
  it('creates a task, returns it and audits ids and flags without the title or notes', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    const response = await createTask(
      jsonRequest('https://app.test/api/advisor-cases/case-1/tasks', {
        title: 'Call the client',
        notes: 'Private note',
        dueAt: '2026-03-11T10:00:00.000Z',
        priority: 'high',
      }),
      idParams('case-1'),
    )
    expect(response.status).toBe(201)
    expect(repo.createTask).toHaveBeenCalledWith(
      { id: ADVISOR.id, role: 'advisor' },
      'case-1',
      expect.objectContaining({ title: 'Call the client', priority: 'high' }),
    )
    expect(rate.consumeRateLimit).toHaveBeenCalledWith({
      bucket: 'crm-tasks',
      key: ADVISOR.id,
      windowSeconds: 60,
      max: 60,
    })
    expect(audit.recordAuditEvent).toHaveBeenCalledTimes(1)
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
    })
    expect(JSON.stringify(record.metadata)).not.toContain('Call the client')
    expect(JSON.stringify(record.metadata)).not.toContain('Private note')
  })

  it('rejects invalid bodies and maps repo failures to the right status', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    const bad = await createTask(
      jsonRequest('https://app.test/x', { title: '' }),
      idParams('case-1'),
    )
    expect(bad.status).toBe(400)
    expect(repo.createTask).not.toHaveBeenCalled()

    repo.createTask.mockResolvedValueOnce({ ok: false, reason: 'reminder_requires_due' })
    expect((await createTask(jsonRequest('https://app.test/x', { title: 'A' }), idParams('case-1'))).status).toBe(400)
    repo.createTask.mockResolvedValueOnce({ ok: false, reason: 'forbidden' })
    expect((await createTask(jsonRequest('https://app.test/x', { title: 'A' }), idParams('case-1'))).status).toBe(403)
    repo.createTask.mockResolvedValueOnce({ ok: false, reason: 'invalid_owner' })
    expect((await createTask(jsonRequest('https://app.test/x', { title: 'A' }), idParams('case-1'))).status).toBe(400)
    repo.createTask.mockResolvedValueOnce({ ok: false, reason: 'not_found' })
    expect((await createTask(jsonRequest('https://app.test/x', { title: 'A' }), idParams('case-1'))).status).toBe(404)

    repo.updateTask.mockResolvedValueOnce({ ok: false, reason: 'invalid_stage' })
    expect((await patchTask(jsonRequest('https://app.test/x', { stageId: 'nope' }, 'PATCH'), idParams('task-1'))).status).toBe(400)
    repo.updateTask.mockResolvedValueOnce({ ok: false, reason: 'not_found' })
    expect((await patchTask(jsonRequest('https://app.test/x', { title: 'B' }, 'PATCH'), idParams('task-1'))).status).toBe(404)
    expect((await patchTask(jsonRequest('https://app.test/x', {}, 'PATCH'), idParams('task-1'))).status).toBe(400)
    expect(repo.updateTask).toHaveBeenCalledTimes(2)

    repo.deleteTask.mockResolvedValueOnce({ ok: false, reason: 'forbidden' })
    expect((await deleteTask(new Request('https://app.test/x', { method: 'DELETE' }), idParams('task-1'))).status).toBe(403)
  })

  it('uses a dedicated audit action for completion and validates list query params', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    const response = await patchTask(
      jsonRequest('https://app.test/x', { status: 'done' }, 'PATCH'),
      idParams('task-1'),
    )
    expect(response.status).toBe(200)
    const record = audit.recordAuditEvent.mock.calls[0][0] as { action: string }
    expect(record.action).toBe('crm.task.complete')

    expect((await listMyTasks(new Request('https://app.test/api/advisor-tasks?filter=overdue&page=2'))).status).toBe(200)
    expect(repo.listMyTasks).toHaveBeenCalledWith(
      { id: ADVISOR.id, role: 'advisor' },
      { filter: 'overdue', page: 2, pageSize: 10 },
    )
    expect((await listMyTasks(new Request('https://app.test/api/advisor-tasks?pageSize=999'))).status).toBe(400)
  })

  it('returns rate_limited when any write bucket is exhausted', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    rate.consumeRateLimit.mockResolvedValue(false)
    expect((await createTask(jsonRequest('https://app.test/x', { title: 'A' }), idParams('case-1'))).status).toBe(429)
    expect((await patchTask(jsonRequest('https://app.test/x', { title: 'B' }, 'PATCH'), idParams('task-1'))).status).toBe(429)
    expect((await deleteTask(new Request('https://app.test/x', { method: 'DELETE' }), idParams('task-1'))).status).toBe(429)
    expect((await createTemplate(jsonRequest('https://app.test/x', { name: 'D', items: [{ title: 'A', dueOffsetDays: 0 }] }))).status).toBe(429)
    expect((await putTemplate(jsonRequest('https://app.test/x', { name: 'D', items: [{ title: 'A', dueOffsetDays: 0 }] }, 'PUT'), idParams('tpl-1'))).status).toBe(429)
    expect((await deleteTemplate(new Request('https://app.test/x', { method: 'DELETE' }), idParams('tpl-1'))).status).toBe(429)
    expect((await applyTemplate(jsonRequest('https://app.test/x', { templateId: 'tpl-1' }), idParams('case-1'))).status).toBe(429)
    expect(repo.createTask).not.toHaveBeenCalled()
    expect(repo.applyTaskTemplate).not.toHaveBeenCalled()
  })
})

describe('workload and template routes', () => {
  it('returns personal counts, team rows and the scope for the caller role', async () => {
    session.getServerSession.mockResolvedValue({ user: ADMIN })
    repo.getTeamWorkload.mockResolvedValue([
      { advisorId: 'advisor-1', name: 'Avi', email: 'avi@example.test', open: 2, overdue: 1, dueSoon: 0, completedLast30Days: 3 },
    ])
    const response = await getWorkload()
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      personal: { open: 1, overdue: 0, dueSoon: 0, completedLast30Days: 0 },
      team: [
        { advisorId: 'advisor-1', name: 'Avi', email: 'avi@example.test', open: 2, overdue: 1, dueSoon: 0, completedLast30Days: 3 },
      ],
      scope: 'admin',
    })
    expect(Object.keys((await (await getWorkload()).json()).personal)).not.toContain('title')
  })

  it('audits template writes and maps template errors', async () => {
    session.getServerSession.mockResolvedValue({ user: ADVISOR })
    const list = await listTemplates()
    expect(list.status).toBe(200)

    const created = await createTemplate(
      jsonRequest('https://app.test/api/advisor-task-templates', {
        name: 'Docs',
        items: [{ title: 'A', dueOffsetDays: 0 }],
      }),
    )
    expect(created.status).toBe(201)
    const record = audit.recordAuditEvent.mock.calls[0][0] as {
      action: string
      metadata: Record<string, unknown>
    }
    expect(record.action).toBe('crm.task_template.update')
    expect(record.metadata).toEqual({ itemCount: 1, created: true })

    const applied = await applyTemplate(
      jsonRequest('https://app.test/api/advisor-cases/case-1/apply-template', { templateId: 'tpl-1' }),
      idParams('case-1'),
    )
    expect(applied.status).toBe(201)
    expect(await applied.json()).toMatchObject({ taskCount: 1 })
    const applyRecord = audit.recordAuditEvent.mock.calls[1][0] as {
      action: string
      metadata: Record<string, unknown>
    }
    expect(applyRecord.action).toBe('crm.task_template.apply')
    expect(applyRecord.metadata).toEqual({ templateId: 'tpl-1', taskCount: 1 })

    repo.createTaskTemplate.mockResolvedValueOnce({ ok: false, reason: 'template_limit' })
    expect(
      (await createTemplate(jsonRequest('https://app.test/x', { name: 'D', items: [{ title: 'A', dueOffsetDays: 0 }] }))).status,
    ).toBe(409)
    repo.updateTaskTemplate.mockResolvedValueOnce({ ok: false, reason: 'template_not_found' })
    expect(
      (await putTemplate(jsonRequest('https://app.test/x', { name: 'D', items: [{ title: 'A', dueOffsetDays: 0 }] }, 'PUT'), idParams('tpl-1'))).status,
    ).toBe(404)
    repo.deleteTaskTemplate.mockResolvedValueOnce({ ok: false, reason: 'template_not_found' })
    expect(
      (await deleteTemplate(new Request('https://app.test/x', { method: 'DELETE' }), idParams('tpl-1'))).status,
    ).toBe(404)
    repo.applyTaskTemplate.mockResolvedValueOnce({ ok: false, reason: 'template_not_found' })
    expect(
      (await applyTemplate(jsonRequest('https://app.test/x', { templateId: 'tpl-1' }), idParams('case-1'))).status,
    ).toBe(404)
    repo.applyTaskTemplate.mockResolvedValueOnce({ ok: false, reason: 'forbidden' })
    expect(
      (await applyTemplate(jsonRequest('https://app.test/x', { templateId: 'tpl-1' }), idParams('case-1'))).status,
    ).toBe(403)
  })
})
