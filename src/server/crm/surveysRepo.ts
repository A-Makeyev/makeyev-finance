import { ObjectId, type Db, type WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import type { Role } from '../auth/roles'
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
import {
  DEFAULT_RETENTION_DAYS,
  MAX_SURVEYS_PER_CASE,
  SURVEY_RESPONSES_COLLECTION,
  SURVEYS_COLLECTION,
  aggregateSurveyResponses,
  isResponseActive,
  normalizeQuestions,
  retentionExpiresAt,
  validateSurveyAnswers,
  type CreateSurveyInput,
  type ResponseAttribution,
  type SubmitSurveyResponseInput,
  type SurveyAnswer,
  type SurveyMilestone,
  type SurveyQuestion,
  type SurveyResults,
  type SurveyRetentionDays,
  type SurveyStatus,
  type UpdateSurveyInput,
} from './surveys'

/**
 * Server-side Mongo access for case feedback surveys and responses.
 *
 * Every read and write loads the survey's case and recomputes access from the
 * stored client owner, assigned advisor, collaborators and revoked status.
 * The assigned advisor or an admin manages surveys on a non-revoked case;
 * collaborators read; the client owner sees the survey questions and submits
 * one consenting response while the case is active. Results and attributed
 * responses are never returned to the client role. Retention is enforced on
 * every read (expired rows are filtered out and purged).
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

export interface CaseSurveyDoc {
  _id?: ObjectId
  caseId: string
  clientUserId: string
  createdBy: string
  createdByRole: Role
  title: string
  intro: string | null
  milestone: SurveyMilestone
  retentionDays: SurveyRetentionDays
  questions: SurveyQuestion[]
  status: SurveyStatus
  closedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface SurveyResponseDoc {
  _id?: ObjectId
  surveyId: string
  caseId: string
  clientUserId: string
  consent: true
  consentAt: Date
  attribution: ResponseAttribution
  answers: SurveyAnswer[]
  submittedAt: Date
  expiresAt: Date
}

export interface SurveyView {
  id: string
  caseId: string
  title: string
  intro: string | null
  milestone: SurveyMilestone
  retentionDays: SurveyRetentionDays
  questions: SurveyQuestion[]
  status: SurveyStatus
  closedAt: Date | null
  createdAt: Date
  updatedAt: Date
  /** Active response count for advisor roles; null for the client role. */
  responseCount: number | null
  /** Whether the client already has an active response; null for staff. */
  submitted: boolean | null
  /** Whether the client may answer now; null for staff. */
  canRespond: boolean | null
  canManage: boolean
}

export interface SurveyDetail extends SurveyView {
  /** Aggregated active responses for advisor roles; null for the client role. */
  aggregate: SurveyResults | null
}

export interface SurveyResponseView {
  id: string
  surveyId: string
  attribution: ResponseAttribution
  attributed: boolean
  clientName: string | null
  clientEmail: string | null
  consentAt: Date
  submittedAt: Date
  expiresAt: Date
  answers: SurveyAnswer[]
}

export interface CaseSurveyList {
  surveys: SurveyView[]
  access: CaseAccessRole
  canManage: boolean
}

export type SurveyFailure =
  | 'not_found'
  | 'forbidden'
  | 'survey_limit'
  | 'locked'
  | 'closed'
  | 'already_responded'
  | 'consent_required'
  | 'missing_required'
  | 'invalid_answer'

export type SurveyResult<T> = ({ ok: true } & T) | { ok: false; reason: SurveyFailure }

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        await db.collection<CaseSurveyDoc>(SURVEYS_COLLECTION).createIndexes([
          { key: { caseId: 1, createdAt: -1 } },
          { key: { clientUserId: 1 } },
        ])
        await db.collection<SurveyResponseDoc>(SURVEY_RESPONSES_COLLECTION).createIndexes([
          { key: { surveyId: 1 }, unique: true },
          { key: { caseId: 1 } },
          { key: { clientUserId: 1 } },
          { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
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

async function findSurveyDoc(surveyId: string): Promise<WithId<CaseSurveyDoc> | null> {
  if (!ObjectId.isValid(surveyId)) return null
  await ensureIndexes()
  const db = await getDb()
  return db
    .collection<CaseSurveyDoc>(SURVEYS_COLLECTION)
    .findOne({ _id: new ObjectId(surveyId) }) as Promise<WithId<CaseSurveyDoc> | null>
}

async function findResponseDoc(surveyId: string): Promise<WithId<SurveyResponseDoc> | null> {
  await ensureIndexes()
  const db = await getDb()
  return db
    .collection<SurveyResponseDoc>(SURVEY_RESPONSES_COLLECTION)
    .findOne({ surveyId }) as Promise<WithId<SurveyResponseDoc> | null>
}

/** Deletes every expired response row. Safe to call on any read or submit. */
export async function purgeExpiredResponses(db: Db, now: Date): Promise<number> {
  const result = await db
    .collection(SURVEY_RESPONSES_COLLECTION)
    .deleteMany({ expiresAt: { $lte: now } })
  return result.deletedCount ?? 0
}

async function purgeExpiredNow(now: Date): Promise<void> {
  try {
    const db = await getDb()
    await purgeExpiredResponses(db, now)
  } catch (error) {
    console.error(
      `[surveys] expired response purge failed: ${
        error instanceof Error ? error.name : 'unknown error'
      }`,
    )
  }
}

function toSurveyView(
  doc: WithId<CaseSurveyDoc>,
  options: {
    isClient: boolean
    canManage: boolean
    responseCount: number
    submitted: boolean
    canRespond: boolean
  },
): SurveyView {
  return {
    id: doc._id.toHexString(),
    caseId: doc.caseId,
    title: doc.title,
    intro: doc.intro,
    milestone: doc.milestone,
    retentionDays: doc.retentionDays,
    questions: doc.questions.map((question) => ({
      ...question,
      options: [...question.options],
    })),
    status: doc.status,
    closedAt: doc.closedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    responseCount: options.isClient ? null : options.responseCount,
    submitted: options.isClient ? options.submitted : null,
    canRespond: options.isClient ? options.canRespond : null,
    canManage: options.canManage,
  }
}

function clientCanRespond(
  access: CaseAccessRole,
  caseDoc: CaseDoc,
  survey: CaseSurveyDoc,
  submitted: boolean,
): boolean {
  return access === 'client' && caseDoc.status !== 'revoked' && survey.status === 'open' && !submitted
}

async function activeResponsesForSurveys(
  surveyIds: string[],
  now: Date,
): Promise<Array<WithId<SurveyResponseDoc>>> {
  if (surveyIds.length === 0) return []
  const db = await getDb()
  return (await db
    .collection<SurveyResponseDoc>(SURVEY_RESPONSES_COLLECTION)
    .find({ surveyId: { $in: surveyIds }, expiresAt: { $gt: now } })
    .limit(1000)
    .toArray()) as Array<WithId<SurveyResponseDoc>>
}

export async function listCaseSurveys(
  actor: CaseAccessInput,
  caseId: string,
  now: Date = new Date(),
): Promise<CaseSurveyList | null> {
  const caseDoc = await findCaseDoc(caseId)
  if (!caseDoc) return null
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return null
  await purgeExpiredNow(now)
  const db = await getDb()
  const docs = (await db
    .collection<CaseSurveyDoc>(SURVEYS_COLLECTION)
    .find({ caseId: caseDoc._id.toHexString() })
    .sort({ createdAt: -1, _id: -1 })
    .limit(50)
    .toArray()) as Array<WithId<CaseSurveyDoc>>
  const responses = await activeResponsesForSurveys(
    docs.map((doc) => doc._id.toHexString()),
    now,
  )
  const counts = new Map<string, number>()
  const submittedByClient = new Set<string>()
  for (const response of responses) {
    counts.set(response.surveyId, (counts.get(response.surveyId) ?? 0) + 1)
    if (response.clientUserId === actor.id) submittedByClient.add(response.surveyId)
  }
  const isClient = access === 'client'
  const canManage = canManageCase(access) && caseDoc.status !== 'revoked'
  const surveys = docs.map((doc) => {
    const id = doc._id.toHexString()
    const submitted = submittedByClient.has(id)
    return toSurveyView(doc, {
      isClient,
      canManage: isClient ? false : canManage,
      responseCount: counts.get(id) ?? 0,
      submitted,
      canRespond: clientCanRespond(access, caseDoc, doc, submitted),
    })
  })
  return { surveys, access, canManage: isClient ? false : canManage }
}

async function loadSurveyWithCase(
  actor: CaseAccessInput,
  surveyId: string,
): Promise<
  | {
      ok: true
      survey: WithId<CaseSurveyDoc>
      caseDoc: WithId<CaseDoc>
      access: CaseAccessRole
    }
  | { ok: false; reason: 'not_found' }
> {
  const survey = await findSurveyDoc(surveyId)
  if (!survey) return { ok: false, reason: 'not_found' }
  const caseDoc = await findCaseDoc(survey.caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  return { ok: true, survey, caseDoc, access }
}

export async function getSurveyDetail(
  actor: CaseAccessInput,
  surveyId: string,
  now: Date = new Date(),
): Promise<SurveyDetail | null> {
  const loaded = await loadSurveyWithCase(actor, surveyId)
  if (!loaded.ok) return null
  await purgeExpiredNow(now)
  const { survey, caseDoc, access } = loaded
  const id = survey._id.toHexString()
  const isClient = access === 'client'
  const responses = await activeResponsesForSurveys([id], now)
  const submitted = isClient
    ? responses.some((response) => response.clientUserId === actor.id)
    : false
  const canManage = canManageCase(access) && caseDoc.status !== 'revoked'
  const view = toSurveyView(survey, {
    isClient,
    canManage: isClient ? false : canManage,
    responseCount: responses.length,
    submitted,
    canRespond: clientCanRespond(access, caseDoc, survey, submitted),
  })
  const aggregate = isClient
    ? null
    : aggregateSurveyResponses(
        survey.questions,
        responses.map((response) => ({
          answers: response.answers,
          expiresAt: response.expiresAt,
        })),
        now,
      )
  return { ...view, aggregate }
}

export async function createSurvey(
  actor: CaseAccessInput,
  caseId: string,
  input: CreateSurveyInput,
  now: Date = new Date(),
): Promise<SurveyResult<{ survey: SurveyView }>> {
  const caseDoc = await findCaseDoc(caseId)
  if (!caseDoc) return { ok: false, reason: 'not_found' }
  const access = caseAccessRole(accessInput(actor), caseDoc)
  if (!canViewCase(access)) return { ok: false, reason: 'not_found' }
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }

  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<CaseSurveyDoc>(SURVEYS_COLLECTION)
  const count = await collection.countDocuments({ caseId: caseDoc._id.toHexString() })
  if (count >= MAX_SURVEYS_PER_CASE) return { ok: false, reason: 'survey_limit' }

  const doc: CaseSurveyDoc = {
    caseId: caseDoc._id.toHexString(),
    clientUserId: caseDoc.clientUserId,
    createdBy: actor.id,
    createdByRole: actor.role,
    title: input.title,
    intro: input.intro && input.intro.trim().length > 0 ? input.intro.trim() : null,
    milestone: input.milestone,
    retentionDays: input.retentionDays ?? DEFAULT_RETENTION_DAYS,
    questions: normalizeQuestions(input.questions),
    status: 'open',
    closedAt: null,
    createdAt: now,
    updatedAt: now,
  }
  const inserted = await collection.insertOne(doc)
  const view = toSurveyView(
    { ...doc, _id: inserted.insertedId },
    {
      isClient: false,
      canManage: true,
      responseCount: 0,
      submitted: false,
      canRespond: false,
    },
  )
  return { ok: true, survey: view }
}

export async function updateSurvey(
  actor: CaseAccessInput,
  surveyId: string,
  patch: UpdateSurveyInput,
  now: Date = new Date(),
): Promise<SurveyResult<{ survey: SurveyView; changed: boolean }>> {
  const loaded = await loadSurveyWithCase(actor, surveyId)
  if (!loaded.ok) return { ok: false, reason: 'not_found' }
  const { survey, caseDoc, access } = loaded
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }

  const configTouched =
    patch.title !== undefined ||
    patch.intro !== undefined ||
    patch.milestone !== undefined ||
    patch.retentionDays !== undefined ||
    patch.questions !== undefined
  if (configTouched) {
    await purgeExpiredNow(now)
    const existing = await findResponseDoc(survey._id.toHexString())
    if (existing) return { ok: false, reason: 'locked' }
  }

  const nextTitle = patch.title !== undefined ? patch.title : survey.title
  const nextIntro =
    patch.intro !== undefined
      ? patch.intro && patch.intro.trim().length > 0
        ? patch.intro.trim()
        : null
      : survey.intro
  const nextMilestone = patch.milestone !== undefined ? patch.milestone : survey.milestone
  const nextRetention =
    patch.retentionDays !== undefined ? patch.retentionDays : survey.retentionDays
  const nextQuestions =
    patch.questions !== undefined ? normalizeQuestions(patch.questions) : survey.questions
  const nextStatus = patch.status !== undefined ? patch.status : survey.status
  const nextClosedAt =
    nextStatus === 'closed' ? (survey.status === 'closed' ? survey.closedAt : now) : null

  const questionsChanged =
    nextQuestions.length !== survey.questions.length ||
    nextQuestions.some((question, index) => {
      const current = survey.questions[index]
      return (
        current.id !== question.id ||
        current.prompt !== question.prompt ||
        current.type !== question.type ||
        current.required !== question.required ||
        current.options.join('\u0000') !== question.options.join('\u0000')
      )
    })
  const changed =
    nextTitle !== survey.title ||
    nextIntro !== survey.intro ||
    nextMilestone !== survey.milestone ||
    nextRetention !== survey.retentionDays ||
    questionsChanged ||
    nextStatus !== survey.status

  const db = await getDb()
  if (changed) {
    await db.collection<CaseSurveyDoc>(SURVEYS_COLLECTION).updateOne(
      { _id: survey._id },
      {
        $set: {
          title: nextTitle,
          intro: nextIntro,
          milestone: nextMilestone,
          retentionDays: nextRetention,
          questions: nextQuestions,
          status: nextStatus,
          closedAt: nextClosedAt,
          updatedAt: now,
        },
      },
    )
  }
  const updated: WithId<CaseSurveyDoc> = {
    ...survey,
    title: nextTitle,
    intro: nextIntro,
    milestone: nextMilestone,
    retentionDays: nextRetention,
    questions: nextQuestions,
    status: nextStatus,
    closedAt: nextClosedAt,
    updatedAt: changed ? now : survey.updatedAt,
  }
  const responses = await activeResponsesForSurveys([survey._id.toHexString()], now)
  return {
    ok: true,
    survey: toSurveyView(updated, {
      isClient: false,
      canManage: true,
      responseCount: responses.length,
      submitted: false,
      canRespond: false,
    }),
    changed,
  }
}

export async function deleteSurvey(
  actor: CaseAccessInput,
  surveyId: string,
): Promise<SurveyResult<{ surveyId: string; caseId: string; deletedResponses: number }>> {
  const loaded = await loadSurveyWithCase(actor, surveyId)
  if (!loaded.ok) return { ok: false, reason: 'not_found' }
  const { survey, caseDoc, access } = loaded
  if (!canManageCase(access)) return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked') return { ok: false, reason: 'not_found' }
  const db = await getDb()
  const id = survey._id.toHexString()
  const result = await db.collection<CaseSurveyDoc>(SURVEYS_COLLECTION).deleteOne({ _id: survey._id })
  if (result.deletedCount !== 1) return { ok: false, reason: 'not_found' }
  const removed = await db
    .collection(SURVEY_RESPONSES_COLLECTION)
    .deleteMany({ surveyId: id })
  return {
    ok: true,
    surveyId: id,
    caseId: survey.caseId,
    deletedResponses: removed.deletedCount ?? 0,
  }
}

export async function submitSurveyResponse(
  actor: CaseAccessInput,
  surveyId: string,
  input: SubmitSurveyResponseInput,
  now: Date = new Date(),
): Promise<
  SurveyResult<{
    surveyId: string
    caseId: string
    attribution: ResponseAttribution
    submittedAt: Date
    expiresAt: Date
  }>
> {
  const loaded = await loadSurveyWithCase(actor, surveyId)
  if (!loaded.ok) return { ok: false, reason: 'not_found' }
  const { survey, caseDoc, access } = loaded
  if (access !== 'client') return { ok: false, reason: 'forbidden' }
  if (caseDoc.status === 'revoked' || survey.status !== 'open') {
    return { ok: false, reason: 'closed' }
  }
  if (!input.consent) return { ok: false, reason: 'consent_required' }

  await purgeExpiredNow(now)
  const existing = await findResponseDoc(survey._id.toHexString())
  if (existing && isResponseActive(existing.expiresAt, now)) {
    return { ok: false, reason: 'already_responded' }
  }
  const validation = validateSurveyAnswers(survey.questions, input.answers)
  if (!validation.ok) return { ok: false, reason: validation.reason }

  const expiresAt = retentionExpiresAt(now, survey.retentionDays)
  const doc: SurveyResponseDoc = {
    surveyId: survey._id.toHexString(),
    caseId: survey.caseId,
    clientUserId: actor.id,
    consent: true,
    consentAt: now,
    attribution: input.attribution,
    answers: validation.answers,
    submittedAt: now,
    expiresAt,
  }
  const db = await getDb()
  try {
    await db.collection<SurveyResponseDoc>(SURVEY_RESPONSES_COLLECTION).insertOne(doc)
  } catch (error) {
    const code = (error as { code?: unknown })?.code
    if (code === 11000) return { ok: false, reason: 'already_responded' }
    throw error
  }
  return {
    ok: true,
    surveyId: doc.surveyId,
    caseId: doc.caseId,
    attribution: doc.attribution,
    submittedAt: now,
    expiresAt,
  }
}

export async function listSurveyResponses(
  actor: CaseAccessInput,
  surveyId: string,
  now: Date = new Date(),
): Promise<SurveyResult<{ responses: SurveyResponseView[] }>> {
  const loaded = await loadSurveyWithCase(actor, surveyId)
  if (!loaded.ok) return { ok: false, reason: 'not_found' }
  const { survey, access } = loaded
  if (access === 'client') return { ok: false, reason: 'forbidden' }
  await purgeExpiredNow(now)
  const id = survey._id.toHexString()
  const docs = await activeResponsesForSurveys([id], now)
  docs.sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime())
  const responses: SurveyResponseView[] = []
  for (const doc of docs) {
    const attributed = doc.attribution === 'named'
    let clientName: string | null = null
    let clientEmail: string | null = null
    if (attributed) {
      const client = await findCrmUserById(doc.clientUserId)
      clientName = client?.name ?? null
      clientEmail = client?.email ?? null
    }
    responses.push({
      id: doc._id.toHexString(),
      surveyId: doc.surveyId,
      attribution: doc.attribution,
      attributed,
      clientName,
      clientEmail,
      consentAt: doc.consentAt,
      submittedAt: doc.submittedAt,
      expiresAt: doc.expiresAt,
      answers: doc.answers.map((answer) => ({ ...answer })),
    })
  }
  return { ok: true, responses }
}

export async function deleteSurveysForCases(db: Db, caseIds: string[]): Promise<number> {
  if (caseIds.length === 0) return 0
  const surveys = await db
    .collection(SURVEYS_COLLECTION)
    .deleteMany({ caseId: { $in: caseIds } })
  const responses = await db
    .collection(SURVEY_RESPONSES_COLLECTION)
    .deleteMany({ caseId: { $in: caseIds } })
  return (surveys.deletedCount ?? 0) + (responses.deletedCount ?? 0)
}

export async function deleteSurveysForClient(db: Db, clientUserId: string): Promise<number> {
  const surveys = await db.collection(SURVEYS_COLLECTION).deleteMany({ clientUserId })
  const responses = await db
    .collection(SURVEY_RESPONSES_COLLECTION)
    .deleteMany({ clientUserId })
  return (surveys.deletedCount ?? 0) + (responses.deletedCount ?? 0)
}
