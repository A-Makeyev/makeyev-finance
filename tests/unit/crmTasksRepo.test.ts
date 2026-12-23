import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import { createSavedMix, deleteSavedMix } from '@/server/mixes/repo'
import { purgeUserData } from '@/server/auth/deleteAccount'
import type { SavedMixInput } from '@/server/mixes/schema'
import { createAdvisorCase } from '@/server/crm/repo'
import {
  applyTaskTemplate,
  createTask,
  createTaskTemplate,
  deleteTask,
  deleteTaskTemplate,
  getPersonalTaskSummary,
  getTeamWorkload,
  listCaseTasks,
  listMyTasks,
  listTaskTemplates,
  updateTask,
  updateTaskTemplate,
} from '@/server/crm/tasksRepo'
import type { CaseAccessInput } from '@/server/crm/schema'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = new MongoClient(mongo.getUri())
  await client.connect()
  database.db = client.db('crm-tasks-repo-test')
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

const NOW = new Date('2026-03-10T12:00:00.000Z')
const MIX: SavedMixInput = {
  label: 'First home',
  termYears: 20,
  tracks: [
    {
      type: 'fixed',
      amountText: '1,000,000',
      yearsText: '20',
      rateText: '4',
      method: 'spitzer',
    },
  ],
  scenario: {
    startingAmountText: '1,000,000',
    propertyValueText: '1,500,000',
    capitalText: '500,000',
    incomeText: '20,000',
    purpose: 'first',
    realtorPercentText: '2',
    lawyerPercentText: '0.5',
    appraiserFeeText: '0',
    renovationAmountText: '0',
    otherExpenses: [],
    ptiThresholdPercent: 33,
  },
}

async function seedUser(
  db: Db,
  email: string,
  role: 'client' | 'advisor' | 'admin',
  name = '',
): Promise<string> {
  const result = await db.collection('user').insertOne({
    email: email.toLowerCase(),
    name,
    role,
    emailVerified: true,
    createdAt: NOW,
    updatedAt: NOW,
  })
  return String(result.insertedId)
}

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
    stageId: 'new',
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

describe('task access matrix', () => {
  it('lets the assigned advisor and admin manage, collaborators and clients read, others nothing', async () => {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.test', 'client', 'Dana')
    const advisorId = await seedUser(db, 'advisor@example.test', 'advisor', 'Avi')
    const collaboratorId = await seedUser(db, 'collab@example.test', 'advisor', 'Cor')
    const outsiderId = await seedUser(db, 'other@example.test', 'advisor', 'Out')
    const adminId = await seedUser(db, 'admin@example.test', 'admin', 'Admin')
    const caseId = await insertCase(db, {
      clientUserId: clientId,
      assignedAdvisorId: advisorId,
      collaborators: [collaboratorId],
    })
    const advisor: CaseAccessInput = { id: advisorId, role: 'advisor' }
    const admin: CaseAccessInput = { id: adminId, role: 'admin' }
    const collaborator: CaseAccessInput = { id: collaboratorId, role: 'advisor' }
    const outsider: CaseAccessInput = { id: outsiderId, role: 'advisor' }
    const clientActor: CaseAccessInput = { id: clientId, role: 'client' }

    const created = await createTask(advisor, caseId, { title: 'Call the client' }, NOW)
    expect(created.ok).toBe(true)
    if (!created.ok) throw new Error('create failed')
    expect(created.task.owner?.email).toBe('advisor@example.test')
    expect(created.task.canManage).toBe(true)

    const adminTask = await createTask(admin, caseId, { title: 'Admin task' }, NOW)
    expect(adminTask.ok).toBe(true)

    expect(await createTask(collaborator, caseId, { title: 'No' }, NOW)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(await createTask(clientActor, caseId, { title: 'No' }, NOW)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(await createTask(outsider, caseId, { title: 'No' }, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })

    const asCollaborator = await listCaseTasks(collaborator, caseId)
    expect(asCollaborator?.canManage).toBe(false)
    expect(asCollaborator?.tasks).toHaveLength(2)
    const asClient = await listCaseTasks(clientActor, caseId)
    expect(asClient?.canManage).toBe(false)
    expect(asClient?.tasks.map((task) => task.title).sort()).toEqual(['Admin task', 'Call the client'])
    expect(await listCaseTasks(outsider, caseId)).toBeNull()

    expect(
      await updateTask(collaborator, created.task.id, { title: 'Changed' }, NOW),
    ).toEqual({ ok: false, reason: 'forbidden' })
    expect(await updateTask(clientActor, created.task.id, { title: 'Changed' }, NOW)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(await updateTask(outsider, created.task.id, { title: 'Changed' }, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })
  })

  it('applies revocation and reassignment on the next request', async () => {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.test', 'client')
    const advisorId = await seedUser(db, 'advisor@example.test', 'advisor')
    const nextAdvisorId = await seedUser(db, 'next@example.test', 'advisor')
    const caseId = await insertCase(db, { clientUserId: clientId, assignedAdvisorId: advisorId })
    const advisor: CaseAccessInput = { id: advisorId, role: 'advisor' }
    const created = await createTask(advisor, caseId, { title: 'Task' }, NOW)
    if (!created.ok) throw new Error('create failed')

    await db
      .collection('advisor_cases')
      .updateOne({ _id: new ObjectId(caseId) }, { $set: { assignedAdvisorId: nextAdvisorId } })
    expect(await listCaseTasks(advisor, caseId)).toBeNull()
    expect(await updateTask(advisor, created.task.id, { title: 'Changed' }, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })
    const next = { id: nextAdvisorId, role: 'advisor' as const }
    expect((await listCaseTasks(next, caseId))?.tasks).toHaveLength(1)
    expect((await listCaseTasks(next, caseId))?.canManage).toBe(true)

    await db
      .collection('advisor_cases')
      .updateOne({ _id: new ObjectId(caseId) }, { $set: { status: 'revoked' } })
    expect(await listCaseTasks(next, caseId)).toBeNull()
    expect(await updateTask(next, created.task.id, { title: 'Changed' }, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })
    const admin: CaseAccessInput = { id: 'admin-x', role: 'admin' }
    expect((await listCaseTasks(admin, caseId))?.canManage).toBe(false)
  })
})

describe('task lifecycle', () => {
  async function setup() {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.test', 'client')
    const advisorId = await seedUser(db, 'advisor@example.test', 'advisor')
    const otherAdvisorId = await seedUser(db, 'other@example.test', 'advisor')
    const caseId = await insertCase(db, { clientUserId: clientId, assignedAdvisorId: advisorId })
    return { db, clientId, advisorId, otherAdvisorId, caseId, advisor: { id: advisorId, role: 'advisor' as const } }
  }

  it('validates stage, owner and reminder rules, and completes with reminder transitions', async () => {
    const { advisorId, caseId, advisor } = await setup()
    const dueAt = new Date('2026-03-11T10:00:00.000Z')
    const remindAt = new Date('2026-03-11T08:00:00.000Z')

    expect(await createTask(advisor, caseId, { title: 'Bad stage', stageId: 'nope' }, NOW)).toEqual({
      ok: false,
      reason: 'invalid_stage',
    })
    expect(
      await createTask(advisor, caseId, { title: 'Bad owner', ownerEmail: 'client@example.test' }, NOW),
    ).toEqual({ ok: false, reason: 'owner_not_found' })
    expect(
      await createTask(advisor, caseId, { title: 'Bad owner 2', ownerEmail: 'other@example.test' }, NOW),
    ).toEqual({ ok: false, reason: 'invalid_owner' })

    const noReminder = await createTask(advisor, caseId, { title: 'No due' }, NOW)
    if (!noReminder.ok) throw new Error('create failed')
    expect(noReminder.task.reminderState).toBe('none')
    expect(
      await updateTask(advisor, noReminder.task.id, { remindAt }, NOW),
    ).toEqual({ ok: false, reason: 'reminder_requires_due' })

    const withReminder = await createTask(
      advisor,
      caseId,
      { title: 'With reminder', dueAt, remindAt, priority: 'high', stageId: 'documents' },
      NOW,
    )
    if (!withReminder.ok) throw new Error('create failed')
    expect(withReminder.task.reminderState).toBe('pending')
    expect(withReminder.task.owner?.id).toBe(advisorId)

    const done = await updateTask(
      advisor,
      withReminder.task.id,
      { status: 'done' },
      new Date('2026-03-10T13:00:00.000Z'),
    )
    if (!done.ok) throw new Error('update failed')
    expect(done.task.status).toBe('done')
    expect(done.task.completedAt?.toISOString()).toBe('2026-03-10T13:00:00.000Z')
    expect(done.task.reminderState).toBe('cancelled')

    const reopened = await updateTask(advisor, withReminder.task.id, { status: 'open' }, NOW)
    if (!reopened.ok) throw new Error('update failed')
    expect(reopened.task.completedAt).toBeNull()
    expect(reopened.task.reminderState).toBe('pending')

    // A sent reminder keeps its state on an unrelated edit.
    await database
      .db!.collection('advisor_tasks')
      .updateOne(
        { _id: new ObjectId(withReminder.task.id) },
        { $set: { reminderState: 'sent', reminderSentAt: NOW, reminderAttempts: 1 } },
      )
    const edited = await updateTask(advisor, withReminder.task.id, { title: 'Renamed' }, NOW)
    if (!edited.ok) throw new Error('update failed')
    expect(edited.task.reminderState).toBe('sent')

    // Changing the reminder time re-arms it with a fresh attempt count.
    const moved = await updateTask(
      advisor,
      withReminder.task.id,
      { remindAt: new Date('2026-03-11T09:00:00.000Z') },
      NOW,
    )
    if (!moved.ok) throw new Error('update failed')
    expect(moved.task.reminderState).toBe('pending')
    expect(moved.task.remindAt?.toISOString()).toBe('2026-03-11T09:00:00.000Z')

    const removed = await deleteTask(advisor, withReminder.task.id)
    expect(removed).toEqual({ ok: true, taskId: withReminder.task.id, caseId })
  })
})

describe('personal task list and workload reports', () => {
  it('filters, paginates and reconciles personal counts to task records', async () => {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.test', 'client')
    const advisorId = await seedUser(db, 'advisor@example.test', 'advisor', 'Avi')
    const caseId = await insertCase(db, { clientUserId: clientId, assignedAdvisorId: advisorId })
    const case2 = await insertCase(db, {
      clientUserId: clientId,
      assignedAdvisorId: advisorId,
      mixId: 'mix-2',
    })
    await db.collection('saved_mixes').insertMany([
      { _id: new ObjectId('64b000000000000000000001'), label: 'First home' },
      { _id: new ObjectId('64b000000000000000000002'), label: 'Second mix' },
    ])
    await db.collection('advisor_cases').updateOne(
      { _id: new ObjectId(caseId) },
      { $set: { mixId: '64b000000000000000000001' } },
    )
    await db.collection('advisor_cases').updateOne(
      { _id: new ObjectId(case2) },
      { $set: { mixId: '64b000000000000000000002' } },
    )
    const advisor: CaseAccessInput = { id: advisorId, role: 'advisor' }

    const overdue = await createTask(
      advisor,
      caseId,
      { title: 'Overdue', dueAt: new Date(NOW.getTime() - 60_000) },
      NOW,
    )
    const soon = await createTask(
      advisor,
      case2,
      { title: 'Soon', dueAt: new Date(NOW.getTime() + 2 * 24 * 60 * 60 * 1000) },
      NOW,
    )
    const later = await createTask(
      advisor,
      case2,
      { title: 'Later', dueAt: new Date(NOW.getTime() + 20 * 24 * 60 * 60 * 1000) },
      NOW,
    )
    const noDue = await createTask(advisor, caseId, { title: 'No due' }, NOW)
    const done = await createTask(advisor, caseId, { title: 'Done' }, NOW)
    if (!overdue.ok || !soon.ok || !later.ok || !noDue.ok || !done.ok) throw new Error('seed failed')
    await updateTask(advisor, done.task.id, { status: 'done' }, NOW)

    const all = await listMyTasks(advisor, { filter: 'all', page: 1, pageSize: 10 }, NOW)
    expect(all?.total).toBe(5)
    expect(all?.tasks[0].case.clientEmail).toBe('client@example.test')
    expect(all?.tasks.some((task) => task.case.mixLabel === 'First home')).toBe(true)

    const overduePage = await listMyTasks(advisor, { filter: 'overdue', page: 1, pageSize: 10 }, NOW)
    expect(overduePage?.tasks.map((task) => task.title)).toEqual(['Overdue'])
    const soonPage = await listMyTasks(advisor, { filter: 'dueSoon', page: 1, pageSize: 10 }, NOW)
    expect(soonPage?.tasks.map((task) => task.title)).toEqual(['Soon'])
    const openPage = await listMyTasks(advisor, { filter: 'open', page: 1, pageSize: 10 }, NOW)
    expect(openPage?.total).toBe(4)
    const donePage = await listMyTasks(advisor, { filter: 'done', page: 1, pageSize: 1 }, NOW)
    expect(donePage?.total).toBe(1)
    expect(donePage?.hasMore).toBe(false)

    const firstPage = await listMyTasks(advisor, { filter: 'all', page: 1, pageSize: 2 }, NOW)
    const secondPage = await listMyTasks(advisor, { filter: 'all', page: 2, pageSize: 2 }, NOW)
    expect(firstPage?.tasks).toHaveLength(2)
    expect(firstPage?.hasMore).toBe(true)
    expect(secondPage?.hasMore).toBe(true)
    expect(new Set([...firstPage!.tasks, ...secondPage!.tasks].map((task) => task.id)).size).toBe(4)

    expect(await getPersonalTaskSummary(advisor, NOW)).toEqual({
      advisorId: advisorId,
      open: 4,
      overdue: 1,
      dueSoon: 1,
      completedLast30Days: 1,
    })
  })

  it('scopes the workload report to admins and shared-case advisors with counts only', async () => {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.test', 'client')
    const advisorId = await seedUser(db, 'advisor@example.test', 'advisor', 'Avi')
    const sharedId = await seedUser(db, 'shared@example.test', 'advisor', 'Shira')
    const outsiderId = await seedUser(db, 'outsider@example.test', 'advisor', 'Omer')
    const adminId = await seedUser(db, 'admin@example.test', 'admin', 'Admin')
    const sharedCase = await insertCase(db, {
      clientUserId: clientId,
      assignedAdvisorId: advisorId,
      collaborators: [sharedId],
    })
    const outsiderCase = await insertCase(db, {
      clientUserId: clientId,
      assignedAdvisorId: outsiderId,
      mixId: 'mix-out',
    })
    const advisor: CaseAccessInput = { id: advisorId, role: 'advisor' }

    const t1 = await createTask(advisor, sharedCase, { title: 'Private title' }, NOW)
    if (!t1.ok) throw new Error('seed failed')
    const sharedCreate = await createTask(
      advisor,
      sharedCase,
      { title: 'Second', ownerEmail: 'shared@example.test' },
      NOW,
    )
    if (!sharedCreate.ok) throw new Error('seed failed')
    const outsiderCreate = await createTask(
      { id: outsiderId, role: 'advisor' },
      outsiderCase,
      { title: 'Hidden' },
      NOW,
    )
    if (!outsiderCreate.ok) throw new Error('seed failed')

    const advisorRows = await getTeamWorkload(advisor, NOW)
    expect(advisorRows.map((row) => row.advisorId).sort()).toEqual([advisorId, sharedId].sort())
    expect(advisorRows.find((row) => row.advisorId === advisorId)).toMatchObject({
      name: 'Avi',
      email: 'advisor@example.test',
      open: 1,
      overdue: 0,
      dueSoon: 0,
      completedLast30Days: 0,
    })
    expect(advisorRows.every((row) => !('title' in row))).toBe(true)

    const adminRows = await getTeamWorkload({ id: adminId, role: 'admin' }, NOW)
    expect(adminRows.map((row) => row.advisorId).sort()).toEqual(
      [advisorId, sharedId, outsiderId, adminId].sort(),
    )
    expect(adminRows.find((row) => row.advisorId === outsiderId)?.open).toBe(1)
    expect(adminRows.find((row) => row.advisorId === adminId)?.open).toBe(0)
  })
})

describe('workflow templates', () => {
  it('validates ownership and stages, applies independent tasks at 09:00 local', async () => {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.test', 'client')
    const advisorId = await seedUser(db, 'advisor@example.test', 'advisor')
    const otherAdvisorId = await seedUser(db, 'other@example.test', 'advisor')
    const caseId = await insertCase(db, { clientUserId: clientId, assignedAdvisorId: advisorId })
    const advisor: CaseAccessInput = { id: advisorId, role: 'advisor' }
    const other: CaseAccessInput = { id: otherAdvisorId, role: 'advisor' }

    expect(
      await createTaskTemplate(advisor, {
        name: 'Bad stage',
        items: [{ title: 'A', dueOffsetDays: 0, stageId: 'nope' }],
      }),
    ).toEqual({ ok: false, reason: 'invalid_stage' })

    const created = await createTaskTemplate(advisor, {
      name: 'Document collection',
      items: [
        { title: 'Call client', dueOffsetDays: 0, priority: 'high' },
        { title: 'Collect payslips', dueOffsetDays: 1, stageId: 'documents', notes: 'Two months' },
      ],
    })
    if (!created.ok) throw new Error('template create failed')
    expect(created.template.items).toHaveLength(2)
    expect(await listTaskTemplates(advisor)).toHaveLength(1)
    expect(await listTaskTemplates(other)).toHaveLength(0)

    expect(
      await updateTaskTemplate(other, created.template.id, {
        name: 'Stolen',
        items: [{ title: 'X', dueOffsetDays: 1 }],
      }),
    ).toEqual({ ok: false, reason: 'template_not_found' })

    expect(
      await applyTaskTemplate(other, caseId, { templateId: created.template.id }, NOW),
    ).toEqual({ ok: false, reason: 'not_found' })
    expect(
      await applyTaskTemplate(
        { id: 'admin-x', role: 'admin' },
        caseId,
        { templateId: created.template.id },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'template_not_found' })

    const applied = await applyTaskTemplate(
      advisor,
      caseId,
      { templateId: created.template.id, timeZone: 'Asia/Jerusalem' },
      NOW,
    )
    if (!applied.ok) throw new Error('apply failed')
    expect(applied.tasks).toHaveLength(2)
    expect(applied.tasks[0].title).toBe('Call client')
    expect(applied.tasks[0].dueAt?.toISOString()).toBe('2026-03-10T07:00:00.000Z')
    expect(applied.tasks[1].dueAt?.toISOString()).toBe('2026-03-11T07:00:00.000Z')
    expect(applied.tasks.every((task) => task.owner?.id === advisorId)).toBe(true)
    expect(applied.tasks.every((task) => task.reminderState === 'none')).toBe(true)

    const updated = await updateTaskTemplate(advisor, created.template.id, {
      name: 'Renamed',
      items: [{ title: 'Only one', dueOffsetDays: 3 }],
    })
    if (!updated.ok) throw new Error('template update failed')
    expect(updated.template.name).toBe('Renamed')
    // Existing tasks are independent of later template edits.
    const tasks = await listCaseTasks(advisor, caseId)
    expect(tasks?.tasks).toHaveLength(2)

    expect(await deleteTaskTemplate(other, created.template.id)).toEqual({
      ok: false,
      reason: 'template_not_found',
    })
    expect(await deleteTaskTemplate(advisor, created.template.id)).toEqual({
      ok: true,
      templateId: created.template.id,
    })
  })

  it('caps templates per advisor at 20', async () => {
    const db = database.db!
    const advisorId = await seedUser(db, 'advisor@example.test', 'advisor')
    const advisor: CaseAccessInput = { id: advisorId, role: 'advisor' }
    for (let i = 0; i < 20; i += 1) {
      await db.collection('advisor_task_templates').insertOne({
        userId: advisorId,
        name: `Template ${i}`,
        items: [{ title: 'Task', dueOffsetDays: 0 }],
        createdAt: NOW,
        updatedAt: NOW,
      })
    }
    expect(
      await createTaskTemplate(advisor, {
        name: 'One too many',
        items: [{ title: 'Task', dueOffsetDays: 0 }],
      }),
    ).toEqual({ ok: false, reason: 'template_limit' })
  })
})

describe('deletion and purge behavior', () => {
  it('deletes case tasks when the saved mix is deleted', async () => {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.test', 'client')
    const advisorId = await seedUser(db, 'advisor@example.test', 'advisor')
    const saved = await createSavedMix(clientId, MIX)
    if (!saved.ok) throw new Error('mix save failed')
    const shared = await createAdvisorCase(
      { id: clientId, role: 'client' },
      { mixId: saved.mix.id, advisorEmail: 'advisor@example.test', consent: true },
    )
    if (!shared.ok) throw new Error('share failed')
    const task = await createTask(
      { id: advisorId, role: 'advisor' },
      shared.caseId,
      { title: 'Task' },
      NOW,
    )
    if (!task.ok) throw new Error('task create failed')

    expect(await deleteSavedMix(clientId, saved.mix.id)).toBe(true)
    expect(await db.collection('advisor_tasks').countDocuments({})).toBe(0)
    expect(await db.collection('advisor_cases').countDocuments({})).toBe(0)
  })

  it('purges templates and client-case tasks on account deletion, and unassigns kept tasks', async () => {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.test', 'client')
    const advisorId = await seedUser(db, 'advisor@example.test', 'advisor')
    const otherClientId = await seedUser(db, 'other@example.test', 'client')
    const advisorTwo = await seedUser(db, 'advisor2@example.test', 'advisor')
    const caseId = await insertCase(db, { clientUserId: clientId, assignedAdvisorId: advisorId })
    const otherCase = await insertCase(db, {
      clientUserId: otherClientId,
      assignedAdvisorId: advisorTwo,
      mixId: 'mix-other',
    })
    await createTaskTemplate(
      { id: advisorId, role: 'advisor' },
      { name: 'Mine', items: [{ title: 'Task', dueOffsetDays: 0 }] },
    )
    const clientCaseTask = await createTask(
      { id: advisorId, role: 'advisor' },
      caseId,
      { title: 'Client case task' },
      NOW,
    )
    if (!clientCaseTask.ok) throw new Error('seed failed')
    // A task owned by the deleted advisor on a case where they are no longer a
    // participant stays on the case, unassigned, with its reminder cancelled.
    await db.collection('advisor_tasks').insertOne({
      caseId: otherCase,
      clientUserId: otherClientId,
      title: 'Kept task',
      notes: null,
      stageId: null,
      ownerId: advisorId,
      dueAt: null,
      timeZone: 'Asia/Jerusalem',
      locale: 'he',
      priority: 'normal',
      status: 'open',
      remindAt: new Date('2026-03-11T08:00:00.000Z'),
      reminderState: 'pending',
      reminderAttempts: 0,
      reminderClaimedAt: null,
      reminderSentAt: null,
      reminderLastAttemptAt: null,
      createdBy: advisorId,
      createdAt: NOW,
      updatedAt: NOW,
      completedAt: null,
    })

    // Deleting the advisor removes their cases, templates and case tasks.
    await purgeUserData(advisorId)
    expect(await db.collection('advisor_task_templates').countDocuments({})).toBe(0)
    expect(await db.collection('advisor_tasks').countDocuments({ caseId })).toBe(0)
    const kept = await db.collection('advisor_tasks').findOne({ caseId: otherCase })
    expect(kept?.ownerId).toBeNull()
    expect(kept?.reminderState).toBe('cancelled')

    // Deleting the client removes their case and its tasks.
    const clientTwo = await seedUser(db, 'client2@example.test', 'client')
    const clientCase = await insertCase(db, {
      clientUserId: clientTwo,
      assignedAdvisorId: advisorTwo,
      mixId: 'mix-c2',
    })
    await db.collection('advisor_tasks').insertOne({
      caseId: clientCase,
      clientUserId: clientTwo,
      title: 'Remove me',
      notes: null,
      stageId: null,
      ownerId: advisorTwo,
      dueAt: null,
      timeZone: 'Asia/Jerusalem',
      locale: 'he',
      priority: 'normal',
      status: 'open',
      remindAt: null,
      reminderState: 'none',
      reminderAttempts: 0,
      reminderClaimedAt: null,
      reminderSentAt: null,
      reminderLastAttemptAt: null,
      createdBy: advisorTwo,
      createdAt: NOW,
      updatedAt: NOW,
      completedAt: null,
    })
    await purgeUserData(clientTwo)
    expect(await db.collection('advisor_tasks').countDocuments({ caseId: clientCase })).toBe(0)
  })
})
