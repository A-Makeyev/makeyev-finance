import { ObjectId, type Db, type Filter, type WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { roleSatisfies, type Role } from '../auth/roles'
import {
  ADVISOR_TASKS_COLLECTION,
  ADVISOR_TASK_TEMPLATES_COLLECTION,
  DEFAULT_TASK_PAGE_SIZE,
  MAX_TEMPLATES_PER_ADVISOR,
  REMINDER_MAX_ATTEMPTS,
  buildWorkloadRows,
  shouldArmReminder,
  summarizeTaskRecords,
  templateDueAt,
  type ApplyTemplateInput,
  type CreateTaskInput,
  type ReminderState,
  type TaskFilter,
  type TaskLocale,
  type TaskPriority,
  type TaskReportCounts,
  type TaskReportEntry,
  type TaskReportRow,
  type TaskStatus,
  type TaskTemplateInput,
  type UpdateTaskInput,
} from './tasks'
import {
  ADVISOR_CASES_COLLECTION,
  caseAccessRole,
  canManageCase,
  canViewCase,
  type CaseAccessInput,
  type CaseAccessRole,
  type CaseStatus,
} from './schema'
import { findCrmUserByEmail, findCrmUserById, getAdvisorPipeline, type CrmUser } from './repo'

/**
 * Server-side Mongo access for advisor tasks, reminders, workflow templates
 * and the counts-only workload report.
 *
 * Every read and write loads the task's case and recomputes access from the
 * stored client/assignee/collaborator ids and role. No request-supplied owner
 * or case id is trusted. Deal data is never copied onto a task; a task only
 * references the case.
 */

interface CaseDoc {
  _id: ObjectId
  clientUserId: string
  mixId: string
  assignedAdvisorId: string | null
  collaborators: string[]
  status: CaseStatus
  stageId: string
}

export interface AdvisorTaskDoc {
  caseId: string
  clientUserId: string
  title: string
  notes: string | null
  stageId: string | null
  ownerId: string | null
  dueAt: Date | null
  timeZone: string
  locale: TaskLocale
  priority: TaskPriority
  status: TaskStatus
  remindAt: Date | null
  reminderState: ReminderState
  reminderAttempts: number
  reminderClaimedAt: Date | null
  reminderSentAt: Date | null
  reminderLastAttemptAt: Date | null
  createdBy: string
  createdAt: Date
  updatedAt: Date
  completedAt: Date | null
}

export interface TemplateItemDoc {
  title: string
  notes?: string
  dueOffsetDays: number
  priority?: TaskPriority
  stageId?: string | null
}

export interface AdvisorTaskTemplateDoc {
  userId: string
  name: string
  items: TemplateItemDoc[]
  createdAt: Date
  updatedAt: Date
}

export interface TaskOwnerSummary {
  id: string
  name: string | null
  email: string | null
}

export interface TaskView {
  id: string
  caseId: string
  title: string
  notes: string | null
  stageId: string | null
  owner: TaskOwnerSummary | null
  dueAt: Date | null
  timeZone: string
  locale: TaskLocale
  priority: TaskPriority
  status: TaskStatus
  remindAt: Date | null
  reminderState: ReminderState
  createdAt: Date
  updatedAt: Date
  completedAt: Date | null
  canManage: boolean
}

export interface TaskCaseLabel {
  id: string
  clientName: string | null
  clientEmail: string | null
  mixLabel: string | null
}

export interface TaskWithCase extends TaskView {
  case: TaskCaseLabel
}

export interface TaskListView {
  tasks: TaskView[]
  access: CaseAccessRole
  canManage: boolean
}

export interface TaskListResult {
  tasks: TaskWithCase[]
  page: number
  pageSize: number
  total: number
  hasMore: boolean
}

export interface TaskTemplateView {
  id: string
  name: string
  items: TemplateItemDoc[]
  updatedAt: Date
}

export type TaskFailure =
  | 'not_found'
  | 'forbidden'
  | 'invalid_stage'
  | 'owner_not_found'
  | 'invalid_owner'
  | 'reminder_requires_due'
  | 'template_not_found'
  | 'template_limit'
  | 'template_empty'

export type TaskResult<T> = ({ ok: true } & T) | { ok: false; reason: TaskFailure }

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        await db.collection<AdvisorTaskDoc>(ADVISOR_TASKS_COLLECTION).createIndexes([
          { key: { caseId: 1, status: 1, dueAt: 1 } },
          { key: { ownerId: 1, status: 1, dueAt: 1 } },
          { key: { reminderState: 1, remindAt: 1 } },
        ])
        await db
          .collection<AdvisorTaskTemplateDoc>(ADVISOR_TASK_TEMPLATES_COLLECTION)
          .createIndexes([
            { key: { userId: 1, updatedAt: -1 } },
            { key: { updatedAt: -1 } },
          ])
      })
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

function accessInput(actor: CaseAccessInput): CaseAccessInput {
  return { id: actor.id, role: actor.role }
}

async function findCaseDoc(caseId: string): Promise<WithId<CaseDoc> | null> {
  if (!ObjectId.isValid(caseId)) return null
  await ensureIndexes()
  const db = await getDb()
  return db
    .collection<CaseDoc>(ADVISOR_CASES_COLLECTION)
    .findOne({ _id: new ObjectId(caseId) }) as Promise<WithId<CaseDoc> | null>
}

async function findUsersByIds(ids: string[]): Promise<Map<string, CrmUser>> {
  const unique = [...new Set(ids.filter(Boolean))]
  const map = new Map<string, CrmUser>()
  if (unique.length === 0) return map
  const db = await getDb()
  const forms = unique.flatMap((id) => [
    id,
    ...(ObjectId.isValid(id) ? [new ObjectId(id)] : []),
  ])
  const docs = await db
    .collection<{ _id: string | ObjectId; email?: unknown; name?: unknown; role?: unknown }>('user')
    .find({ _id: { $in: forms } } as unknown as Filter<{ _id: string | ObjectId }>)
    .toArray()
  for (const doc of docs) {
    map.set(String(doc._id), {
      id: String(doc._id),
      email: typeof doc.email === 'string' ? doc.email : null,
      name: typeof doc.name === 'string' ? doc.name : null,
      role: (typeof doc.role === 'string' ? doc.role : 'client') as Role,
    })
  }
  return map
}

function toOwnerSummary(user: CrmUser | undefined): TaskOwnerSummary | null {
  if (!user) return null
  return { id: user.id, name: user.name, email: user.email }
}

function toTaskView(
  doc: WithId<AdvisorTaskDoc>,
  owners: Map<string, CrmUser>,
  canManage: boolean,
): TaskView {
  return {
    id: doc._id.toHexString(),
    caseId: doc.caseId,
    title: doc.title,
    notes: doc.notes,
    stageId: doc.stageId,
    owner: doc.ownerId ? toOwnerSummary(owners.get(doc.ownerId)) : null,
    dueAt: doc.dueAt,
    timeZone: doc.timeZone,
    locale: doc.locale,
    priority: doc.priority,
    status: doc.status,
    remindAt: doc.remindAt,
    reminderState: doc.reminderState,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    completedAt: doc.completedAt,
    canManage,
  }
}

function casePipelineId(doc: CaseDoc, actor: { id: string }): string {
  return doc.assignedAdvisorId ?? actor.id
}

function canOwnTask(
  candidate: CrmUser,
  doc: CaseDoc,
): boolean {
  if (candidate.id === doc.clientUserId) return false
  if (candidate.role === 'admin') return true
  if (!roleSatisfies(candidate.role, 'advisor')) return false
  return candidate.id === doc.assignedAdvisorId || doc.collaborators.includes(candidate.id)
}

async function resolveOwner(
  doc: CaseDoc,
  actor: CaseAccessInput,
  ownerEmail: string | undefined,
): Promise<{ ok: true; owner: CrmUser } | { ok: false; reason: 'owner_not_found' | 'invalid_owner' }> {
  if (ownerEmail) {
    const candidate = await findCrmUserByEmail(ownerEmail)
    if (!candidate || !roleSatisfies(candidate.role, 'advisor')) {
      return { ok: false, reason: 'owner_not_found' }
    }
    if (!canOwnTask(candidate, doc)) return { ok: false, reason: 'invalid_owner' }
    return { ok: true, owner: candidate }
  }
  const defaultId = doc.assignedAdvisorId ?? actor.id
  const candidate = await findCrmUserById(defaultId)
  if (candidate && canOwnTask(candidate, doc)) return { ok: true, owner: candidate }
  if (defaultId !== actor.id) {
    const actorUser = await findCrmUserById(actor.id)
    if (actorUser && canOwnTask(actorUser, doc)) return { ok: true, owner: actorUser }
  }
  return { ok: false, reason: 'owner_not_found' }
}

async function validateStageId(
  caseDoc: CaseDoc,
  actor: CaseAccessInput,
  stageId: string | null | undefined,
): Promise<boolean> {
  if (stageId === undefined || stageId === null) return true
  const pipeline = await getAdvisorPipeline(casePipelineId(caseDoc, actor))
  return pipeline.some((stage) => stage.id === stageId)
}

async function loadTask(taskId: string): Promise<WithId<AdvisorTaskDoc> | null> {
  if (!ObjectId.isValid(taskId)) return null
  await ensureIndexes()
  const db = await getDb()
  return db
    .collection<AdvisorTaskDoc>(ADVISOR_TASKS_COLLECTION)
    .findOne({ _id: new ObjectId(taskId) }) as Promise<WithId<AdvisorTaskDoc> | null>
}

export async function listCaseTasks(
  actor: CaseAccessInput,
  caseId: string,
): Promise<TaskListView | null> {
  const caseDoc = await findCaseDoc(caseId)
  if (!caseDoc) return null
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return null
  await ensureIndexes()
  const db = await getDb()
  const docs = (await db
    .collection<AdvisorTaskDoc>(ADVISOR_TASKS_COLLECTION)
    .find({ caseId: caseDoc._id.toHexString() })
    .sort({ status: 1, dueAt: 1, createdAt: -1 })
    .limit(200)
    .toArray()) as WithId<AdvisorTaskDoc>[]
  const owners = await findUsersByIds(docs.flatMap((doc) => (doc.ownerId ? [doc.ownerId] : [])))
  const canManage = canManageCase(access) && caseDoc.status !== 'revoked'
  return {
    tasks: docs.map((doc) => toTaskView(doc, owners, canManage)),
    access,
    canManage,
  }
}

export async function createTask(
  actor: CaseAccessInput,
  caseId: string,
  input: CreateTaskInput,
  now: Date = new Date(),
): Promise<TaskResult<{ task: TaskView }>> {
  const caseDoc = await findCaseDoc(caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }

  if (!(await validateStageId(caseDoc, actor, input.stageId))) {
    return { ok: false, reason: 'invalid_stage' }
  }
  const ownerResult = await resolveOwner(caseDoc, actor, input.ownerEmail)
  if (!ownerResult.ok) return ownerResult

  const dueAt = input.dueAt ?? null
  const remindAt = input.remindAt ?? null
  if (remindAt && !dueAt) return { ok: false, reason: 'reminder_requires_due' }

  await ensureIndexes()
  const db = await getDb()
  const doc: AdvisorTaskDoc = {
    caseId: caseDoc._id.toHexString(),
    clientUserId: caseDoc.clientUserId,
    title: input.title,
    notes: input.notes ?? null,
    stageId: input.stageId ?? null,
    ownerId: ownerResult.owner.id,
    dueAt,
    timeZone: input.timeZone ?? 'Asia/Jerusalem',
    locale: input.locale ?? 'he',
    priority: input.priority ?? 'normal',
    status: 'open',
    remindAt,
    reminderState: remindAt ? 'pending' : 'none',
    reminderAttempts: 0,
    reminderClaimedAt: null,
    reminderSentAt: null,
    reminderLastAttemptAt: null,
    createdBy: actor.id,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
  }
  const inserted = await db.collection<AdvisorTaskDoc>(ADVISOR_TASKS_COLLECTION).insertOne(doc)
  const owners = new Map<string, CrmUser>([[ownerResult.owner.id, ownerResult.owner]])
  return {
    ok: true,
    task: toTaskView({ ...doc, _id: inserted.insertedId }, owners, true),
  }
}

export async function updateTask(
  actor: CaseAccessInput,
  taskId: string,
  patch: UpdateTaskInput,
  now: Date = new Date(),
): Promise<TaskResult<{ task: TaskView; caseId: string; changed: boolean }>> {
  const task = await loadTask(taskId)
  if (!task) return { ok: false, reason: 'not_found' }
  const caseDoc = await findCaseDoc(task.caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }

  if (patch.stageId !== undefined && !(await validateStageId(caseDoc, actor, patch.stageId))) {
    return { ok: false, reason: 'invalid_stage' }
  }
  let ownerId = task.ownerId
  let ownerUser: CrmUser | undefined
  if (patch.ownerEmail !== undefined) {
    const ownerResult = await resolveOwner(caseDoc, actor, patch.ownerEmail)
    if (!ownerResult.ok) return ownerResult
    ownerId = ownerResult.owner.id
    ownerUser = ownerResult.owner
  }

  const nextTitle = patch.title !== undefined ? patch.title : task.title
  const nextNotes = patch.notes !== undefined ? patch.notes : task.notes
  const nextStageId = patch.stageId !== undefined ? patch.stageId : task.stageId
  const nextDueAt = patch.dueAt !== undefined ? patch.dueAt : task.dueAt
  const nextRemindAt = patch.remindAt !== undefined ? patch.remindAt : task.remindAt
  const nextPriority = patch.priority !== undefined ? patch.priority : task.priority
  const nextStatus = patch.status !== undefined ? patch.status : task.status
  const nextTimeZone = patch.timeZone !== undefined ? patch.timeZone : task.timeZone
  const nextLocale = patch.locale !== undefined ? patch.locale : task.locale

  if (nextRemindAt && !nextDueAt) return { ok: false, reason: 'reminder_requires_due' }

  let reminderState: ReminderState = task.reminderState
  let reminderAttempts = task.reminderAttempts
  let reminderClaimedAt = task.reminderClaimedAt
  let reminderSentAt = task.reminderSentAt
  const remindAtChanged =
    (nextRemindAt?.getTime() ?? null) !== (task.remindAt?.getTime() ?? null)

  if (nextRemindAt === null) {
    reminderState = 'none'
    reminderAttempts = 0
    reminderClaimedAt = null
    reminderSentAt = null
  } else if (remindAtChanged) {
    reminderAttempts = 0
    reminderClaimedAt = null
    reminderSentAt = null
    reminderState = shouldArmReminder(nextStatus, nextRemindAt) ? 'pending' : 'cancelled'
  } else if (nextStatus !== task.status) {
    if (nextStatus !== 'open') {
      if (reminderState === 'pending' || reminderState === 'sending') reminderState = 'cancelled'
    } else if (reminderState === 'cancelled' && reminderSentAt === null) {
      reminderState = 'pending'
    } else if (reminderState === 'none' && nextRemindAt) {
      reminderState = 'pending'
    }
  }

  let completedAt = task.completedAt
  if (nextStatus === 'done' && task.status !== 'done') completedAt = now
  else if (nextStatus !== 'done') completedAt = null

  const changed =
    nextTitle !== task.title ||
    nextNotes !== task.notes ||
    nextStageId !== task.stageId ||
    ownerId !== task.ownerId ||
    (nextDueAt?.getTime() ?? null) !== (task.dueAt?.getTime() ?? null) ||
    (nextRemindAt?.getTime() ?? null) !== (task.remindAt?.getTime() ?? null) ||
    nextPriority !== task.priority ||
    nextStatus !== task.status ||
    nextTimeZone !== task.timeZone ||
    nextLocale !== task.locale ||
    reminderState !== task.reminderState ||
    reminderAttempts !== task.reminderAttempts ||
    reminderClaimedAt !== task.reminderClaimedAt ||
    reminderSentAt !== task.reminderSentAt ||
    (completedAt?.getTime() ?? null) !== (task.completedAt?.getTime() ?? null)

  const db = await getDb()
  if (changed) {
    await db.collection<AdvisorTaskDoc>(ADVISOR_TASKS_COLLECTION).updateOne(
      { _id: task._id },
      {
        $set: {
          title: nextTitle,
          notes: nextNotes,
          stageId: nextStageId,
          ownerId,
          dueAt: nextDueAt,
          remindAt: nextRemindAt,
          timeZone: nextTimeZone,
          locale: nextLocale,
          priority: nextPriority,
          status: nextStatus,
          reminderState,
          reminderAttempts,
          reminderClaimedAt,
          reminderSentAt,
          completedAt,
          updatedAt: now,
        },
      },
    )
  }
  const owners = await findUsersByIds(ownerId ? [ownerId] : [])
  if (ownerUser) owners.set(ownerUser.id, ownerUser)
  const updatedDoc = {
    ...task,
    title: nextTitle,
    notes: nextNotes,
    stageId: nextStageId,
    ownerId,
    dueAt: nextDueAt,
    remindAt: nextRemindAt,
    timeZone: nextTimeZone,
    locale: nextLocale,
    priority: nextPriority,
    status: nextStatus,
    reminderState,
    reminderAttempts,
    reminderClaimedAt,
    reminderSentAt,
    completedAt,
    updatedAt: changed ? now : task.updatedAt,
  }
  return {
    ok: true,
    task: toTaskView(updatedDoc, owners, true),
    caseId: caseDoc._id.toHexString(),
    changed,
  }
}

export async function deleteTask(
  actor: CaseAccessInput,
  taskId: string,
): Promise<TaskResult<{ taskId: string; caseId: string }>> {
  const task = await loadTask(taskId)
  if (!task) return { ok: false, reason: 'not_found' }
  const caseDoc = await findCaseDoc(task.caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }
  const db = await getDb()
  const result = await db
    .collection<AdvisorTaskDoc>(ADVISOR_TASKS_COLLECTION)
    .deleteOne({ _id: task._id })
  if (result.deletedCount !== 1) return { ok: false, reason: 'not_found' }
  return { ok: true, taskId: task._id.toHexString(), caseId: caseDoc._id.toHexString() }
}

function matchesFilter(
  doc: AdvisorTaskDoc,
  filter: TaskFilter,
  now: Date,
): boolean {
  const nowMs = now.getTime()
  const soonMs = nowMs + 7 * 24 * 60 * 60 * 1000
  if (filter === 'all') return true
  if (filter === 'open') return doc.status === 'open'
  if (filter === 'done') return doc.status === 'done'
  if (doc.status !== 'open' || !doc.dueAt) return false
  const dueMs = doc.dueAt.getTime()
  if (filter === 'overdue') return dueMs < nowMs
  return dueMs >= nowMs && dueMs <= soonMs
}

export async function listMyTasks(
  actor: CaseAccessInput,
  query: { filter: TaskFilter; page: number; pageSize: number },
  now: Date = new Date(),
): Promise<TaskListResult | null> {
  if (!roleSatisfies(actor.role, 'advisor')) return null
  await ensureIndexes()
  const db = await getDb()
  let caseFilter: Filter<CaseDoc>
  if (actor.role === 'admin') {
    caseFilter = { status: { $ne: 'revoked' } }
  } else {
    caseFilter = {
      status: { $ne: 'revoked' },
      $or: [{ assignedAdvisorId: actor.id }, { collaborators: actor.id }],
    }
  }
  const cases = (await db
    .collection<CaseDoc>(ADVISOR_CASES_COLLECTION)
    .find(caseFilter)
    .limit(2000)
    .toArray()) as WithId<CaseDoc>[]
  const caseIds = cases.map((item) => item._id.toHexString())
  const caseMap = new Map(cases.map((item) => [item._id.toHexString(), item]))
  if (caseIds.length === 0) {
    return { tasks: [], page: query.page, pageSize: query.pageSize, total: 0, hasMore: false }
  }
  const docs = (await db
    .collection<AdvisorTaskDoc>(ADVISOR_TASKS_COLLECTION)
    .find({ ownerId: actor.id, caseId: { $in: caseIds } })
    .sort({ status: 1, dueAt: 1, createdAt: -1 })
    .limit(5000)
    .toArray()) as WithId<AdvisorTaskDoc>[]
  const filtered = docs.filter((doc) => matchesFilter(doc, query.filter, now))
  const total = filtered.length
  const start = (query.page - 1) * query.pageSize
  const pageDocs = filtered.slice(start, start + query.pageSize)

  const ownerIds = pageDocs.flatMap((doc) => (doc.ownerId ? [doc.ownerId] : []))
  const owners = await findUsersByIds(ownerIds)
  const clientIds = cases.map((item) => item.clientUserId)
  const clients = await findUsersByIds(clientIds)
  const mixIds = pageDocs
    .map((doc) => caseMap.get(doc.caseId)?.mixId)
    .filter((id): id is string => Boolean(id))
  const mixLabels = await findMixLabels(mixIds)

  const tasks: TaskWithCase[] = pageDocs.map((doc) => {
    const caseDoc = caseMap.get(doc.caseId) as CaseDoc
    const client = clients.get(caseDoc.clientUserId)
    return {
      ...toTaskView(doc, owners, true),
      case: {
        id: doc.caseId,
        clientName: client?.name ?? null,
        clientEmail: client?.email ?? null,
        mixLabel: mixLabels.get(caseDoc.mixId) ?? null,
      },
    }
  })
  return {
    tasks,
    page: query.page,
    pageSize: query.pageSize,
    total,
    hasMore: query.page * query.pageSize < total,
  }
}

async function findMixLabels(mixIds: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(mixIds.filter((id) => ObjectId.isValid(id)))]
  const map = new Map<string, string>()
  if (unique.length === 0) return map
  const db = await getDb()
  const docs = await db
    .collection<{ _id: ObjectId; label?: unknown }>('saved_mixes')
    .find(
      { _id: { $in: unique.map((id) => new ObjectId(id)) } },
      { projection: { label: 1 } },
    )
    .toArray()
  for (const doc of docs) {
    if (typeof doc.label === 'string') map.set(doc._id.toHexString(), doc.label)
  }
  return map
}

export interface TaskPersonalSummary extends TaskReportCounts {
  advisorId: string
}

export async function getPersonalTaskSummary(
  actor: CaseAccessInput,
  now: Date = new Date(),
): Promise<TaskPersonalSummary> {
  const entries = await loadTaskReportEntries(actor)
  return {
    advisorId: actor.id,
    ...summarizeTaskRecords(entries, now),
  }
}

async function loadTaskReportEntries(actor: CaseAccessInput): Promise<TaskReportEntry[]> {
  const db = await getDb()
  let cases: WithId<CaseDoc>[]
  if (actor.role === 'admin') {
    cases = (await db
      .collection<CaseDoc>(ADVISOR_CASES_COLLECTION)
      .find({})
      .limit(5000)
      .toArray()) as WithId<CaseDoc>[]
  } else {
    const caseFilter: Filter<CaseDoc> = actor.role === 'advisor'
      ? {
          $or: [{ assignedAdvisorId: actor.id }, { collaborators: actor.id }],
        }
      : { _id: { $in: [] } }
    cases = (await db
      .collection<CaseDoc>(ADVISOR_CASES_COLLECTION)
      .find(caseFilter)
      .limit(5000)
      .toArray()) as WithId<CaseDoc>[]
  }
  const caseIds = cases.map((item) => item._id.toHexString())
  const caseMap = new Map(cases.map((item) => [item._id.toHexString(), item]))
  if (caseIds.length === 0) return []
  const tasks = (await db
    .collection<AdvisorTaskDoc>(ADVISOR_TASKS_COLLECTION)
    .find({ caseId: { $in: caseIds } })
    .limit(10_000)
    .toArray()) as WithId<AdvisorTaskDoc>[]
  return tasks
    .filter((task): task is WithId<AdvisorTaskDoc> & { ownerId: string } => Boolean(task.ownerId))
    .map((task) => ({
      ownerId: task.ownerId,
      status: task.status,
      dueAt: task.dueAt,
      completedAt: task.completedAt,
      caseRevoked: caseMap.get(task.caseId)?.status === 'revoked',
    }))
}

/**
 * Counts-only workload report. Admins see every advisor and admin account.
 * An advisor sees themselves plus the advisors who share an active case with
 * them. Only counts are returned; task titles and client data are never read.
 */
export async function getTeamWorkload(
  actor: CaseAccessInput,
  now: Date = new Date(),
): Promise<TaskReportRow[]> {
  if (!roleSatisfies(actor.role, 'advisor')) return []
  const db = await getDb()
  let advisorIds: Set<string>
  if (actor.role === 'admin') {
    const users = await db
      .collection<{ _id: string | ObjectId; role?: unknown }>('user')
      .find({ role: { $in: ['advisor', 'admin'] } })
      .limit(2000)
      .toArray()
    advisorIds = new Set(users.map((user) => String(user._id)))
  } else {
    advisorIds = new Set([actor.id])
    const cases = (await db
      .collection<CaseDoc>(ADVISOR_CASES_COLLECTION)
      .find({
        status: 'active',
        $or: [{ assignedAdvisorId: actor.id }, { collaborators: actor.id }],
      })
      .limit(2000)
      .toArray()) as WithId<CaseDoc>[]
    for (const item of cases) {
      if (item.assignedAdvisorId) advisorIds.add(item.assignedAdvisorId)
      for (const collaborator of item.collaborators) advisorIds.add(collaborator)
    }
  }
  const users = await findUsersByIds([...advisorIds])
  const advisors = [...advisorIds]
    .map((id) => users.get(id))
    .filter(
      (user): user is CrmUser => Boolean(user && roleSatisfies(user.role, 'advisor')),
    )
    .map((user) => ({ id: user.id, name: user.name, email: user.email }))
  const entries = (await loadTaskReportEntries(actor)).filter((entry) =>
    advisorIds.has(entry.ownerId),
  )
  return buildWorkloadRows(advisors, entries, now)
}

export async function listTaskTemplates(actor: CaseAccessInput): Promise<TaskTemplateView[]> {
  await ensureIndexes()
  const db = await getDb()
  const docs = (await db
    .collection<AdvisorTaskTemplateDoc>(ADVISOR_TASK_TEMPLATES_COLLECTION)
    .find({ userId: actor.id })
    .sort({ updatedAt: -1, _id: -1 })
    .limit(MAX_TEMPLATES_PER_ADVISOR)
    .toArray()) as WithId<AdvisorTaskTemplateDoc>[]
  return docs.map((doc) => ({
    id: doc._id.toHexString(),
    name: doc.name,
    items: doc.items.map((item) => ({ ...item })),
    updatedAt: doc.updatedAt,
  }))
}

async function validateTemplateStages(
  actor: CaseAccessInput,
  items: TemplateItemDoc[],
): Promise<boolean> {
  const stageIds = [...new Set(items.map((item) => item.stageId).filter(Boolean))] as string[]
  if (stageIds.length === 0) return true
  const pipeline = await getAdvisorPipeline(actor.id)
  const known = new Set(pipeline.map((stage) => stage.id))
  return stageIds.every((id) => known.has(id))
}

export async function createTaskTemplate(
  actor: CaseAccessInput,
  input: TaskTemplateInput,
  now: Date = new Date(),
): Promise<TaskResult<{ template: TaskTemplateView }>> {
  if (!roleSatisfies(actor.role, 'advisor')) return { ok: false, reason: 'forbidden' }
  if (!(await validateTemplateStages(actor, input.items))) {
    return { ok: false, reason: 'invalid_stage' }
  }
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<AdvisorTaskTemplateDoc>(ADVISOR_TASK_TEMPLATES_COLLECTION)
  const count = await collection.countDocuments({ userId: actor.id })
  if (count >= MAX_TEMPLATES_PER_ADVISOR) return { ok: false, reason: 'template_limit' }
  const doc: AdvisorTaskTemplateDoc = {
    userId: actor.id,
    name: input.name,
    items: input.items.map((item) => ({
      title: item.title,
      ...(item.notes !== undefined ? { notes: item.notes } : {}),
      dueOffsetDays: item.dueOffsetDays,
      priority: item.priority ?? 'normal',
      stageId: item.stageId ?? null,
    })),
    createdAt: now,
    updatedAt: now,
  }
  const inserted = await collection.insertOne(doc)
  return {
    ok: true,
    template: {
      id: inserted.insertedId.toHexString(),
      name: doc.name,
      items: doc.items.map((item) => ({ ...item })),
      updatedAt: doc.updatedAt,
    },
  }
}

export async function updateTaskTemplate(
  actor: CaseAccessInput,
  templateId: string,
  input: TaskTemplateInput,
  now: Date = new Date(),
): Promise<TaskResult<{ template: TaskTemplateView }>> {
  if (!roleSatisfies(actor.role, 'advisor')) return { ok: false, reason: 'forbidden' }
  if (!ObjectId.isValid(templateId)) return { ok: false, reason: 'template_not_found' }
  if (!(await validateTemplateStages(actor, input.items))) {
    return { ok: false, reason: 'invalid_stage' }
  }
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<AdvisorTaskTemplateDoc>(ADVISOR_TASK_TEMPLATES_COLLECTION)
  const items: TemplateItemDoc[] = input.items.map((item) => ({
    title: item.title,
    ...(item.notes !== undefined ? { notes: item.notes } : {}),
    dueOffsetDays: item.dueOffsetDays,
    priority: item.priority ?? 'normal',
    stageId: item.stageId ?? null,
  }))
  const result = await collection.findOneAndUpdate(
    { _id: new ObjectId(templateId), userId: actor.id },
    { $set: { name: input.name, items, updatedAt: now } },
    { returnDocument: 'after' },
  )
  if (!result) return { ok: false, reason: 'template_not_found' }
  return {
    ok: true,
    template: {
      id: result._id.toHexString(),
      name: result.name,
      items: result.items.map((item) => ({ ...item })),
      updatedAt: result.updatedAt,
    },
  }
}

export async function deleteTaskTemplate(
  actor: CaseAccessInput,
  templateId: string,
): Promise<TaskResult<{ templateId: string }>> {
  if (!roleSatisfies(actor.role, 'advisor')) return { ok: false, reason: 'forbidden' }
  if (!ObjectId.isValid(templateId)) return { ok: false, reason: 'template_not_found' }
  await ensureIndexes()
  const db = await getDb()
  const result = await db
    .collection<AdvisorTaskTemplateDoc>(ADVISOR_TASK_TEMPLATES_COLLECTION)
    .deleteOne({ _id: new ObjectId(templateId), userId: actor.id })
  if (result.deletedCount !== 1) return { ok: false, reason: 'template_not_found' }
  return { ok: true, templateId }
}

export async function applyTaskTemplate(
  actor: CaseAccessInput,
  caseId: string,
  input: ApplyTemplateInput,
  now: Date = new Date(),
): Promise<TaskResult<{ tasks: TaskView[]; caseId: string; templateId: string }>> {
  const caseDoc = await findCaseDoc(caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }
  if (!ObjectId.isValid(input.templateId)) return { ok: false, reason: 'template_not_found' }
  await ensureIndexes()
  const db = await getDb()
  const template = await db
    .collection<AdvisorTaskTemplateDoc>(ADVISOR_TASK_TEMPLATES_COLLECTION)
    .findOne({ _id: new ObjectId(input.templateId), userId: actor.id })
  if (!template) return { ok: false, reason: 'template_not_found' }
  if (template.items.length === 0) return { ok: false, reason: 'template_empty' }
  const pipeline = await getAdvisorPipeline(casePipelineId(caseDoc, actor))
  const known = new Set(pipeline.map((stage) => stage.id))
  for (const item of template.items) {
    if (item.stageId && !known.has(item.stageId)) {
      return { ok: false, reason: 'invalid_stage' }
    }
  }
  const ownerUser = await findCrmUserById(actor.id)
  if (!ownerUser || !canOwnTask(ownerUser, caseDoc)) {
    return { ok: false, reason: 'invalid_owner' }
  }
  const timeZone = input.timeZone ?? 'Asia/Jerusalem'
  const locale = input.locale ?? 'he'
  const taskCaseId = caseDoc._id.toHexString()
  const docs: AdvisorTaskDoc[] = template.items.map((item) => ({
    caseId: taskCaseId,
    clientUserId: caseDoc.clientUserId,
    title: item.title,
    notes: item.notes ?? null,
    stageId: item.stageId ?? null,
    ownerId: ownerUser.id,
    dueAt: templateDueAt(now, item.dueOffsetDays, timeZone),
    timeZone,
    locale,
    priority: item.priority ?? 'normal',
    status: 'open',
    remindAt: null,
    reminderState: 'none',
    reminderAttempts: 0,
    reminderClaimedAt: null,
    reminderSentAt: null,
    reminderLastAttemptAt: null,
    createdBy: actor.id,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
  }))
  const inserted = await db
    .collection<AdvisorTaskDoc>(ADVISOR_TASKS_COLLECTION)
    .insertMany(docs)
  const owners = new Map<string, CrmUser>([[ownerUser.id, ownerUser]])
  const ids = inserted.insertedIds
  const tasks = docs.map((doc, index) =>
    toTaskView({ ...doc, _id: ids[index] }, owners, true),
  )
  return { ok: true, tasks, caseId: taskCaseId, templateId: template._id.toHexString() }
}

/** Removes the tasks that belong to a case being deleted. */
export async function deleteTasksForCase(db: Db, caseId: string): Promise<number> {
  const result = await db.collection(ADVISOR_TASKS_COLLECTION).deleteMany({ caseId })
  return result.deletedCount ?? 0
}

/** Moves reminders owned by a deleted advisor out of the send queue. */
export async function clearRemindersForDeletedOwner(
  db: Db,
  ownerId: string,
): Promise<number> {
  const result = await db.collection(ADVISOR_TASKS_COLLECTION).updateMany(
    { ownerId, reminderState: { $in: ['pending', 'sending'] } },
    { $set: { reminderState: 'cancelled', reminderClaimedAt: null } },
  )
  return result.modifiedCount ?? 0
}

export { REMINDER_MAX_ATTEMPTS, DEFAULT_TASK_PAGE_SIZE }
