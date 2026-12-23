import { ObjectId, type Db, type WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { roleSatisfies, type Role } from '../auth/roles'
import {
  CASE_CHECKLIST_COLLECTION,
  CASE_DOCUMENTS_COLLECTION,
  DOCUMENT_LIBRARY_COLLECTION,
  MAX_CASE_DOCUMENT_BYTES,
  MAX_CASE_TOTAL_BYTES,
  MAX_CHECKLIST_ITEMS_PER_CASE,
  MAX_FILES_PER_CASE,
  MAX_FILES_PER_ITEM,
  MAX_LIBRARY_ITEMS,
  canTransitionChecklistStatus,
  cleanCaseDocumentFilename,
  defaultDocumentTitle,
  historyActionForStatus,
  nextChecklistStatusAfterUpload,
  sniffCaseDocumentType,
  type CaseDocumentContentType,
  type ChecklistHistoryAction,
  type ChecklistStatus,
  type CreateChecklistItemInput,
  type DocumentLanguage,
  type DocumentLibraryInput,
  type DocumentType,
  type UpdateChecklistItemInput,
  type UploadCaseDocumentMeta,
} from './documentsSchema'
import {
  ADVISOR_CASES_COLLECTION,
  caseAccessRole,
  canManageCase,
  canViewCase,
  type CaseAccessInput,
  type CaseAccessRole,
  type CaseStatus,
} from './schema'

/**
 * Server-side Mongo access for the private case document vault, the document
 * checklist and the official document link registry.
 *
 * Every read and write loads the file's or checklist item's case and computes
 * the caller's access from the stored case record, so revocation, reassignment
 * and collaborator removal apply on the next request. File bytes are stored in
 * `case_document_files` (the same private pattern as `refinance_documents`) and
 * are only returned by the scoped download path, never listed in metadata.
 */

interface CaseDoc {
  _id: ObjectId
  clientUserId: string
  mixId: string
  assignedAdvisorId: string | null
  collaborators: string[]
  status: CaseStatus
}

export interface ChecklistHistoryEntry {
  action: ChecklistHistoryAction
  actorId: string
  actorRole: Role
  at: Date
  detail: string | null
}

export interface ChecklistItemDoc {
  caseId: string
  clientUserId: string
  title: string
  docType: DocumentType
  required: boolean
  dueDate: string | null
  status: ChecklistStatus
  note: string | null
  requestedBy: string
  reviewerId: string | null
  reviewedAt: Date | null
  createdAt: Date
  updatedAt: Date
  history: ChecklistHistoryEntry[]
}

export interface CaseDocumentFileDoc {
  caseId: string
  clientUserId: string
  checklistItemId: string | null
  docType: DocumentType
  title: string
  filename: string
  contentType: CaseDocumentContentType
  size: number
  data: Buffer
  uploadedBy: string
  uploadedByRole: Role
  uploadedAt: Date
}

export interface DocumentLibraryDoc {
  title: string
  publisher: string
  url: string
  language: DocumentLanguage
  versionLabel: string | null
  effectiveDate: string | null
  reviewedAt: Date
  updatedBy: string
  createdAt: Date
  updatedAt: Date
}

export interface CaseDocumentFileMeta {
  id: string
  checklistItemId: string | null
  docType: DocumentType
  title: string
  filename: string
  contentType: CaseDocumentContentType
  size: number
  uploadedBy: string
  uploadedByRole: Role
  uploadedAt: Date
  canDelete: boolean
}

export interface ChecklistItemView {
  id: string
  caseId: string
  title: string
  docType: DocumentType
  required: boolean
  dueDate: string | null
  status: ChecklistStatus
  note: string | null
  requestedBy: string
  reviewerId: string | null
  reviewedAt: Date | null
  createdAt: Date
  updatedAt: Date
  history: ChecklistHistoryEntry[]
  files: CaseDocumentFileMeta[]
  canManage: boolean
}

export interface CaseChecklistView {
  items: ChecklistItemView[]
  generalFiles: CaseDocumentFileMeta[]
  access: CaseAccessRole
  canManage: boolean
  canUpload: boolean
}

export interface DocumentLibraryItemView {
  id: string
  title: string
  publisher: string
  url: string
  language: DocumentLanguage
  versionLabel: string | null
  effectiveDate: string | null
  reviewedAt: Date
  updatedAt: Date
}

export type DocumentFailure =
  | 'not_found'
  | 'forbidden'
  | 'item_not_found'
  | 'item_limit'
  | 'invalid_transition'
  | 'invalid_status'
  | 'empty'
  | 'too_large'
  | 'unsupported'
  | 'file_limit'
  | 'case_limit'
  | 'case_quota'
  | 'invalid'

export type DocumentResult<T> = ({ ok: true } & T) | { ok: false; reason: DocumentFailure }

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        await db.collection<ChecklistItemDoc>(CASE_CHECKLIST_COLLECTION).createIndexes([
          { key: { caseId: 1, createdAt: 1 } },
          { key: { clientUserId: 1 } },
        ])
        await db.collection<CaseDocumentFileDoc>(CASE_DOCUMENTS_COLLECTION).createIndexes([
          { key: { caseId: 1, uploadedAt: 1 } },
          { key: { checklistItemId: 1 } },
          { key: { clientUserId: 1 } },
        ])
        await db.collection<DocumentLibraryDoc>(DOCUMENT_LIBRARY_COLLECTION).createIndexes([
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

function toFileMeta(
  doc: Omit<WithId<CaseDocumentFileDoc>, 'data'> | WithId<CaseDocumentFileDoc>,
  actor: CaseAccessInput,
  canManage: boolean,
  access: CaseAccessRole,
): CaseDocumentFileMeta {
  const canDelete =
    access === 'client' || canManage || (access !== 'none' && doc.uploadedBy === actor.id)
  return {
    id: doc._id.toHexString(),
    checklistItemId: doc.checklistItemId,
    docType: doc.docType,
    title: doc.title,
    filename: doc.filename,
    contentType: doc.contentType,
    size: doc.size,
    uploadedBy: doc.uploadedBy,
    uploadedByRole: doc.uploadedByRole,
    uploadedAt: doc.uploadedAt,
    canDelete,
  }
}

function toItemView(
  doc: WithId<ChecklistItemDoc>,
  files: CaseDocumentFileMeta[],
  canManage: boolean,
): ChecklistItemView {
  return {
    id: doc._id.toHexString(),
    caseId: doc.caseId,
    title: doc.title,
    docType: doc.docType,
    required: doc.required,
    dueDate: doc.dueDate,
    status: doc.status,
    note: doc.note,
    requestedBy: doc.requestedBy,
    reviewerId: doc.reviewerId,
    reviewedAt: doc.reviewedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    history: doc.history.map((entry) => ({ ...entry })),
    files,
    canManage,
  }
}

async function loadCaseFiles(
  db: Db,
  caseId: string,
): Promise<Array<WithId<CaseDocumentFileDoc>>> {
  return (await db
    .collection<CaseDocumentFileDoc>(CASE_DOCUMENTS_COLLECTION)
    .find({ caseId }, { projection: { data: 0 } })
    .sort({ uploadedAt: 1, _id: 1 })
    .limit(MAX_FILES_PER_CASE + 5)
    .toArray()) as Array<WithId<CaseDocumentFileDoc>>
}

async function loadItemFiles(
  db: Db,
  itemId: string,
): Promise<CaseDocumentFileMeta[]> {
  const docs = (await db
    .collection<CaseDocumentFileDoc>(CASE_DOCUMENTS_COLLECTION)
    .find({ checklistItemId: itemId }, { projection: { data: 0 } })
    .sort({ uploadedAt: 1, _id: 1 })
    .toArray()) as Array<WithId<CaseDocumentFileDoc>>
  return docs.map((doc) => ({
    id: doc._id.toHexString(),
    checklistItemId: doc.checklistItemId,
    docType: doc.docType,
    title: doc.title,
    filename: doc.filename,
    contentType: doc.contentType,
    size: doc.size,
    uploadedBy: doc.uploadedBy,
    uploadedByRole: doc.uploadedByRole,
    uploadedAt: doc.uploadedAt,
    canDelete: false,
  }))
}

export async function listCaseChecklist(
  actor: CaseAccessInput,
  caseId: string,
): Promise<CaseChecklistView | null> {
  const caseDoc = await findCaseDoc(caseId)
  if (!caseDoc) return null
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return null
  await ensureIndexes()
  const db = await getDb()
  const canManage = canManageCase(access) && caseDoc.status !== 'revoked'
  const canUpload = canManage || access === 'client'
  const items = (await db
    .collection<ChecklistItemDoc>(CASE_CHECKLIST_COLLECTION)
    .find({ caseId: caseDoc._id.toHexString() })
    .sort({ createdAt: 1, _id: 1 })
    .limit(MAX_CHECKLIST_ITEMS_PER_CASE)
    .toArray()) as WithId<ChecklistItemDoc>[]
  const files = await loadCaseFiles(db, caseDoc._id.toHexString())
  const byItem = new Map<string, CaseDocumentFileMeta[]>()
  const generalFiles: CaseDocumentFileMeta[] = []
  for (const file of files) {
    const meta = toFileMeta(file, actor, canManage, access)
    if (file.checklistItemId) {
      const list = byItem.get(file.checklistItemId) ?? []
      list.push(meta)
      byItem.set(file.checklistItemId, list)
    } else {
      generalFiles.push(meta)
    }
  }
  return {
    items: items.map((item) => toItemView(item, byItem.get(item._id.toHexString()) ?? [], canManage)),
    generalFiles,
    access,
    canManage,
    canUpload,
  }
}

export async function createChecklistItem(
  actor: CaseAccessInput,
  caseId: string,
  input: CreateChecklistItemInput,
  now: Date = new Date(),
): Promise<DocumentResult<{ item: ChecklistItemView }>> {
  const caseDoc = await findCaseDoc(caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<ChecklistItemDoc>(CASE_CHECKLIST_COLLECTION)
  const count = await collection.countDocuments({ caseId: caseDoc._id.toHexString() })
  if (count >= MAX_CHECKLIST_ITEMS_PER_CASE) return { ok: false, reason: 'item_limit' }
  const doc: ChecklistItemDoc = {
    caseId: caseDoc._id.toHexString(),
    clientUserId: caseDoc.clientUserId,
    title: input.title,
    docType: input.docType,
    required: input.required ?? true,
    dueDate: input.dueDate ?? null,
    status: 'requested',
    note: null,
    requestedBy: actor.id,
    reviewerId: null,
    reviewedAt: null,
    createdAt: now,
    updatedAt: now,
    history: [
      {
        action: 'requested',
        actorId: actor.id,
        actorRole: actor.role,
        at: now,
        detail: 'requested',
      },
    ],
  }
  const inserted = await collection.insertOne(doc)
  return { ok: true, item: toItemView({ ...doc, _id: inserted.insertedId }, [], true) }
}

export async function updateChecklistItem(
  actor: CaseAccessInput,
  itemId: string,
  patch: UpdateChecklistItemInput,
  now: Date = new Date(),
): Promise<DocumentResult<{ item: ChecklistItemView; caseId: string; changed: boolean }>> {
  if (!ObjectId.isValid(itemId)) return { ok: false, reason: 'not_found' }
  await ensureIndexes()
  const db = await getDb()
  const item = (await db
    .collection<ChecklistItemDoc>(CASE_CHECKLIST_COLLECTION)
    .findOne({ _id: new ObjectId(itemId) })) as WithId<ChecklistItemDoc> | null
  if (!item) return { ok: false, reason: 'not_found' }
  const caseDoc = await findCaseDoc(item.caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }

  if (patch.status !== undefined && !canTransitionChecklistStatus(item.status, patch.status)) {
    return { ok: false, reason: 'invalid_transition' }
  }

  const nextTitle = patch.title !== undefined ? patch.title : item.title
  const nextDocType = patch.docType !== undefined ? patch.docType : item.docType
  const nextRequired = patch.required !== undefined ? patch.required : item.required
  const nextDueDate = patch.dueDate !== undefined ? patch.dueDate : item.dueDate
  const nextStatus = patch.status !== undefined ? patch.status : item.status
  const nextNote = patch.note !== undefined ? patch.note : item.note
  const statusChanged = nextStatus !== item.status
  let reviewerId = item.reviewerId
  let reviewedAt = item.reviewedAt
  const history = [...item.history]
  if (statusChanged) {
    reviewerId = actor.id
    reviewedAt = now
    history.push({
      action: historyActionForStatus(item.status, nextStatus),
      actorId: actor.id,
      actorRole: actor.role,
      at: now,
      detail: nextStatus,
    })
  }
  const changed =
    nextTitle !== item.title ||
    nextDocType !== item.docType ||
    nextRequired !== item.required ||
    (nextDueDate ?? null) !== (item.dueDate ?? null) ||
    nextStatus !== item.status ||
    (nextNote ?? null) !== (item.note ?? null)
  if (changed) {
    await db.collection<ChecklistItemDoc>(CASE_CHECKLIST_COLLECTION).updateOne(
      { _id: item._id },
      {
        $set: {
          title: nextTitle,
          docType: nextDocType,
          required: nextRequired,
          dueDate: nextDueDate,
          status: nextStatus,
          note: nextNote,
          reviewerId,
          reviewedAt,
          history,
          updatedAt: now,
        },
      },
    )
  }
  const updated = {
    ...item,
    title: nextTitle,
    docType: nextDocType,
    required: nextRequired,
    dueDate: nextDueDate,
    status: nextStatus,
    note: nextNote,
    reviewerId,
    reviewedAt,
    history,
    updatedAt: changed ? now : item.updatedAt,
  }
  const files = await loadItemFiles(db, item._id.toHexString())
  return {
    ok: true,
    item: toItemView(updated, files, true),
    caseId: caseDoc._id.toHexString(),
    changed,
  }
}

export async function deleteChecklistItem(
  actor: CaseAccessInput,
  itemId: string,
): Promise<DocumentResult<{ itemId: string; caseId: string; removedFiles: number }>> {
  if (!ObjectId.isValid(itemId)) return { ok: false, reason: 'not_found' }
  await ensureIndexes()
  const db = await getDb()
  const item = await db
    .collection<ChecklistItemDoc>(CASE_CHECKLIST_COLLECTION)
    .findOne({ _id: new ObjectId(itemId) })
  if (!item) return { ok: false, reason: 'not_found' }
  const caseDoc = await findCaseDoc(String(item.caseId))
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }
  const removedFilesResult = await db
    .collection(CASE_DOCUMENTS_COLLECTION)
    .deleteMany({ checklistItemId: itemId })
  await db.collection(CASE_CHECKLIST_COLLECTION).deleteOne({ _id: item._id })
  return {
    ok: true,
    itemId,
    caseId: caseDoc._id.toHexString(),
    removedFiles: removedFilesResult.deletedCount ?? 0,
  }
}

export async function uploadCaseDocument(
  actor: CaseAccessInput,
  caseId: string,
  file: File,
  meta: UploadCaseDocumentMeta,
  now: Date = new Date(),
): Promise<DocumentResult<{ file: CaseDocumentFileMeta; itemId: string | null }>> {
  const caseDoc = await findCaseDoc(caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  const canManage = canManageCase(access) && caseDoc.status !== 'revoked'
  const canUpload = access === 'client' || canManage
  if (!canUpload) return { ok: false, reason: 'forbidden' }

  if (!(file instanceof File) || file.size === 0) return { ok: false, reason: 'empty' }
  if (file.size > MAX_CASE_DOCUMENT_BYTES) return { ok: false, reason: 'too_large' }
  const data = Buffer.from(await file.arrayBuffer())
  if (data.length === 0) return { ok: false, reason: 'empty' }
  if (data.length > MAX_CASE_DOCUMENT_BYTES) return { ok: false, reason: 'too_large' }
  const contentType = sniffCaseDocumentType(data)
  if (!contentType) return { ok: false, reason: 'unsupported' }

  await ensureIndexes()
  const db = await getDb()
  const caseKey = caseDoc._id.toHexString()

  let item: WithId<ChecklistItemDoc> | null = null
  if (meta.checklistItemId) {
    if (!ObjectId.isValid(meta.checklistItemId)) return { ok: false, reason: 'item_not_found' }
    item = (await db
      .collection<ChecklistItemDoc>(CASE_CHECKLIST_COLLECTION)
      .findOne({
        _id: new ObjectId(meta.checklistItemId),
        caseId: caseKey,
      })) as WithId<ChecklistItemDoc> | null
    if (!item) return { ok: false, reason: 'item_not_found' }
    if (nextChecklistStatusAfterUpload(item.status) === null) {
      return { ok: false, reason: 'invalid_status' }
    }
  }

  if (item) {
    const itemFileCount = await db
      .collection(CASE_DOCUMENTS_COLLECTION)
      .countDocuments({ checklistItemId: item._id.toHexString() })
    if (itemFileCount >= MAX_FILES_PER_ITEM) return { ok: false, reason: 'file_limit' }
  }
  const caseFileCount = await db
    .collection(CASE_DOCUMENTS_COLLECTION)
    .countDocuments({ caseId: caseKey })
  if (caseFileCount >= MAX_FILES_PER_CASE) return { ok: false, reason: 'case_limit' }
  const totals = await db
    .collection<CaseDocumentFileDoc>(CASE_DOCUMENTS_COLLECTION)
    .aggregate<{ total: number }>([
      { $match: { caseId: caseKey } },
      { $group: { _id: null, total: { $sum: '$size' } } },
    ])
    .toArray()
  const totalBytes = totals[0]?.total ?? 0
  if (totalBytes + data.length > MAX_CASE_TOTAL_BYTES) {
    return { ok: false, reason: 'case_quota' }
  }

  const doc: CaseDocumentFileDoc = {
    caseId: caseKey,
    clientUserId: caseDoc.clientUserId,
    checklistItemId: item ? item._id.toHexString() : null,
    docType: item ? item.docType : (meta.docType ?? 'other'),
    title: item ? item.title : (meta.title ?? defaultDocumentTitle(file.name)),
    filename: cleanCaseDocumentFilename(file.name),
    contentType,
    size: data.length,
    data,
    uploadedBy: actor.id,
    uploadedByRole: actor.role,
    uploadedAt: now,
  }
  const inserted = await db
    .collection<CaseDocumentFileDoc>(CASE_DOCUMENTS_COLLECTION)
    .insertOne(doc)

  let itemId: string | null = null
  if (item) {
    const nextStatus = nextChecklistStatusAfterUpload(item.status)
    if (nextStatus) {
      itemId = item._id.toHexString()
      await db.collection<ChecklistItemDoc>(CASE_CHECKLIST_COLLECTION).updateOne(
        { _id: item._id },
        {
          $set: { status: nextStatus, updatedAt: now },
          $push: {
            history: {
              action: 'uploaded' as const,
              actorId: actor.id,
              actorRole: actor.role,
              at: now,
              detail: nextStatus,
            },
          },
        },
      )
    }
  }

  return {
    ok: true,
    itemId,
    file: toFileMeta({ ...doc, _id: inserted.insertedId }, actor, canManage, access),
  }
}

/** Reads bytes stored as a Buffer, Uint8Array or BSON Binary. */
function binaryToBuffer(value: unknown): Buffer {
  if (Buffer.isBuffer(value)) return value
  if (value instanceof Uint8Array) return Buffer.from(value)
  if (value && typeof value === 'object' && 'buffer' in value) {
    const inner = (value as { buffer?: unknown }).buffer
    if (Buffer.isBuffer(inner)) return inner
    if (inner instanceof Uint8Array) return Buffer.from(inner)
  }
  return Buffer.alloc(0)
}

export async function getCaseDocumentFile(
  actor: CaseAccessInput,
  fileId: string,
): Promise<{
  data: Buffer
  filename: string
  contentType: CaseDocumentContentType
  size: number
} | null> {
  if (!ObjectId.isValid(fileId)) return null
  await ensureIndexes()
  const db = await getDb()
  const file = await db
    .collection<CaseDocumentFileDoc>(CASE_DOCUMENTS_COLLECTION)
    .findOne({ _id: new ObjectId(fileId) })
  if (!file) return null
  const caseDoc = await findCaseDoc(String(file.caseId ?? ''))
  if (!caseDoc) return null
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return null
  return {
    data: binaryToBuffer(file.data),
    filename: file.filename,
    contentType: file.contentType,
    size: file.size,
  }
}

export async function deleteCaseDocumentFile(
  actor: CaseAccessInput,
  fileId: string,
  now: Date = new Date(),
): Promise<DocumentResult<{ fileId: string; caseId: string; checklistItemId: string | null }>> {
  if (!ObjectId.isValid(fileId)) return { ok: false, reason: 'not_found' }
  await ensureIndexes()
  const db = await getDb()
  const file = await db
    .collection<CaseDocumentFileDoc>(CASE_DOCUMENTS_COLLECTION)
    .findOne({ _id: new ObjectId(fileId) })
  if (!file) return { ok: false, reason: 'not_found' }
  const caseDoc = await findCaseDoc(String(file.caseId ?? ''))
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  const canManage = canManageCase(access) && caseDoc.status !== 'revoked'
  const allowed =
    access === 'client' || canManage || (access !== 'none' && file.uploadedBy === actor.id)
  if (!allowed) return { ok: false, reason: 'forbidden' }

  const result = await db
    .collection<CaseDocumentFileDoc>(CASE_DOCUMENTS_COLLECTION)
    .deleteOne({ _id: file._id })
  if (result.deletedCount !== 1) return { ok: false, reason: 'not_found' }

  const itemId = file.checklistItemId
  if (itemId && ObjectId.isValid(itemId)) {
    const item = await db
      .collection<ChecklistItemDoc>(CASE_CHECKLIST_COLLECTION)
      .findOne({ _id: new ObjectId(itemId) })
    if (item && item.status === 'received') {
      const remaining = await db
        .collection(CASE_DOCUMENTS_COLLECTION)
        .countDocuments({ checklistItemId: itemId })
      if (remaining === 0) {
        await db.collection<ChecklistItemDoc>(CASE_CHECKLIST_COLLECTION).updateOne(
          { _id: item._id },
          {
            $set: { status: 'requested', updatedAt: now },
            $push: {
              history: {
                action: 'fileRemoved' as const,
                actorId: actor.id,
                actorRole: actor.role,
                at: now,
                detail: 'requested',
              },
            },
          },
        )
      }
    }
  }

  return {
    ok: true,
    fileId,
    caseId: caseDoc._id.toHexString(),
    checklistItemId: file.checklistItemId,
  }
}

function toLibraryView(doc: WithId<DocumentLibraryDoc>): DocumentLibraryItemView {
  return {
    id: doc._id.toHexString(),
    title: doc.title,
    publisher: doc.publisher,
    url: doc.url,
    language: doc.language,
    versionLabel: doc.versionLabel,
    effectiveDate: doc.effectiveDate,
    reviewedAt: doc.reviewedAt,
    updatedAt: doc.updatedAt,
  }
}

export async function listDocumentLibrary(): Promise<DocumentLibraryItemView[]> {
  await ensureIndexes()
  const db = await getDb()
  const docs = (await db
    .collection<DocumentLibraryDoc>(DOCUMENT_LIBRARY_COLLECTION)
    .find({})
    .sort({ updatedAt: -1, _id: -1 })
    .limit(MAX_LIBRARY_ITEMS)
    .toArray()) as WithId<DocumentLibraryDoc>[]
  return docs.map(toLibraryView)
}

export async function createDocumentLibraryItem(
  actor: CaseAccessInput,
  input: DocumentLibraryInput,
  now: Date = new Date(),
): Promise<DocumentResult<{ item: DocumentLibraryItemView }>> {
  if (!roleSatisfies(actor.role, 'admin')) return { ok: false, reason: 'forbidden' }
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<DocumentLibraryDoc>(DOCUMENT_LIBRARY_COLLECTION)
  const count = await collection.countDocuments({})
  if (count >= MAX_LIBRARY_ITEMS) return { ok: false, reason: 'invalid' }
  const doc: DocumentLibraryDoc = {
    title: input.title,
    publisher: input.publisher,
    url: input.url,
    language: input.language,
    versionLabel: input.versionLabel ?? null,
    effectiveDate: input.effectiveDate ?? null,
    reviewedAt: now,
    updatedBy: actor.id,
    createdAt: now,
    updatedAt: now,
  }
  const inserted = await collection.insertOne(doc)
  return { ok: true, item: toLibraryView({ ...doc, _id: inserted.insertedId }) }
}

export async function updateDocumentLibraryItem(
  actor: CaseAccessInput,
  itemId: string,
  input: DocumentLibraryInput,
  now: Date = new Date(),
): Promise<DocumentResult<{ item: DocumentLibraryItemView }>> {
  if (!roleSatisfies(actor.role, 'admin')) return { ok: false, reason: 'forbidden' }
  if (!ObjectId.isValid(itemId)) return { ok: false, reason: 'not_found' }
  await ensureIndexes()
  const db = await getDb()
  const result = await db
    .collection<DocumentLibraryDoc>(DOCUMENT_LIBRARY_COLLECTION)
    .findOneAndUpdate(
      { _id: new ObjectId(itemId) },
      {
        $set: {
          title: input.title,
          publisher: input.publisher,
          url: input.url,
          language: input.language,
          versionLabel: input.versionLabel ?? null,
          effectiveDate: input.effectiveDate ?? null,
          reviewedAt: now,
          updatedBy: actor.id,
          updatedAt: now,
        },
      },
      { returnDocument: 'after' },
    )
  if (!result) return { ok: false, reason: 'not_found' }
  return { ok: true, item: toLibraryView(result) }
}

export async function deleteDocumentLibraryItem(
  actor: CaseAccessInput,
  itemId: string,
): Promise<DocumentResult<{ itemId: string }>> {
  if (!roleSatisfies(actor.role, 'admin')) return { ok: false, reason: 'forbidden' }
  if (!ObjectId.isValid(itemId)) return { ok: false, reason: 'not_found' }
  await ensureIndexes()
  const db = await getDb()
  const result = await db
    .collection<DocumentLibraryDoc>(DOCUMENT_LIBRARY_COLLECTION)
    .deleteOne({ _id: new ObjectId(itemId) })
  if (result.deletedCount !== 1) return { ok: false, reason: 'not_found' }
  return { ok: true, itemId }
}

/** Removes checklist items and files that belong to a case being deleted. */
export async function deleteDocumentsForCases(db: Db, caseIds: string[]): Promise<number> {
  if (caseIds.length === 0) return 0
  const files = await db
    .collection(CASE_DOCUMENTS_COLLECTION)
    .deleteMany({ caseId: { $in: caseIds } })
  const items = await db
    .collection(CASE_CHECKLIST_COLLECTION)
    .deleteMany({ caseId: { $in: caseIds } })
  return (files.deletedCount ?? 0) + (items.deletedCount ?? 0)
}

/** Removes every checklist item and file where the deleted account is the client. */
export async function deleteDocumentsForClient(db: Db, clientUserId: string): Promise<number> {
  const files = await db.collection(CASE_DOCUMENTS_COLLECTION).deleteMany({ clientUserId })
  const items = await db.collection(CASE_CHECKLIST_COLLECTION).deleteMany({ clientUserId })
  return (files.deletedCount ?? 0) + (items.deletedCount ?? 0)
}

export { CASE_CHECKLIST_COLLECTION, CASE_DOCUMENTS_COLLECTION }
