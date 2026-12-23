import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import { purgeUserData } from '@/server/auth/deleteAccount'
import { deleteSavedMix } from '@/server/mixes/repo'
import {
  CASE_BANK_LETTERS_COLLECTION,
  CASE_SUBMISSION_EVENTS_COLLECTION,
  MAX_LETTERS_PER_CASE,
  MAX_SUBMISSION_EVENTS_PER_CASE,
  sha256Hex,
  snapshotHashOf,
} from '@/server/crm/lettersSchema'
import {
  approveBankLetter,
  createBankLetter,
  createSubmissionEvent,
  deleteBankLetter,
  deleteSubmissionEvent,
  getBankLetterForExport,
  listCaseBankLetters,
  listSubmissionEvents,
  regenerateBankLetter,
  updateBankLetter,
} from '@/server/crm/lettersRepo'
import { renderBankLetterHtml } from '@/server/crm/letterHtml'
import { DOCUMENT_LIBRARY_COLLECTION } from '@/server/crm/documentsSchema'
import type { CaseAccessInput } from '@/server/crm/schema'
import type { SavedMixScenario } from '@/stores/calculatorStore'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = new MongoClient(mongo.getUri())
  await client.connect()
  database.db = client.db('bank-letters-repo-test')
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

const NOW = new Date('2026-12-23T10:00:00.000Z')
const APPROVED_AT = new Date('2026-12-23T11:00:00.000Z')

function scenario(overrides: Partial<SavedMixScenario> = {}): SavedMixScenario {
  return {
    startingAmountText: '1,500,000',
    propertyValueText: '2,000,000',
    capitalText: '500,000',
    incomeText: '25,000',
    purpose: 'first',
    realtorPercentText: '2',
    lawyerPercentText: '0.5',
    appraiserFeeText: '0',
    renovationAmountText: '0',
    otherExpenses: [],
    ptiThresholdPercent: 33,
    approvalDateText: '2026-12-20',
    ...overrides,
  }
}

async function seedUsers() {
  const db = database.db!
  const ids = {
    clientId: new ObjectId().toHexString(),
    advisorId: new ObjectId().toHexString(),
    collaboratorId: new ObjectId().toHexString(),
    outsiderId: new ObjectId().toHexString(),
    adminId: new ObjectId().toHexString(),
  }
  await db.collection('user').insertMany([
    { _id: new ObjectId(ids.clientId), email: 'dana@example.test', name: 'Dana Cohen', role: 'client' },
    { _id: new ObjectId(ids.advisorId), email: 'avi@example.test', name: 'Avi Levi', role: 'advisor' },
    { _id: new ObjectId(ids.collaboratorId), email: 'cor@example.test', name: 'Cor', role: 'advisor' },
    { _id: new ObjectId(ids.outsiderId), email: 'out@example.test', name: 'Out', role: 'advisor' },
    { _id: new ObjectId(ids.adminId), email: 'admin@example.test', name: 'Admin', role: 'admin' },
  ])
  const actors = {
    client: { id: ids.clientId, role: 'client' } as CaseAccessInput,
    advisor: { id: ids.advisorId, role: 'advisor' } as CaseAccessInput,
    collaborator: { id: ids.collaboratorId, role: 'advisor' } as CaseAccessInput,
    outsider: { id: ids.outsiderId, role: 'advisor' } as CaseAccessInput,
    admin: { id: ids.adminId, role: 'admin' } as CaseAccessInput,
  }
  return { ids, actors }
}

async function insertMix(
  db: Db,
  clientUserId: string,
  overrides: { label?: string; scenario?: SavedMixScenario | null; tracks?: unknown[] } = {},
): Promise<string> {
  const _id = new ObjectId()
  await db.collection('saved_mixes').insertOne({
    _id,
    userId: clientUserId,
    label: overrides.label ?? 'First home',
    termYears: 20,
    tracks: overrides.tracks ?? [
      { type: 'fixed', amountText: '1,000,000', yearsText: '20', rateText: '4', method: 'spitzer' },
      { type: 'prime', amountText: '500,000', yearsText: '20', rateText: '5.5', method: 'spitzer' },
    ],
    scenario: overrides.scenario === undefined ? scenario() : overrides.scenario,
    createdAt: NOW,
    updatedAt: NOW,
  })
  return _id.toHexString()
}

async function insertCase(
  db: Db,
  input: {
    clientUserId: string
    assignedAdvisorId: string | null
    collaborators?: string[]
    mixId: string
    status?: 'pending' | 'active' | 'revoked'
  },
): Promise<string> {
  const result = await db.collection('advisor_cases').insertOne({
    clientUserId: input.clientUserId,
    mixId: input.mixId,
    assignedAdvisorId: input.assignedAdvisorId,
    status: input.status ?? 'active',
    stageId: 'documents',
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

async function insertLibraryItem(db: Db, input: { title: string; url: string }): Promise<string> {
  const result = await db.collection(DOCUMENT_LIBRARY_COLLECTION).insertOne({
    title: input.title,
    publisher: 'Official',
    url: input.url,
    language: 'he',
    versionLabel: null,
    effectiveDate: null,
    reviewedAt: NOW,
    updatedBy: 'admin',
    createdAt: NOW,
    updatedAt: NOW,
  })
  return result.insertedId.toHexString()
}

async function seedCase() {
  const db = database.db!
  const { ids, actors } = await seedUsers()
  const mixId = await insertMix(db, ids.clientId)
  const caseId = await insertCase(db, {
    clientUserId: ids.clientId,
    assignedAdvisorId: ids.advisorId,
    collaborators: [ids.collaboratorId],
    mixId,
  })
  return { ids, actors, mixId, caseId }
}

describe('bank letter access and lifecycle', () => {
  it('lets the assigned advisor and admin manage, and shows only approved letters to clients and collaborators', async () => {
    const { ids, actors, caseId } = await seedCase()

    expect(await createBankLetter(actors.collaborator, caseId, { locale: 'en' }, NOW)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(await createBankLetter(actors.client, caseId, { locale: 'en' }, NOW)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(await createBankLetter(actors.outsider, caseId, { locale: 'en' }, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(await createBankLetter(actors.advisor, 'not-an-id', { locale: 'en' }, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })

    const draft = await createBankLetter(actors.advisor, caseId, { locale: 'en' }, NOW)
    expect(draft.ok).toBe(true)
    if (!draft.ok) throw new Error('create failed')
    expect(draft.letter.status).toBe('draft')
    expect(draft.letter.snapshot.clientName).toBe('Dana Cohen')
    expect(draft.letter.snapshot.propertyValue).toBe(2_000_000)
    expect(draft.letter.recipient).toBe('')
    expect(draft.letter.subject).toBe('Mortgage application cover letter ~ First home')
    expect(draft.letter.body).toContain('Dana Cohen')
    expect(draft.letter.missingFields).toEqual([])
    expect(draft.letter.history).toHaveLength(1)
    expect(draft.letter.history[0].action).toBe('created')
    expect(draft.letter.canManage).toBe(true)
    expect(draft.letter.canExport).toBe(false)
    expect(draft.letter.previewHtml).toContain('Dana Cohen')

    const adminDraft = await createBankLetter(actors.admin, caseId, { locale: 'he' }, NOW)
    expect(adminDraft.ok).toBe(true)

    const asAdvisor = await listCaseBankLetters(actors.advisor, caseId)
    expect(asAdvisor?.canManage).toBe(true)
    expect(asAdvisor?.letters).toHaveLength(2)
    const asAdmin = await listCaseBankLetters(actors.admin, caseId)
    expect(asAdmin?.canManage).toBe(true)
    expect(asAdmin?.letters).toHaveLength(2)
    const asCollaborator = await listCaseBankLetters(actors.collaborator, caseId)
    expect(asCollaborator?.canManage).toBe(false)
    expect(asCollaborator?.letters).toEqual([])
    const asClient = await listCaseBankLetters(actors.client, caseId)
    expect(asClient?.canManage).toBe(false)
    expect(asClient?.letters).toEqual([])
    expect(await listCaseBankLetters(actors.outsider, caseId)).toBeNull()
    expect(await listCaseBankLetters(actors.client, 'bad-id')).toBeNull()

    const approved = await approveBankLetter(actors.advisor, draft.letter.id, {}, APPROVED_AT)
    expect(approved.ok).toBe(true)
    if (!approved.ok) throw new Error('approve failed')
    expect(approved.letter.status).toBe('approved')
    expect(approved.letter.approvedBy).toBe(ids.advisorId)
    expect(approved.letter.approvedTemplateVersion).toBe('v1')
    expect(approved.letter.snapshotHash).toBe(snapshotHashOf(approved.letter.snapshot))
    expect(approved.letter.contentHash).toHaveLength(64)
    expect(approved.letter.contentHash).toBe(
      sha256Hex(
        renderBankLetterHtml({
          recipient: approved.letter.recipient,
          subject: approved.letter.subject,
          body: approved.letter.body,
          locale: approved.letter.locale,
          snapshot: approved.letter.snapshot,
          templateVersion: 'v1',
          approvedAt: APPROVED_AT.toISOString(),
        }),
      ),
    )

    expect((await listCaseBankLetters(actors.client, caseId))?.letters).toHaveLength(1)
    expect((await listCaseBankLetters(actors.collaborator, caseId))?.letters).toHaveLength(1)
    expect((await listCaseBankLetters(actors.client, caseId))?.letters[0].canManage).toBe(false)

    expect(
      await updateBankLetter(actors.collaborator, draft.letter.id, { body: 'Changed' }, NOW),
    ).toEqual({ ok: false, reason: 'forbidden' })
    expect(
      await updateBankLetter(actors.client, draft.letter.id, { body: 'Changed' }, NOW),
    ).toEqual({ ok: false, reason: 'forbidden' })
    expect(
      await deleteBankLetter(actors.collaborator, draft.letter.id),
    ).toEqual({ ok: false, reason: 'forbidden' })
    expect(await deleteBankLetter(actors.client, draft.letter.id)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(await deleteBankLetter(actors.outsider, draft.letter.id)).toEqual({
      ok: false,
      reason: 'not_found',
    })
  })

  it('applies revocation on the next request while the client keeps approved letters', async () => {
    const db = database.db!
    const { actors, caseId } = await seedCase()
    const created = await createBankLetter(actors.advisor, caseId, { locale: 'en' }, NOW)
    if (!created.ok) throw new Error('create failed')
    const approved = await approveBankLetter(actors.advisor, created.letter.id, {}, APPROVED_AT)
    if (!approved.ok) throw new Error('approve failed')
    const draft = await createBankLetter(actors.advisor, caseId, { locale: 'en' }, NOW)
    if (!draft.ok) throw new Error('draft failed')

    await db
      .collection('advisor_cases')
      .updateOne({ _id: new ObjectId(caseId) }, { $set: { status: 'revoked' } })

    expect(await listCaseBankLetters(actors.advisor, caseId)).toBeNull()
    expect(await createBankLetter(actors.advisor, caseId, { locale: 'en' }, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(await updateBankLetter(actors.advisor, approved.letter.id, { body: 'x' }, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })

    const clientView = await listCaseBankLetters(actors.client, caseId)
    expect(clientView?.letters).toHaveLength(1)
    expect(clientView?.letters[0].id).toBe(approved.letter.id)
    expect((await getBankLetterForExport(actors.client, approved.letter.id)).ok).toBe(true)
    expect(await listCaseBankLetters(actors.client, caseId)).not.toBeNull()

    const adminView = await listCaseBankLetters(actors.admin, caseId)
    expect(adminView?.canManage).toBe(false)
    expect(adminView?.letters).toHaveLength(2)
    expect(await updateBankLetter(actors.admin, draft.letter.id, { body: 'x' }, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })
  })

  it('requires an explicit acknowledgement when fields are missing', async () => {
    const db = database.db!
    const { ids, actors } = await seedUsers()
    const mixId = await insertMix(db, ids.clientId, {
      scenario: scenario({ propertyValueText: '', incomeText: '' }),
    })
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      mixId,
    })
    const created = await createBankLetter(actors.advisor, caseId, { locale: 'en' }, NOW)
    if (!created.ok) throw new Error('create failed')
    expect(created.letter.missingFields).toEqual(['propertyValue', 'income'])

    expect(await approveBankLetter(actors.advisor, created.letter.id, {}, APPROVED_AT)).toEqual({
      ok: false,
      reason: 'acknowledge_required',
    })
    expect(
      await approveBankLetter(
        actors.advisor,
        created.letter.id,
        { acknowledgeMissing: false },
        APPROVED_AT,
      ),
    ).toEqual({ ok: false, reason: 'acknowledge_required' })

    const approved = await approveBankLetter(
      actors.advisor,
      created.letter.id,
      { acknowledgeMissing: true },
      APPROVED_AT,
    )
    expect(approved.ok).toBe(true)
    if (!approved.ok) throw new Error('approve failed')
    expect(approved.missingCount).toBe(2)
    expect(approved.acknowledgeMissing).toBe(true)
    expect(approved.letter.history.at(-1)).toMatchObject({
      action: 'approved',
      detail: 'acknowledged_missing',
    })

    expect(await approveBankLetter(actors.advisor, created.letter.id, {}, APPROVED_AT)).toEqual({
      ok: false,
      reason: 'invalid_transition',
    })
  })

  it('clears approval on edit, freezes the approved export and rebuilds drafts', async () => {
    const db = database.db!
    const { actors, caseId, mixId } = await seedCase()
    const libraryId = await insertLibraryItem(db, {
      title: 'Leumi mortgage portal',
      url: 'https://mortgage.leumi.co.il/',
    })
    const created = await createBankLetter(
      actors.advisor,
      caseId,
      { locale: 'en', officialLinkId: libraryId },
      NOW,
    )
    if (!created.ok) throw new Error('create failed')
    expect(created.letter.officialLink).toEqual({
      id: libraryId,
      title: 'Leumi mortgage portal',
      url: 'https://mortgage.leumi.co.il/',
    })
    expect(
      await createBankLetter(actors.advisor, caseId, { locale: 'en', officialLinkId: 'bad' }, NOW),
    ).toEqual({ ok: false, reason: 'link_not_found' })

    const edited = await updateBankLetter(
      actors.advisor,
      created.letter.id,
      { recipient: 'Bank Leumi', body: 'Edited letter body' },
      NOW,
    )
    expect(edited.ok).toBe(true)
    if (!edited.ok) throw new Error('edit failed')
    expect(edited.changed).toBe(true)
    expect(edited.reopened).toBe(false)
    expect(edited.letter.recipient).toBe('Bank Leumi')
    expect(edited.letter.history.at(-1)?.action).toBe('edited')

    const same = await updateBankLetter(
      actors.advisor,
      created.letter.id,
      { recipient: 'Bank Leumi' },
      NOW,
    )
    expect(same).toMatchObject({ ok: true, changed: false, reopened: false })

    const approved = await approveBankLetter(actors.advisor, created.letter.id, {}, APPROVED_AT)
    if (!approved.ok) throw new Error('approve failed')
    expect(approved.letter.status).toBe('approved')

    // Draft export is refused for the advisor and hidden from the client.
    expect(await getBankLetterForExport(actors.advisor, created.letter.id)).toMatchObject({
      ok: true,
    })
    const draft = await createBankLetter(actors.advisor, caseId, { locale: 'en' }, NOW)
    if (!draft.ok) throw new Error('draft failed')
    expect(await getBankLetterForExport(actors.advisor, draft.letter.id)).toEqual({
      ok: false,
      reason: 'not_approved',
    })
    expect(await getBankLetterForExport(actors.client, draft.letter.id)).toEqual({
      ok: false,
      reason: 'not_found',
    })

    // Changing the live mix and the library after approval does not change the export.
    await db.collection('saved_mixes').updateOne(
      { _id: new ObjectId(mixId) },
      { $set: { 'scenario.propertyValueText': '3,000,000' } },
    )
    await db.collection(DOCUMENT_LIBRARY_COLLECTION).deleteOne({ _id: new ObjectId(libraryId) })
    const exported = await getBankLetterForExport(actors.client, created.letter.id)
    expect(exported.ok).toBe(true)
    if (!exported.ok) throw new Error('export failed')
    expect(exported.html).toContain('Edited letter body')
    expect(exported.html).toContain('2,000,000')
    expect(exported.html).not.toContain('3,000,000')
    expect(exported.html).toContain('https://mortgage.leumi.co.il/')
    expect(exported.filename).toBe(`bank-package-${created.letter.id}.html`)
    expect(exported.templateVersion).toBe('v1')

    // Regenerating an approved letter is refused; editing it reopens it.
    expect(await regenerateBankLetter(actors.advisor, created.letter.id, NOW)).toEqual({
      ok: false,
      reason: 'invalid_transition',
    })
    const reopened = await updateBankLetter(
      actors.advisor,
      created.letter.id,
      { body: 'Second version' },
      NOW,
    )
    expect(reopened).toMatchObject({ ok: true, reopened: true })
    if (!reopened.ok) throw new Error('reopen failed')
    expect(reopened.letter.status).toBe('draft')
    expect(reopened.letter.approvedBy).toBeNull()
    expect(reopened.letter.approvedAt).toBeNull()
    expect(reopened.letter.snapshotHash).toBeNull()
    expect(reopened.letter.contentHash).toBeNull()
    expect(reopened.letter.history.slice(-2).map((entry) => entry.action)).toEqual([
      'edited',
      'reopened',
    ])
    expect(await getBankLetterForExport(actors.advisor, created.letter.id)).toEqual({
      ok: false,
      reason: 'not_approved',
    })

    // Regenerating the reopened draft takes a new snapshot and default text.
    const regenerated = await regenerateBankLetter(actors.advisor, created.letter.id, NOW)
    expect(regenerated.ok).toBe(true)
    if (!regenerated.ok) throw new Error('regenerate failed')
    expect(regenerated.letter.snapshot.propertyValue).toBe(3_000_000)
    expect(regenerated.letter.body).toContain('3,000,000')
    expect(regenerated.letter.recipient).toBe('Bank Leumi')
    expect(regenerated.letter.history.at(-1)?.action).toBe('regenerated')
  })

  it('caps letters per case and deletes one letter', async () => {
    const db = database.db!
    const { ids, actors } = await seedUsers()
    const mixId = await insertMix(db, ids.clientId)
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      mixId,
    })
    for (let i = 0; i < MAX_LETTERS_PER_CASE; i += 1) {
      const result = await createBankLetter(actors.advisor, caseId, { locale: 'en' }, NOW)
      expect(result.ok).toBe(true)
    }
    expect(await createBankLetter(actors.advisor, caseId, { locale: 'en' }, NOW)).toEqual({
      ok: false,
      reason: 'letter_limit',
    })
    const limited = await listCaseBankLetters(actors.advisor, caseId)
    const target = limited?.letters[0]
    if (!target) throw new Error('no letter')
    expect(await deleteBankLetter(actors.advisor, target.id)).toMatchObject({
      ok: true,
      status: 'draft',
    })
    expect(await deleteBankLetter(actors.advisor, target.id)).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(
      await db.collection(CASE_BANK_LETTERS_COLLECTION).countDocuments({ caseId }),
    ).toBe(MAX_LETTERS_PER_CASE - 1)
  })
})

describe('advisor-reported submission log', () => {
  it('records and deletes advisor entries, hides the log from clients and validates input', async () => {
    const db = database.db!
    const { ids, actors, caseId } = await seedCase()
    expect(await listSubmissionEvents(actors.client, caseId)).toBeNull()
    expect(await listSubmissionEvents(actors.outsider, caseId)).toBeNull()

    const approved = await createBankLetter(actors.advisor, caseId, { locale: 'en' }, NOW)
    if (!approved.ok) throw new Error('create failed')
    const approvedLetter = await approveBankLetter(
      actors.advisor,
      approved.letter.id,
      {},
      APPROVED_AT,
    )
    if (!approvedLetter.ok) throw new Error('approve failed')
    const draft = await createBankLetter(actors.advisor, caseId, { locale: 'en' }, NOW)
    if (!draft.ok) throw new Error('draft failed')

    const recorded = await createSubmissionEvent(
      actors.advisor,
      caseId,
      {
        channel: 'email',
        submittedAt: '2026-12-22',
        reference: ' REF-1 ',
        note: ' Sent to the bank ',
        letterId: approvedLetter.letter.id,
      },
      NOW,
    )
    expect(recorded.ok).toBe(true)
    if (!recorded.ok) throw new Error('record failed')
    expect(recorded.event).toMatchObject({
      caseId,
      channel: 'email',
      submittedAt: '2026-12-22',
      reference: 'REF-1',
      note: 'Sent to the bank',
      source: 'advisor_reported',
      recordedBy: ids.advisorId,
      letterId: approvedLetter.letter.id,
    })

    const asCollaborator = await listSubmissionEvents(actors.collaborator, caseId)
    expect(asCollaborator?.canManage).toBe(false)
    expect(asCollaborator?.events).toHaveLength(1)
    const asAdmin = await listSubmissionEvents(actors.admin, caseId)
    expect(asAdmin?.canManage).toBe(true)

    expect(
      await createSubmissionEvent(
        actors.collaborator,
        caseId,
        { channel: 'email', submittedAt: '2026-12-22' },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'forbidden' })
    expect(
      await createSubmissionEvent(
        actors.client,
        caseId,
        { channel: 'email', submittedAt: '2026-12-22' },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'forbidden' })
    expect(
      await createSubmissionEvent(
        actors.advisor,
        caseId,
        { channel: 'email', submittedAt: '2026-12-24' },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'invalid' })
    expect(
      await createSubmissionEvent(
        actors.advisor,
        caseId,
        { channel: 'email', submittedAt: '2026-12-22', letterId: draft.letter.id },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'invalid' })

    const otherMix = await insertMix(db, ids.clientId)
    const otherCase = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      mixId: otherMix,
    })
    const otherLetter = await createBankLetter(actors.advisor, otherCase, { locale: 'en' }, NOW)
    if (!otherLetter.ok) throw new Error('other create failed')
    const otherApproved = await approveBankLetter(
      actors.advisor,
      otherLetter.letter.id,
      {},
      APPROVED_AT,
    )
    if (!otherApproved.ok) throw new Error('other approve failed')
    expect(
      await createSubmissionEvent(
        actors.advisor,
        caseId,
        { channel: 'email', submittedAt: '2026-12-22', letterId: otherApproved.letter.id },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'invalid' })

    expect(await deleteSubmissionEvent(actors.client, recorded.event.id)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(await deleteSubmissionEvent(actors.advisor, recorded.event.id)).toMatchObject({
      ok: true,
      channel: 'email',
      caseId,
    })
    expect((await listSubmissionEvents(actors.advisor, caseId))?.events).toHaveLength(0)

    // Cap events per case.
    await db.collection(CASE_SUBMISSION_EVENTS_COLLECTION).insertMany(
      Array.from({ length: MAX_SUBMISSION_EVENTS_PER_CASE }, () => ({
        caseId,
        clientUserId: ids.clientId,
        letterId: null,
        channel: 'other',
        submittedAt: NOW,
        reference: null,
        note: null,
        recordedBy: ids.advisorId,
        source: 'advisor_reported',
        createdAt: NOW,
      })),
    )
    expect(
      await createSubmissionEvent(
        actors.advisor,
        caseId,
        { channel: 'email', submittedAt: '2026-12-22' },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'event_limit' })
  })
})

describe('bank letter purge', () => {
  it('removes letters and submission events with a deleted mix and a deleted client account', async () => {
    const db = database.db!
    const { ids, actors } = await seedUsers()
    const mixId = await insertMix(db, ids.clientId)
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      mixId,
    })
    const created = await createBankLetter(actors.advisor, caseId, { locale: 'en' }, NOW)
    if (!created.ok) throw new Error('create failed')
    await createSubmissionEvent(
      actors.advisor,
      caseId,
      { channel: 'branch', submittedAt: '2026-12-22' },
      NOW,
    )

    expect(await deleteSavedMix(ids.clientId, mixId)).toBe(true)
    expect(await db.collection(CASE_BANK_LETTERS_COLLECTION).countDocuments({ caseId })).toBe(0)
    expect(
      await db.collection(CASE_SUBMISSION_EVENTS_COLLECTION).countDocuments({ caseId }),
    ).toBe(0)

    const secondMix = await insertMix(db, ids.clientId)
    const secondCase = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      mixId: secondMix,
    })
    await createBankLetter(actors.advisor, secondCase, { locale: 'en' }, NOW)
    await createSubmissionEvent(
      actors.advisor,
      secondCase,
      { channel: 'email', submittedAt: '2026-12-22' },
      NOW,
    )
    await purgeUserData(ids.clientId)
    expect(await db.collection(CASE_BANK_LETTERS_COLLECTION).countDocuments({})).toBe(0)
    expect(await db.collection(CASE_SUBMISSION_EVENTS_COLLECTION).countDocuments({})).toBe(0)
  })

  it('keeps a letter created by a deleted admin on another user active case with an opaque id', async () => {
    const { ids, actors, caseId } = await seedCase()
    const created = await createBankLetter(actors.admin, caseId, { locale: 'en' }, NOW)
    if (!created.ok) throw new Error('create failed')
    const approved = await approveBankLetter(actors.admin, created.letter.id, {}, APPROVED_AT)
    if (!approved.ok) throw new Error('approve failed')

    await purgeUserData(ids.adminId)
    const kept = await listCaseBankLetters(actors.advisor, caseId)
    expect(kept?.letters).toHaveLength(1)
    expect(kept?.letters[0].createdBy).toBe(ids.adminId)
    expect(kept?.letters[0].approvedBy).toBe(ids.adminId)
    expect(kept?.letters[0].status).toBe('approved')
  })
})
