import { ObjectId, type Db, type WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { findSavedMix } from '../mixes/repo'
import {
  CASE_CHECKLIST_COLLECTION,
  DOCUMENT_LIBRARY_COLLECTION,
  type ChecklistStatus,
} from './documentsSchema'
import {
  BANK_LETTER_TEMPLATE_ID,
  BANK_LETTER_TEMPLATE_VERSION,
  CASE_BANK_LETTERS_COLLECTION,
  CASE_SUBMISSION_EVENTS_COLLECTION,
  MAX_LETTERS_PER_CASE,
  MAX_SUBMISSION_EVENTS_PER_CASE,
  buildBankLetterSnapshot,
  computeMissingLetterFields,
  parseSubmittedDate,
  sha256Hex,
  snapshotHashOf,
  toDateOnlyString,
  type BankLetterDoc,
  type BankLetterLocale,
  type BankLetterOfficialLink,
  type BankLetterSnapshot,
  type BankLetterStatus,
  type CreateBankLetterInput,
  type CreateSubmissionEventInput,
  type LetterHistoryAction,
  type LetterHistoryEntry,
  type MissingFieldToken,
  type SubmissionChannel,
  type SubmissionEventDoc,
  type UpdateBankLetterInput,
  type ApproveBankLetterInput,
} from './lettersSchema'
import {
  buildDefaultLetterContent,
  packageFilename,
  renderBankLetterHtml,
  renderBankPackageHtml,
} from './letterHtml'
import {
  ADVISOR_CASES_COLLECTION,
  caseAccessRole,
  canManageCase,
  canViewCase,
  type CaseAccessInput,
  type CaseAccessRole,
  type CaseStatus,
} from './schema'
import { findCrmUserById } from './repo'

/**
 * Server-side Mongo access for Step 39 bank letters, package export and the
 * advisor-reported submission log.
 *
 * Every read and write reloads the letter's or event's case and recomputes
 * access from the stored case record, so revocation, reassignment and
 * collaborator removal apply on the next request. Exports render only from
 * the stored approved letter and its frozen snapshot, never from live data.
 */

interface CaseDoc {
  _id: ObjectId
  clientUserId: string
  mixId: string
  assignedAdvisorId: string | null
  collaborators: string[]
  status: CaseStatus
}

interface ChecklistDoc {
  status: ChecklistStatus
  required: boolean
}

interface LibraryDoc {
  _id: ObjectId
  title: string
  url: string
}

export interface BankLetterView {
  id: string
  caseId: string
  templateId: string
  templateVersion: string
  locale: BankLetterLocale
  recipient: string
  subject: string
  body: string
  officialLink: BankLetterOfficialLink | null
  snapshot: BankLetterSnapshot
  missingFields: MissingFieldToken[]
  status: BankLetterStatus
  approvedBy: string | null
  approvedAt: Date | null
  approvedTemplateVersion: string | null
  snapshotHash: string | null
  contentHash: string | null
  createdBy: string
  createdAt: Date
  updatedAt: Date
  history: LetterHistoryEntry[]
  canManage: boolean
  canExport: boolean
  previewHtml: string
}

export interface CaseBankLettersView {
  letters: BankLetterView[]
  access: CaseAccessRole
  canManage: boolean
}

export type LetterFailure =
  | 'not_found'
  | 'forbidden'
  | 'letter_limit'
  | 'invalid'
  | 'invalid_transition'
  | 'acknowledge_required'
  | 'link_not_found'
  | 'not_approved'
  | 'event_limit'

export type LetterResult<T> = ({ ok: true } & T) | { ok: false; reason: LetterFailure }

export interface SubmissionEventView {
  id: string
  caseId: string
  letterId: string | null
  channel: SubmissionChannel
  submittedAt: string
  reference: string | null
  note: string | null
  recordedBy: string
  source: 'advisor_reported'
  createdAt: Date
}

export interface CaseSubmissionEventsView {
  events: SubmissionEventView[]
  access: CaseAccessRole
  canManage: boolean
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        await db.collection<BankLetterDoc>(CASE_BANK_LETTERS_COLLECTION).createIndexes([
          { key: { caseId: 1, createdAt: -1 } },
          { key: { clientUserId: 1 } },
        ])
        await db.collection<SubmissionEventDoc>(CASE_SUBMISSION_EVENTS_COLLECTION).createIndexes([
          { key: { caseId: 1, submittedAt: -1 } },
          { key: { clientUserId: 1 } },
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

function historyRole(actor: CaseAccessInput): 'advisor' | 'admin' {
  return actor.role === 'admin' ? 'admin' : 'advisor'
}

/** Drafts are visible only to the assigned advisor and admins. */
function canSeeAllLetters(access: CaseAccessRole): boolean {
  return access === 'admin' || access === 'assignedAdvisor'
}

/** The submission log is an advisor-side record, not visible to clients. */
function canViewSubmissionLog(access: CaseAccessRole): boolean {
  return access === 'admin' || access === 'assignedAdvisor' || access === 'collaborator'
}

async function findCaseDoc(caseId: string): Promise<WithId<CaseDoc> | null> {
  if (!ObjectId.isValid(caseId)) return null
  await ensureIndexes()
  const db = await getDb()
  return db
    .collection<CaseDoc>(ADVISOR_CASES_COLLECTION)
    .findOne({ _id: new ObjectId(caseId) }) as Promise<WithId<CaseDoc> | null>
}

async function findLetterDoc(id: string): Promise<WithId<BankLetterDoc> | null> {
  if (!ObjectId.isValid(id)) return null
  await ensureIndexes()
  const db = await getDb()
  return db
    .collection<BankLetterDoc>(CASE_BANK_LETTERS_COLLECTION)
    .findOne({ _id: new ObjectId(id) }) as Promise<WithId<BankLetterDoc> | null>
}

async function resolveOfficialLink(id: string | null | undefined): Promise<
  { ok: true; link: BankLetterOfficialLink | null } | { ok: false; reason: 'link_not_found' }
> {
  if (id == null) return { ok: true, link: null }
  if (!ObjectId.isValid(id)) return { ok: false, reason: 'link_not_found' }
  const db = await getDb()
  const doc = (await db
    .collection<LibraryDoc>(DOCUMENT_LIBRARY_COLLECTION)
    .findOne({ _id: new ObjectId(id) })) as WithId<LibraryDoc> | null
  if (!doc) return { ok: false, reason: 'link_not_found' }
  return {
    ok: true,
    link: { id: doc._id.toHexString(), title: doc.title, url: doc.url },
  }
}

async function captureSnapshot(
  caseDoc: WithId<CaseDoc>,
  now: Date,
): Promise<BankLetterSnapshot> {
  const db = await getDb()
  const [client, mix, checklist] = await Promise.all([
    findCrmUserById(caseDoc.clientUserId),
    findSavedMix(caseDoc.clientUserId, caseDoc.mixId),
    db
      .collection<ChecklistDoc>(CASE_CHECKLIST_COLLECTION)
      .find({ caseId: caseDoc._id.toHexString() }, { projection: { status: 1, required: 1 } })
      .limit(100)
      .toArray(),
  ])
  return buildBankLetterSnapshot({
    capturedAt: now,
    clientName: client?.name ?? null,
    mix,
    checklist: checklist.map((item) => ({ status: item.status, required: item.required })),
  })
}

function letterTemplateVersionForRender(doc: BankLetterDoc): string {
  return doc.status === 'approved'
    ? (doc.approvedTemplateVersion ?? doc.templateVersion)
    : doc.templateVersion
}

function renderPreview(doc: BankLetterDoc): string {
  return renderBankLetterHtml({
    recipient: doc.recipient,
    subject: doc.subject,
    body: doc.body,
    locale: doc.locale,
    snapshot: doc.snapshot,
    templateVersion: letterTemplateVersionForRender(doc),
    approvedAt: doc.approvedAt ? doc.approvedAt.toISOString() : null,
  })
}

function toLetterView(
  doc: WithId<BankLetterDoc>,
  canManage: boolean,
): BankLetterView {
  return {
    id: doc._id.toHexString(),
    caseId: doc.caseId,
    templateId: doc.templateId,
    templateVersion: doc.templateVersion,
    locale: doc.locale,
    recipient: doc.recipient,
    subject: doc.subject,
    body: doc.body,
    officialLink: doc.officialLink,
    snapshot: doc.snapshot,
    missingFields: doc.missingFields,
    status: doc.status,
    approvedBy: doc.approvedBy,
    approvedAt: doc.approvedAt,
    approvedTemplateVersion: doc.approvedTemplateVersion,
    snapshotHash: doc.snapshotHash,
    contentHash: doc.contentHash,
    createdBy: doc.createdBy,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    history: doc.history.map((entry) => ({ ...entry })),
    canManage,
    canExport: doc.status === 'approved',
    previewHtml: renderPreview(doc),
  }
}

function toEventView(doc: WithId<SubmissionEventDoc>): SubmissionEventView {
  return {
    id: doc._id.toHexString(),
    caseId: doc.caseId,
    letterId: doc.letterId,
    channel: doc.channel,
    submittedAt: toDateOnlyString(doc.submittedAt),
    reference: doc.reference,
    note: doc.note,
    recordedBy: doc.recordedBy,
    source: 'advisor_reported',
    createdAt: doc.createdAt,
  }
}

function historyEntry(
  actor: CaseAccessInput,
  action: LetterHistoryAction,
  at: Date,
  detail: string | null = null,
): LetterHistoryEntry {
  return {
    action,
    actorId: actor.id,
    actorRole: historyRole(actor),
    at,
    detail,
  }
}

export async function listCaseBankLetters(
  actor: CaseAccessInput,
  caseId: string,
): Promise<CaseBankLettersView | null> {
  const caseDoc = await findCaseDoc(caseId)
  if (!caseDoc) return null
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return null
  await ensureIndexes()
  const db = await getDb()
  const canManage = canManageCase(access) && caseDoc.status !== 'revoked'
  const showDrafts = canSeeAllLetters(access)
  const filter: Record<string, unknown> = { caseId: caseDoc._id.toHexString() }
  if (!showDrafts) filter.status = 'approved'
  const docs = (await db
    .collection<BankLetterDoc>(CASE_BANK_LETTERS_COLLECTION)
    .find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(MAX_LETTERS_PER_CASE)
    .toArray()) as WithId<BankLetterDoc>[]
  return {
    letters: docs.map((doc) => toLetterView(doc, canManage)),
    access,
    canManage,
  }
}

export async function createBankLetter(
  actor: CaseAccessInput,
  caseId: string,
  input: CreateBankLetterInput,
  now: Date = new Date(),
): Promise<LetterResult<{ letter: BankLetterView; caseId: string }>> {
  const caseDoc = await findCaseDoc(caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }
  await ensureIndexes()
  const db = await getDb()
  const letterCaseId = caseDoc._id.toHexString()
  const count = await db
    .collection<BankLetterDoc>(CASE_BANK_LETTERS_COLLECTION)
    .countDocuments({ caseId: letterCaseId })
  if (count >= MAX_LETTERS_PER_CASE) return { ok: false, reason: 'letter_limit' }

  const linkResult = await resolveOfficialLink(input.officialLinkId)
  if (!linkResult.ok) return linkResult

  const snapshot = await captureSnapshot(caseDoc, now)
  const missingFields = computeMissingLetterFields(snapshot)
  const content = buildDefaultLetterContent(snapshot, input.locale)

  const doc: BankLetterDoc = {
    caseId: letterCaseId,
    clientUserId: caseDoc.clientUserId,
    templateId: BANK_LETTER_TEMPLATE_ID,
    templateVersion: BANK_LETTER_TEMPLATE_VERSION,
    locale: input.locale,
    recipient: '',
    subject: content.subject,
    body: content.body,
    officialLink: linkResult.link,
    snapshot,
    missingFields,
    status: 'draft',
    approvedBy: null,
    approvedAt: null,
    approvedTemplateVersion: null,
    snapshotHash: null,
    contentHash: null,
    createdBy: actor.id,
    createdAt: now,
    updatedAt: now,
    history: [historyEntry(actor, 'created', now)],
  }
  const result = await db
    .collection<BankLetterDoc>(CASE_BANK_LETTERS_COLLECTION)
    .insertOne(doc)
  return {
    ok: true,
    caseId: letterCaseId,
    letter: toLetterView({ ...doc, _id: result.insertedId }, true),
  }
}

export async function updateBankLetter(
  actor: CaseAccessInput,
  id: string,
  input: UpdateBankLetterInput,
  now: Date = new Date(),
): Promise<
  LetterResult<{ letter: BankLetterView; caseId: string; changed: boolean; reopened: boolean }>
> {
  const doc = await findLetterDoc(id)
  if (!doc) return { ok: false, reason: 'not_found' }
  const caseDoc = await findCaseDoc(doc.caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }

  let nextOfficialLink = doc.officialLink
  if (input.officialLinkId !== undefined) {
    const linkResult = await resolveOfficialLink(input.officialLinkId)
    if (!linkResult.ok) return linkResult
    nextOfficialLink = linkResult.link
  }

  const nextRecipient = input.recipient !== undefined ? input.recipient : doc.recipient
  const nextSubject = input.subject !== undefined ? input.subject : doc.subject
  const nextBody = input.body !== undefined ? input.body : doc.body
  const linkChanged =
    (nextOfficialLink?.id ?? null) !== (doc.officialLink?.id ?? null) ||
    (nextOfficialLink?.title ?? null) !== (doc.officialLink?.title ?? null) ||
    (nextOfficialLink?.url ?? null) !== (doc.officialLink?.url ?? null)
  const changed =
    nextRecipient !== doc.recipient ||
    nextSubject !== doc.subject ||
    nextBody !== doc.body ||
    linkChanged

  if (!changed) {
    return { ok: true, caseId: doc.caseId, letter: toLetterView(doc, true), changed: false, reopened: false }
  }

  const wasApproved = doc.status === 'approved'
  const history = [...doc.history, historyEntry(actor, 'edited', now)]
  if (wasApproved) {
    history.push(historyEntry(actor, 'reopened', now))
  }
  const next: BankLetterDoc = {
    ...doc,
    recipient: nextRecipient,
    subject: nextSubject,
    body: nextBody,
    officialLink: nextOfficialLink,
    status: 'draft',
    approvedBy: null,
    approvedAt: null,
    approvedTemplateVersion: null,
    snapshotHash: null,
    contentHash: null,
    updatedAt: now,
    history,
  }
  const db = await getDb()
  await db
    .collection<BankLetterDoc>(CASE_BANK_LETTERS_COLLECTION)
    .updateOne(
      { _id: doc._id },
      {
        $set: {
          recipient: next.recipient,
          subject: next.subject,
          body: next.body,
          officialLink: next.officialLink,
          status: next.status,
          approvedBy: next.approvedBy,
          approvedAt: next.approvedAt,
          approvedTemplateVersion: next.approvedTemplateVersion,
          snapshotHash: next.snapshotHash,
          contentHash: next.contentHash,
          updatedAt: next.updatedAt,
          history: next.history,
        },
      },
    )
  return {
    ok: true,
    caseId: doc.caseId,
    letter: toLetterView({ ...doc, ...next, _id: doc._id }, true),
    changed: true,
    reopened: wasApproved,
  }
}

export async function regenerateBankLetter(
  actor: CaseAccessInput,
  id: string,
  now: Date = new Date(),
): Promise<LetterResult<{ letter: BankLetterView; caseId: string; missingCount: number }>> {
  const doc = await findLetterDoc(id)
  if (!doc) return { ok: false, reason: 'not_found' }
  const caseDoc = await findCaseDoc(doc.caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }
  if (doc.status !== 'draft') return { ok: false, reason: 'invalid_transition' }

  const snapshot = await captureSnapshot(caseDoc, now)
  const missingFields = computeMissingLetterFields(snapshot)
  const content = buildDefaultLetterContent(snapshot, doc.locale)
  const next: BankLetterDoc = {
    ...doc,
    subject: content.subject,
    body: content.body,
    snapshot,
    missingFields,
    updatedAt: now,
    history: [...doc.history, historyEntry(actor, 'regenerated', now)],
  }
  const db = await getDb()
  await db
    .collection<BankLetterDoc>(CASE_BANK_LETTERS_COLLECTION)
    .updateOne(
      { _id: doc._id },
      {
        $set: {
          subject: next.subject,
          body: next.body,
          snapshot: next.snapshot,
          missingFields: next.missingFields,
          updatedAt: next.updatedAt,
          history: next.history,
        },
      },
    )
  return {
    ok: true,
    caseId: doc.caseId,
    missingCount: missingFields.length,
    letter: toLetterView({ ...doc, ...next, _id: doc._id }, true),
  }
}

export async function approveBankLetter(
  actor: CaseAccessInput,
  id: string,
  input: ApproveBankLetterInput,
  now: Date = new Date(),
): Promise<
  LetterResult<{
    letter: BankLetterView
    caseId: string
    missingCount: number
    acknowledgeMissing: boolean
  }>
> {
  const doc = await findLetterDoc(id)
  if (!doc) return { ok: false, reason: 'not_found' }
  const caseDoc = await findCaseDoc(doc.caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }
  if (doc.status !== 'draft') return { ok: false, reason: 'invalid_transition' }

  const missingCount = doc.missingFields.length
  const acknowledgeMissing = input.acknowledgeMissing === true
  if (missingCount > 0 && !acknowledgeMissing) {
    return { ok: false, reason: 'acknowledge_required' }
  }

  const snapshotHash = snapshotHashOf(doc.snapshot)
  const contentHash = sha256Hex(
    renderBankLetterHtml({
      recipient: doc.recipient,
      subject: doc.subject,
      body: doc.body,
      locale: doc.locale,
      snapshot: doc.snapshot,
      templateVersion: doc.templateVersion,
      approvedAt: now.toISOString(),
    }),
  )
  const next: BankLetterDoc = {
    ...doc,
    status: 'approved',
    approvedBy: actor.id,
    approvedAt: now,
    approvedTemplateVersion: doc.templateVersion,
    snapshotHash,
    contentHash,
    updatedAt: now,
    history: [
      ...doc.history,
      historyEntry(actor, 'approved', now, missingCount > 0 ? 'acknowledged_missing' : null),
    ],
  }
  const db = await getDb()
  await db
    .collection<BankLetterDoc>(CASE_BANK_LETTERS_COLLECTION)
    .updateOne(
      { _id: doc._id },
      {
        $set: {
          status: next.status,
          approvedBy: next.approvedBy,
          approvedAt: next.approvedAt,
          approvedTemplateVersion: next.approvedTemplateVersion,
          snapshotHash: next.snapshotHash,
          contentHash: next.contentHash,
          updatedAt: next.updatedAt,
          history: next.history,
        },
      },
    )
  return {
    ok: true,
    caseId: doc.caseId,
    missingCount,
    acknowledgeMissing,
    letter: toLetterView({ ...doc, ...next, _id: doc._id }, true),
  }
}

export async function deleteBankLetter(
  actor: CaseAccessInput,
  id: string,
): Promise<LetterResult<{ letterId: string; caseId: string; status: BankLetterStatus }>> {
  const doc = await findLetterDoc(id)
  if (!doc) return { ok: false, reason: 'not_found' }
  const caseDoc = await findCaseDoc(doc.caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }
  const db = await getDb()
  await db.collection<BankLetterDoc>(CASE_BANK_LETTERS_COLLECTION).deleteOne({ _id: doc._id })
  return {
    ok: true,
    letterId: doc._id.toHexString(),
    caseId: doc.caseId,
    status: doc.status,
  }
}

export async function getBankLetterForExport(
  actor: CaseAccessInput,
  id: string,
): Promise<
  LetterResult<{
    letterId: string
    caseId: string
    filename: string
    html: string
    locale: BankLetterLocale
    status: BankLetterStatus
    templateVersion: string
  }>
> {
  const doc = await findLetterDoc(id)
  if (!doc) return { ok: false, reason: 'not_found' }
  const caseDoc = await findCaseDoc(doc.caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (doc.status !== 'approved') {
    if (!canSeeAllLetters(access)) return { ok: false, reason: 'not_found' }
    return { ok: false, reason: 'not_approved' }
  }

  const templateVersion = letterTemplateVersionForRender(doc)
  const html = renderBankPackageHtml({
    recipient: doc.recipient,
    subject: doc.subject,
    body: doc.body,
    locale: doc.locale,
    snapshot: doc.snapshot,
    templateVersion,
    approvedAt: doc.approvedAt ? doc.approvedAt.toISOString() : null,
    snapshotHash: doc.snapshotHash,
    contentHash: doc.contentHash,
    officialLink: doc.officialLink,
  })
  return {
    ok: true,
    letterId: doc._id.toHexString(),
    caseId: doc.caseId,
    filename: packageFilename(doc._id.toHexString()),
    html,
    locale: doc.locale,
    status: doc.status,
    templateVersion,
  }
}

export async function listSubmissionEvents(
  actor: CaseAccessInput,
  caseId: string,
): Promise<CaseSubmissionEventsView | null> {
  const caseDoc = await findCaseDoc(caseId)
  if (!caseDoc) return null
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewSubmissionLog(access)) return null
  await ensureIndexes()
  const db = await getDb()
  const docs = (await db
    .collection<SubmissionEventDoc>(CASE_SUBMISSION_EVENTS_COLLECTION)
    .find({ caseId: caseDoc._id.toHexString() })
    .sort({ submittedAt: -1, createdAt: -1, _id: -1 })
    .limit(MAX_SUBMISSION_EVENTS_PER_CASE)
    .toArray()) as WithId<SubmissionEventDoc>[]
  const canManage = canManageCase(access) && caseDoc.status !== 'revoked'
  return {
    events: docs.map(toEventView),
    access,
    canManage,
  }
}

export async function createSubmissionEvent(
  actor: CaseAccessInput,
  caseId: string,
  input: CreateSubmissionEventInput,
  now: Date = new Date(),
): Promise<LetterResult<{ event: SubmissionEventView; caseId: string }>> {
  const caseDoc = await findCaseDoc(caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }

  const submittedDate = parseSubmittedDate(input.submittedAt)
  if (!submittedDate) return { ok: false, reason: 'invalid' }
  if (input.submittedAt > toDateOnlyString(now)) return { ok: false, reason: 'invalid' }

  let letterId: string | null = input.letterId ?? null
  if (letterId !== null) {
    const letter = await findLetterDoc(letterId)
    if (!letter || letter.caseId !== caseDoc._id.toHexString() || letter.status !== 'approved') {
      return { ok: false, reason: 'invalid' }
    }
    letterId = letter._id.toHexString()
  }

  await ensureIndexes()
  const db = await getDb()
  const letterCaseId = caseDoc._id.toHexString()
  const count = await db
    .collection<SubmissionEventDoc>(CASE_SUBMISSION_EVENTS_COLLECTION)
    .countDocuments({ caseId: letterCaseId })
  if (count >= MAX_SUBMISSION_EVENTS_PER_CASE) return { ok: false, reason: 'event_limit' }

  const reference = input.reference?.trim() ? input.reference.trim() : null
  const note = input.note?.trim() ? input.note.trim() : null
  const doc: SubmissionEventDoc = {
    caseId: letterCaseId,
    clientUserId: caseDoc.clientUserId,
    letterId,
    channel: input.channel,
    submittedAt: submittedDate,
    reference,
    note,
    recordedBy: actor.id,
    source: 'advisor_reported',
    createdAt: now,
  }
  const result = await db
    .collection<SubmissionEventDoc>(CASE_SUBMISSION_EVENTS_COLLECTION)
    .insertOne(doc)
  return {
    ok: true,
    caseId: letterCaseId,
    event: toEventView({ ...doc, _id: result.insertedId }),
  }
}

export async function deleteSubmissionEvent(
  actor: CaseAccessInput,
  id: string,
): Promise<LetterResult<{ eventId: string; caseId: string; channel: SubmissionChannel }>> {
  if (!ObjectId.isValid(id)) return { ok: false, reason: 'not_found' }
  await ensureIndexes()
  const db = await getDb()
  const doc = (await db
    .collection<SubmissionEventDoc>(CASE_SUBMISSION_EVENTS_COLLECTION)
    .findOne({ _id: new ObjectId(id) })) as WithId<SubmissionEventDoc> | null
  if (!doc) return { ok: false, reason: 'not_found' }
  const caseDoc = await findCaseDoc(doc.caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }
  await db
    .collection<SubmissionEventDoc>(CASE_SUBMISSION_EVENTS_COLLECTION)
    .deleteOne({ _id: doc._id })
  return {
    ok: true,
    eventId: doc._id.toHexString(),
    caseId: doc.caseId,
    channel: doc.channel,
  }
}

export async function deleteBankLettersForCases(db: Db, caseIds: string[]): Promise<number> {
  if (caseIds.length === 0) return 0
  const letters = await db
    .collection(CASE_BANK_LETTERS_COLLECTION)
    .deleteMany({ caseId: { $in: caseIds } })
  const events = await db
    .collection(CASE_SUBMISSION_EVENTS_COLLECTION)
    .deleteMany({ caseId: { $in: caseIds } })
  return (letters.deletedCount ?? 0) + (events.deletedCount ?? 0)
}

export async function deleteBankLettersForClient(db: Db, clientUserId: string): Promise<number> {
  const letters = await db
    .collection(CASE_BANK_LETTERS_COLLECTION)
    .deleteMany({ clientUserId })
  const events = await db
    .collection(CASE_SUBMISSION_EVENTS_COLLECTION)
    .deleteMany({ clientUserId })
  return (letters.deletedCount ?? 0) + (events.deletedCount ?? 0)
}
