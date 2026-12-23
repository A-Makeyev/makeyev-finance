import { randomUUID } from 'node:crypto'
import { ObjectId, type Filter, type UpdateFilter, type WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { roleSatisfies, toRole, type Role } from '../auth/roles'
import { createCaseNote, listCaseNotes, type CaseNote } from '../cases/notes'
import { findSavedMix, listSavedMixes, type SavedMix } from '../mixes/repo'
import {
  ADVISOR_CASES_COLLECTION,
  ADVISOR_PIPELINES_COLLECTION,
  caseAccessRole,
  canAcceptCase,
  canManageCase,
  canRevokeCase,
  canViewCase,
  defaultPipelineStages,
  escapeSearchTerm,
  initialStageId,
  removedStageIds,
  type CaseAccessInput,
  type CaseAccessRole,
  type CaseHistoryEntry,
  type CaseStatus,
  type CreateAdvisorCaseInput,
  type PipelineStage,
  type UpdateAdvisorCaseInput,
} from './schema'

/**
 * Server-side Mongo access for the advisor CRM.
 *
 * Every read and write loads the case first and computes the caller's access
 * from the stored owner/assignee/collaborator ids and role. Client ids are
 * never trusted from the request. Sharing, reassignment and revocation change
 * those stored ids, so the next request sees the new access immediately.
 * Calculation state is always read live from `saved_mixes` through the owner's
 * id; a case never copies it.
 */

interface UserRow {
  _id: ObjectId | string
  email?: unknown
  name?: unknown
  role?: unknown
}

export interface CrmUser {
  id: string
  email: string | null
  name: string | null
  role: Role
}

export interface AdvisorCaseDoc {
  clientUserId: string
  mixId: string
  assignedAdvisorId: string | null
  status: CaseStatus
  stageId: string
  nextAction: string
  collaborators: string[]
  createdBy: string
  createdAt: Date
  updatedAt: Date
  acceptedAt: Date | null
  history: CaseHistoryEntry[]
}

interface AdvisorPipelineDoc {
  userId: string
  stages: PipelineStage[]
  updatedAt: Date
}

export interface CollaboratorSummary {
  id: string
  email: string | null
  name: string | null
}

export interface AdvisorCaseSummary {
  id: string
  status: CaseStatus
  stageId: string
  /** Custom stage name, or null when the stage uses its localized default label. */
  stageName: string | null
  nextAction: string
  mixId: string
  mixLabel: string | null
  clientUserId: string
  clientEmail: string | null
  clientName: string | null
  assignedAdvisorId: string | null
  assignedAdvisorEmail: string | null
  collaborators: CollaboratorSummary[]
  createdAt: Date
  updatedAt: Date
  acceptedAt: Date | null
}

export interface AdvisorCaseDetail extends AdvisorCaseSummary {
  mix: SavedMix | null
  pipeline: PipelineStage[]
  history: CaseHistoryEntry[]
  access: CaseAccessRole
}

export interface AdvisorCaseListResult {
  cases: AdvisorCaseSummary[]
  page: number
  pageSize: number
  total: number
  hasMore: boolean
}

export interface ClientCaseShare {
  id: string
  mixId: string
  mixLabel: string | null
  advisorEmail: string | null
  advisorName: string | null
  status: CaseStatus
  stageId: string
  createdAt: Date
  updatedAt: Date
  acceptedAt: Date | null
}

function toCrmUser(doc: UserRow): CrmUser {
  return {
    id: String(doc._id),
    email: typeof doc.email === 'string' ? doc.email : null,
    name: typeof doc.name === 'string' ? doc.name : null,
    role: toRole(doc.role),
  }
}

function idClauses(id: string): Record<string, unknown>[] {
  const forms: unknown[] = [id]
  if (ObjectId.isValid(id)) forms.push(new ObjectId(id))
  return forms.map((_id) => ({ _id }))
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export async function findCrmUserByEmail(email: string): Promise<CrmUser | null> {
  const normalized = normalizeEmail(email)
  if (!normalized) return null
  const db = await getDb()
  const doc = await db.collection<UserRow>('user').findOne({ email: normalized })
  return doc ? toCrmUser(doc) : null
}

export async function findCrmUserById(id: string): Promise<CrmUser | null> {
  if (!id) return null
  const db = await getDb()
  const filter = { $or: idClauses(id) } as unknown as Filter<UserRow>
  const doc = await db.collection<UserRow>('user').findOne(filter)
  return doc ? toCrmUser(doc) : null
}

async function findUsersByIds(ids: string[]): Promise<Map<string, CrmUser>> {
  const unique = [...new Set(ids.filter(Boolean))]
  if (unique.length === 0) return new Map()
  const db = await getDb()
  const filter = { $or: unique.flatMap(idClauses) } as unknown as Filter<UserRow>
  const docs = await db.collection<UserRow>('user').find(filter).toArray()
  const map = new Map<string, CrmUser>()
  for (const doc of docs) map.set(String(doc._id), toCrmUser(doc))
  return map
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        await db.collection<AdvisorCaseDoc>(ADVISOR_CASES_COLLECTION).createIndexes([
          { key: { clientUserId: 1, mixId: 1, updatedAt: -1 } },
          { key: { assignedAdvisorId: 1, updatedAt: -1 } },
          { key: { collaborators: 1, updatedAt: -1 } },
          { key: { mixId: 1 } },
        ])
        await db
          .collection<AdvisorPipelineDoc>(ADVISOR_PIPELINES_COLLECTION)
          .createIndex({ userId: 1 }, { unique: true })
      })
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

function newStageId(used: Set<string>): string {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const id = `s_${randomUUID().replace(/-/g, '').slice(0, 12)}`
    if (!used.has(id)) return id
  }
  return `s_${randomUUID().replace(/-/g, '').slice(0, 20)}`
}

export async function getAdvisorPipeline(advisorId: string): Promise<PipelineStage[]> {
  await ensureIndexes()
  const db = await getDb()
  const doc = await db
    .collection<AdvisorPipelineDoc>(ADVISOR_PIPELINES_COLLECTION)
    .findOne({ userId: advisorId })
  if (!doc || !Array.isArray(doc.stages) || doc.stages.length === 0) {
    return defaultPipelineStages()
  }
  return doc.stages.map((stage) => ({
    id: stage.id,
    name: typeof stage.name === 'string' ? stage.name : null,
  }))
}

export type SavePipelineResult =
  | { ok: true; stages: PipelineStage[] }
  | { ok: false; reason: 'stage_in_use' }

export async function saveAdvisorPipeline(
  advisorId: string,
  inputStages: Array<{ id?: string | null; name: string | null }>,
): Promise<SavePipelineResult> {
  const previous = await getAdvisorPipeline(advisorId)
  const used = new Set(previous.map((stage) => stage.id))
  const next: PipelineStage[] = inputStages.map((stage) => {
    const id = typeof stage.id === 'string' && stage.id.length > 0 ? stage.id : newStageId(used)
    used.add(id)
    return { id, name: stage.name }
  })
  const removed = removedStageIds(previous, next)
  const db = await getDb()
  if (removed.length > 0) {
    const inUse = await db.collection<AdvisorCaseDoc>(ADVISOR_CASES_COLLECTION).countDocuments({
      assignedAdvisorId: advisorId,
      status: { $ne: 'revoked' },
      stageId: { $in: removed },
    })
    if (inUse > 0) return { ok: false, reason: 'stage_in_use' }
  }
  await ensureIndexes()
  await db.collection<AdvisorPipelineDoc>(ADVISOR_PIPELINES_COLLECTION).updateOne(
    { userId: advisorId },
    {
      $set: { stages: next, updatedAt: new Date() },
      $setOnInsert: { userId: advisorId },
    },
    { upsert: true },
  )
  return { ok: true, stages: next }
}

async function findMixLabels(mixIds: string[]): Promise<Map<string, string>> {
  const objectIds = [...new Set(mixIds.filter((id) => ObjectId.isValid(id)))].map(
    (id) => new ObjectId(id),
  )
  if (objectIds.length === 0) return new Map()
  const db = await getDb()
  const docs = await db
    .collection<{ _id: ObjectId; label?: unknown }>('saved_mixes')
    .find({ _id: { $in: objectIds } }, { projection: { label: 1 } })
    .toArray()
  const map = new Map<string, string>()
  for (const doc of docs) {
    if (typeof doc.label === 'string') map.set(doc._id.toHexString(), doc.label)
  }
  return map
}

async function directoryForDocs(docs: WithId<AdvisorCaseDoc>[]): Promise<{
  users: Map<string, CrmUser>
  mixes: Map<string, string>
  pipelines: Map<string, PipelineStage[]>
}> {
  const ids = new Set<string>()
  const mixIds: string[] = []
  const advisorIds = new Set<string>()
  for (const doc of docs) {
    ids.add(doc.clientUserId)
    if (doc.assignedAdvisorId) {
      ids.add(doc.assignedAdvisorId)
      advisorIds.add(doc.assignedAdvisorId)
    }
    for (const collaborator of doc.collaborators) ids.add(collaborator)
    mixIds.push(doc.mixId)
  }
  const [users, mixes, pipelines] = await Promise.all([
    findUsersByIds([...ids]),
    findMixLabels(mixIds),
    Promise.all(
      [...advisorIds].map(async (id) => [id, await getAdvisorPipeline(id)] as const),
    ).then((entries) => new Map(entries)),
  ])
  return { users, mixes, pipelines }
}

function toCaseSummary(
  doc: WithId<AdvisorCaseDoc>,
  users: Map<string, CrmUser>,
  mixes: Map<string, string>,
  pipelines: Map<string, PipelineStage[]>,
): AdvisorCaseSummary {
  const client = users.get(doc.clientUserId)
  const assigned = doc.assignedAdvisorId ? users.get(doc.assignedAdvisorId) : undefined
  const assignedPipeline = doc.assignedAdvisorId ? pipelines.get(doc.assignedAdvisorId) : undefined
  const stage = assignedPipeline?.find((item) => item.id === doc.stageId)
  return {
    id: doc._id.toHexString(),
    status: doc.status,
    stageId: doc.stageId,
    stageName: typeof stage?.name === 'string' ? stage.name : null,
    nextAction: doc.nextAction,
    mixId: doc.mixId,
    mixLabel: mixes.get(doc.mixId) ?? null,
    clientUserId: doc.clientUserId,
    clientEmail: client?.email ?? null,
    clientName: client?.name ?? null,
    assignedAdvisorId: doc.assignedAdvisorId,
    assignedAdvisorEmail: assigned?.email ?? null,
    collaborators: doc.collaborators.map((id) => {
      const user = users.get(id)
      return { id, email: user?.email ?? null, name: user?.name ?? null }
    }),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    acceptedAt: doc.acceptedAt,
  }
}

function accessInput(actor: CaseAccessInput) {
  return { id: actor.id, role: actor.role }
}

export async function createAdvisorCase(
  actor: CaseAccessInput & { email?: string | null },
  input: CreateAdvisorCaseInput,
): Promise<
  | { ok: true; caseId: string; status: CaseStatus; stageId: string }
  | {
      ok: false
      reason:
        | 'forbidden'
        | 'consent_required'
        | 'client_not_found'
        | 'advisor_not_found'
        | 'mix_not_found'
        | 'invalid_target'
        | 'already_shared'
    }
> {
  const isAdmin = actor.role === 'admin'
  let clientUserId: string
  let status: CaseStatus
  if (isAdmin) {
    if (!input.clientEmail) return { ok: false, reason: 'client_not_found' }
    const client = await findCrmUserByEmail(input.clientEmail)
    if (!client || client.role !== 'client') return { ok: false, reason: 'client_not_found' }
    clientUserId = client.id
    status = 'active'
  } else {
    if (input.clientEmail) return { ok: false, reason: 'forbidden' }
    if (actor.role !== 'client') return { ok: false, reason: 'forbidden' }
    if (input.consent !== true) return { ok: false, reason: 'consent_required' }
    clientUserId = actor.id
    status = 'pending'
  }

  const advisor = await findCrmUserByEmail(input.advisorEmail)
  if (!advisor || !roleSatisfies(advisor.role, 'advisor')) {
    return { ok: false, reason: 'advisor_not_found' }
  }
  if (advisor.id === clientUserId || advisor.id === actor.id) {
    return { ok: false, reason: 'invalid_target' }
  }

  const mix = await findSavedMix(clientUserId, input.mixId)
  if (!mix) return { ok: false, reason: 'mix_not_found' }

  await ensureIndexes()
  const db = await getDb()
  const existing = await db.collection<AdvisorCaseDoc>(ADVISOR_CASES_COLLECTION).findOne({
    clientUserId,
    mixId: input.mixId,
    assignedAdvisorId: advisor.id,
    status: { $in: ['pending', 'active'] },
  })
  if (existing) return { ok: false, reason: 'already_shared' }

  const pipeline = await getAdvisorPipeline(advisor.id)
  const now = new Date()
  const doc: AdvisorCaseDoc = {
    clientUserId,
    mixId: input.mixId,
    assignedAdvisorId: advisor.id,
    status,
    stageId: initialStageId(pipeline),
    nextAction: '',
    collaborators: [],
    createdBy: actor.id,
    createdAt: now,
    updatedAt: now,
    acceptedAt: null,
    history: [
      {
        action: 'created',
        actorId: actor.id,
        actorRole: actor.role,
        at: now,
        detail: null,
      },
    ],
  }
  const result = await db.collection<AdvisorCaseDoc>(ADVISOR_CASES_COLLECTION).insertOne(doc)
  return {
    ok: true,
    caseId: result.insertedId.toHexString(),
    status,
    stageId: doc.stageId,
  }
}

async function findCaseDoc(caseId: string): Promise<WithId<AdvisorCaseDoc> | null> {
  if (!ObjectId.isValid(caseId)) return null
  await ensureIndexes()
  const db = await getDb()
  return db
    .collection<AdvisorCaseDoc>(ADVISOR_CASES_COLLECTION)
    .findOne({ _id: new ObjectId(caseId) })
}

export async function getAdvisorCaseDetail(
  actor: CaseAccessInput,
  caseId: string,
): Promise<AdvisorCaseDetail | null> {
  const doc = await findCaseDoc(caseId)
  if (!doc) return null
  const access = caseAccessRole(accessInput(actor), doc)
  if (!canViewCase(access)) return null
  const directory = await directoryForDocs([doc])
  const summary = toCaseSummary(doc, directory.users, directory.mixes, directory.pipelines)
  const mix = await findSavedMix(doc.clientUserId, doc.mixId)
  return {
    ...summary,
    mix,
    pipeline: doc.assignedAdvisorId
      ? (directory.pipelines.get(doc.assignedAdvisorId) ?? defaultPipelineStages())
      : defaultPipelineStages(),
    history: doc.history.map((entry) => ({ ...entry })),
    access,
  }
}

export async function listAdvisorCases(
  actor: CaseAccessInput,
  query: { q: string; page: number; pageSize: number; stageId: string | null },
): Promise<AdvisorCaseListResult> {
  await ensureIndexes()
  const db = await getDb()
  const clauses: Filter<AdvisorCaseDoc>[] = []
  if (actor.role !== 'admin') {
    clauses.push({ status: { $ne: 'revoked' } })
    clauses.push({
      $or: [{ assignedAdvisorId: actor.id }, { collaborators: actor.id }],
    })
  }
  if (query.stageId) clauses.push({ stageId: query.stageId })
  if (query.q.length > 0) {
    const pattern = new RegExp(escapeSearchTerm(query.q), 'i')
    const [users, mixes] = await Promise.all([
      db
        .collection<UserRow>('user')
        .find({ $or: [{ email: pattern }, { name: pattern }] }, { projection: { _id: 1 } })
        .limit(1000)
        .toArray(),
      db
        .collection<{ _id: ObjectId }>('saved_mixes')
        .find({ label: pattern } as unknown as Filter<{ _id: ObjectId }>, {
          projection: { _id: 1 },
        })
        .limit(1000)
        .toArray(),
    ])
    const searchClauses: Filter<AdvisorCaseDoc>[] = [{ nextAction: pattern }]
    if (users.length > 0) {
      searchClauses.push({ clientUserId: { $in: users.map((user) => String(user._id)) } })
    }
    if (mixes.length > 0) {
      searchClauses.push({ mixId: { $in: mixes.map((mix) => mix._id.toHexString()) } })
    }
    clauses.push({ $or: searchClauses })
  }
  const filter =
    clauses.length === 0 ? {} : clauses.length === 1 ? clauses[0] : { $and: clauses }
  const collection = db.collection<AdvisorCaseDoc>(ADVISOR_CASES_COLLECTION)
  const total = await collection.countDocuments(filter)
  const docs = await collection
    .find(filter)
    .sort({ updatedAt: -1, _id: -1 })
    .skip((query.page - 1) * query.pageSize)
    .limit(query.pageSize)
    .toArray()
  const directory = await directoryForDocs(docs)
  const cases = docs.map((doc) =>
    toCaseSummary(doc, directory.users, directory.mixes, directory.pipelines),
  )
  return {
    cases,
    page: query.page,
    pageSize: query.pageSize,
    total,
    hasMore: query.page * query.pageSize < total,
  }
}

export async function acceptAdvisorCase(
  actor: CaseAccessInput,
  caseId: string,
): Promise<
  { ok: true; caseId: string; status: 'active' } | { ok: false; reason: 'not_found' | 'not_pending' }
> {
  const doc = await findCaseDoc(caseId)
  if (!doc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), doc)
  if (access !== 'assignedAdvisor') return { ok: false, reason: 'not_found' }
  if (!canAcceptCase(access, doc.status)) return { ok: false, reason: 'not_pending' }
  const now = new Date()
  const db = await getDb()
  const updated = await db
    .collection<AdvisorCaseDoc>(ADVISOR_CASES_COLLECTION)
    .findOneAndUpdate(
      { _id: doc._id, status: 'pending' },
      {
        $set: { status: 'active', acceptedAt: now, updatedAt: now },
        $push: {
          history: {
            action: 'accepted',
            actorId: actor.id,
            actorRole: actor.role,
            at: now,
            detail: null,
          },
        },
      },
      { returnDocument: 'after' },
    )
  if (!updated) return { ok: false, reason: 'not_found' }
  return { ok: true, caseId: updated._id.toHexString(), status: 'active' }
}

export type UpdateAdvisorCaseResult =
  | {
      ok: true
      caseId: string
      stageId: string
      nextAction: string
      assignedAdvisorId: string | null
      changed: boolean
    }
  | {
      ok: false
      reason: 'not_found' | 'forbidden' | 'invalid_stage' | 'advisor_not_found' | 'invalid_target'
    }

export async function updateAdvisorCase(
  actor: CaseAccessInput,
  caseId: string,
  patch: UpdateAdvisorCaseInput,
): Promise<UpdateAdvisorCaseResult> {
  const doc = await findCaseDoc(caseId)
  if (!doc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), doc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (doc.status === 'revoked') return { ok: false, reason: 'not_found' }

  const now = new Date()
  let assignedAdvisorId = doc.assignedAdvisorId
  let stageId = doc.stageId
  let nextAction = doc.nextAction
  const history: CaseHistoryEntry[] = []
  let assignedChanged = false
  let changed = false

  if (patch.assignedAdvisorEmail !== undefined) {
    const target = await findCrmUserByEmail(patch.assignedAdvisorEmail)
    if (!target || !roleSatisfies(target.role, 'advisor')) {
      return { ok: false, reason: 'advisor_not_found' }
    }
    if (target.id === doc.clientUserId) return { ok: false, reason: 'invalid_target' }
    if (target.id !== assignedAdvisorId) {
      assignedAdvisorId = target.id
      assignedChanged = true
      changed = true
      history.push({
        action: 'assigned',
        actorId: actor.id,
        actorRole: actor.role,
        at: now,
        detail: target.id,
      })
    }
  }

  const targetPipeline = assignedAdvisorId
    ? await getAdvisorPipeline(assignedAdvisorId)
    : defaultPipelineStages()

  if (patch.stageId !== undefined) {
    if (!targetPipeline.some((stage) => stage.id === patch.stageId)) {
      return { ok: false, reason: 'invalid_stage' }
    }
    if (patch.stageId !== stageId) {
      stageId = patch.stageId
      changed = true
      history.push({
        action: 'stageChanged',
        actorId: actor.id,
        actorRole: actor.role,
        at: now,
        detail: stageId,
      })
    }
  } else if (assignedChanged && !targetPipeline.some((stage) => stage.id === stageId)) {
    const fallback = initialStageId(targetPipeline)
    if (fallback !== stageId) {
      stageId = fallback
      changed = true
      history.push({
        action: 'stageChanged',
        actorId: actor.id,
        actorRole: actor.role,
        at: now,
        detail: stageId,
      })
    }
  }

  if (patch.nextAction !== undefined) {
    const cleaned = patch.nextAction.trim()
    if (cleaned !== nextAction) {
      nextAction = cleaned
      changed = true
      history.push({
        action: 'nextActionChanged',
        actorId: actor.id,
        actorRole: actor.role,
        at: now,
        detail: null,
      })
    }
  }

  if (!changed) {
    return {
      ok: true,
      caseId: doc._id.toHexString(),
      stageId,
      nextAction,
      assignedAdvisorId,
      changed: false,
    }
  }

  const removedCollaborators = assignedChanged
    ? doc.collaborators.filter(
        (id) => id === doc.assignedAdvisorId || id === assignedAdvisorId,
      )
    : []
  const update: UpdateFilter<AdvisorCaseDoc> = {
    $set: { assignedAdvisorId, stageId, nextAction, updatedAt: now },
  }
  if (removedCollaborators.length > 0) {
    update.$pull = { collaborators: { $in: removedCollaborators } }
  }
  if (history.length > 0) {
    update.$push = { history: { $each: history } }
  }
  const db = await getDb()
  const result = await db
    .collection<AdvisorCaseDoc>(ADVISOR_CASES_COLLECTION)
    .updateOne({ _id: doc._id, status: { $ne: 'revoked' } }, update)
  if (result.matchedCount !== 1) return { ok: false, reason: 'not_found' }
  return {
    ok: true,
    caseId: doc._id.toHexString(),
    stageId,
    nextAction,
    assignedAdvisorId,
    changed: true,
  }
}

export async function addCaseCollaborator(
  actor: CaseAccessInput,
  caseId: string,
  advisorEmail: string,
): Promise<
  | { ok: true; caseId: string; collaboratorId: string }
  | {
      ok: false
      reason:
        | 'not_found'
        | 'forbidden'
        | 'advisor_not_found'
        | 'invalid_target'
        | 'already_collaborator'
    }
> {
  const doc = await findCaseDoc(caseId)
  if (!doc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), doc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (doc.status === 'revoked') return { ok: false, reason: 'not_found' }
  const target = await findCrmUserByEmail(advisorEmail)
  if (!target || !roleSatisfies(target.role, 'advisor')) {
    return { ok: false, reason: 'advisor_not_found' }
  }
  if (target.id === doc.clientUserId) return { ok: false, reason: 'invalid_target' }
  if (target.id === doc.assignedAdvisorId || doc.collaborators.includes(target.id)) {
    return { ok: false, reason: 'already_collaborator' }
  }
  const now = new Date()
  const db = await getDb()
  const result = await db
    .collection<AdvisorCaseDoc>(ADVISOR_CASES_COLLECTION)
    .updateOne(
      { _id: doc._id, status: { $ne: 'revoked' } },
      {
        $addToSet: { collaborators: target.id },
        $set: { updatedAt: now },
        $push: {
          history: {
            action: 'collaboratorAdded',
            actorId: actor.id,
            actorRole: actor.role,
            at: now,
            detail: target.id,
          },
        },
      },
    )
  if (result.matchedCount !== 1) return { ok: false, reason: 'not_found' }
  return { ok: true, caseId: doc._id.toHexString(), collaboratorId: target.id }
}

export async function removeCaseCollaborator(
  actor: CaseAccessInput,
  caseId: string,
  collaboratorId: string,
): Promise<
  | { ok: true; caseId: string; removed: boolean }
  | { ok: false; reason: 'not_found' | 'forbidden' }
> {
  const doc = await findCaseDoc(caseId)
  if (!doc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), doc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  const isSelfLeaving = access === 'collaborator' && actor.id === collaboratorId
  if (!canManageCase(access) && !isSelfLeaving) return { ok: false, reason: 'forbidden' }
  if (doc.status === 'revoked') return { ok: false, reason: 'not_found' }
  if (!doc.collaborators.includes(collaboratorId)) {
    return { ok: false, reason: 'not_found' }
  }
  const now = new Date()
  const db = await getDb()
  const result = await db
    .collection<AdvisorCaseDoc>(ADVISOR_CASES_COLLECTION)
    .updateOne(
      { _id: doc._id, status: { $ne: 'revoked' } },
      {
        $pull: { collaborators: collaboratorId },
        $set: { updatedAt: now },
        $push: {
          history: {
            action: 'collaboratorRemoved',
            actorId: actor.id,
            actorRole: actor.role,
            at: now,
            detail: collaboratorId,
          },
        },
      },
    )
  if (result.matchedCount !== 1) return { ok: false, reason: 'not_found' }
  return { ok: true, caseId: doc._id.toHexString(), removed: true }
}

export async function revokeAdvisorCase(
  actor: CaseAccessInput,
  caseId: string,
): Promise<
  | { ok: true; caseId: string; status: 'revoked'; alreadyRevoked: boolean }
  | { ok: false; reason: 'not_found' | 'forbidden' }
> {
  const doc = await findCaseDoc(caseId)
  if (!doc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), doc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canRevokeCase(access)) return { ok: false, reason: 'forbidden' }
  if (doc.status === 'revoked') {
    return { ok: true, caseId: doc._id.toHexString(), status: 'revoked', alreadyRevoked: true }
  }
  const now = new Date()
  const db = await getDb()
  const result = await db
    .collection<AdvisorCaseDoc>(ADVISOR_CASES_COLLECTION)
    .updateOne(
      { _id: doc._id, status: { $ne: 'revoked' } },
      {
        $set: { status: 'revoked', updatedAt: now },
        $push: {
          history: {
            action: 'revoked',
            actorId: actor.id,
            actorRole: actor.role,
            at: now,
            detail: null,
          },
        },
      },
    )
  if (result.matchedCount !== 1) {
    return { ok: true, caseId: doc._id.toHexString(), status: 'revoked', alreadyRevoked: true }
  }
  return { ok: true, caseId: doc._id.toHexString(), status: 'revoked', alreadyRevoked: false }
}

export interface ClientMixOption {
  id: string
  label: string
}

export interface ClientMixOptions {
  client: { email: string; name: string | null }
  mixes: ClientMixOption[]
}

/** Admin-only: finds a client account by email and lists labels of their saved mixes. */
export async function findClientMixOptions(email: string): Promise<ClientMixOptions | null> {
  const user = await findCrmUserByEmail(email)
  if (!user || user.role !== 'client') return null
  const mixes = await listSavedMixes(user.id)
  return {
    client: { email: user.email ?? normalizeEmail(email), name: user.name },
    mixes: mixes.map((mix) => ({ id: mix.id, label: mix.label })),
  }
}

export async function listClientCaseShares(clientUserId: string): Promise<ClientCaseShare[]> {
  await ensureIndexes()
  const db = await getDb()
  const docs = await db
    .collection<AdvisorCaseDoc>(ADVISOR_CASES_COLLECTION)
    .find({ clientUserId })
    .sort({ updatedAt: -1, _id: -1 })
    .limit(100)
    .toArray()
  const mixLabels = await findMixLabels(docs.map((doc) => doc.mixId))
  const users = await findUsersByIds(
    docs.flatMap((doc) => (doc.assignedAdvisorId ? [doc.assignedAdvisorId] : [])),
  )
  return docs.map((doc) => {
    const advisor = doc.assignedAdvisorId ? users.get(doc.assignedAdvisorId) : undefined
    return {
      id: doc._id.toHexString(),
      mixId: doc.mixId,
      mixLabel: mixLabels.get(doc.mixId) ?? null,
      advisorEmail: advisor?.email ?? null,
      advisorName: advisor?.name ?? null,
      status: doc.status,
      stageId: doc.stageId,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      acceptedAt: doc.acceptedAt,
    }
  })
}

export async function listCaseNotesForAdvisorCase(
  actor: CaseAccessInput,
  caseId: string,
): Promise<{ clientUserId: string; notes: CaseNote[] } | null> {
  const doc = await findCaseDoc(caseId)
  if (!doc) return null
  const access = caseAccessRole(accessInput(actor), doc)
  if (!canViewCase(access)) return null
  const notes = await listCaseNotes(doc.clientUserId, doc.mixId)
  if (!notes) return null
  return { clientUserId: doc.clientUserId, notes }
}

export async function addCaseNoteForAdvisorCase(
  actor: CaseAccessInput,
  caseId: string,
  body: string,
): Promise<{ ok: true; note: CaseNote } | { ok: false; reason: 'not_found' }> {
  const doc = await findCaseDoc(caseId)
  if (!doc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), doc)
  if (!canViewCase(access) || doc.status === 'revoked') return { ok: false, reason: 'not_found' }
  const created = await createCaseNote(doc.clientUserId, doc.mixId, body, actor.id)
  if (!created.ok) return { ok: false, reason: 'not_found' }
  return created
}
