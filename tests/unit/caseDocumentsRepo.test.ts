import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import { deleteSavedMix } from '@/server/mixes/repo'
import { purgeUserData } from '@/server/auth/deleteAccount'
import {
  CASE_CHECKLIST_COLLECTION,
  CASE_DOCUMENTS_COLLECTION,
  DOCUMENT_LIBRARY_COLLECTION,
  MAX_CASE_DOCUMENT_BYTES,
  MAX_CASE_TOTAL_BYTES,
  MAX_FILES_PER_CASE,
  MAX_FILES_PER_ITEM,
  MAX_LIBRARY_ITEMS,
} from '@/server/crm/documentsSchema'
import {
  createChecklistItem,
  createDocumentLibraryItem,
  deleteCaseDocumentFile,
  deleteChecklistItem,
  deleteDocumentLibraryItem,
  getCaseDocumentFile,
  listCaseChecklist,
  listDocumentLibrary,
  updateChecklistItem,
  updateDocumentLibraryItem,
  uploadCaseDocument,
} from '@/server/crm/documentsRepo'
import type { CaseAccessInput } from '@/server/crm/schema'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = new MongoClient(mongo.getUri())
  await client.connect()
  database.db = client.db('case-documents-repo-test')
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

async function insertCase(
  db: Db,
  input: {
    clientUserId: string
    assignedAdvisorId: string | null
    collaborators?: string[]
    mixId?: string
    status?: 'pending' | 'active' | 'revoked'
    clientEmail?: string
  },
): Promise<string> {
  const result = await db.collection('advisor_cases').insertOne({
    clientUserId: input.clientUserId,
    mixId: input.mixId ?? 'mix-1',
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

function pdfBytes(extra = 'hello'): Buffer {
  return Buffer.from(`%PDF-1.7\n${extra}`, 'ascii')
}

function pngBytes(): Buffer {
  return Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])
}

function makeFile(name: string, bytes: Buffer, type = 'application/octet-stream'): File {
  return new File([new Uint8Array(bytes)], name, { type })
}

async function seedUsers() {
  const ids = {
    clientId: new ObjectId().toHexString(),
    advisorId: new ObjectId().toHexString(),
    collaboratorId: new ObjectId().toHexString(),
    outsiderId: new ObjectId().toHexString(),
    adminId: new ObjectId().toHexString(),
  }
  const actors = {
    client: { id: ids.clientId, role: 'client' } as CaseAccessInput,
    advisor: { id: ids.advisorId, role: 'advisor' } as CaseAccessInput,
    collaborator: { id: ids.collaboratorId, role: 'advisor' } as CaseAccessInput,
    outsider: { id: ids.outsiderId, role: 'advisor' } as CaseAccessInput,
    admin: { id: ids.adminId, role: 'admin' } as CaseAccessInput,
  }
  return { ids, actors }
}

const itemInput = { title: 'Three payslips', docType: 'payslip' as const }

describe('case checklist access and transitions', () => {
  it('lets the assigned advisor and admin manage while client reads and uploads only', async () => {
    const db = database.db!
    const { ids, actors } = await seedUsers()
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      collaborators: [ids.collaboratorId],
    })

    expect(await createChecklistItem(actors.collaborator, caseId, itemInput, NOW)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(await createChecklistItem(actors.client, caseId, itemInput, NOW)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(await createChecklistItem(actors.outsider, caseId, itemInput, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(await createChecklistItem(actors.advisor, 'not-an-id', itemInput, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })

    const created = await createChecklistItem(actors.advisor, caseId, itemInput, NOW)
    expect(created.ok).toBe(true)
    if (!created.ok) throw new Error('create failed')
    expect(created.item.status).toBe('requested')
    expect(created.item.required).toBe(true)
    expect(created.item.history).toHaveLength(1)
    expect(created.item.history[0].action).toBe('requested')

    const adminCreated = await createChecklistItem(actors.admin, caseId, itemInput, NOW)
    expect(adminCreated.ok).toBe(true)

    const clientView = await listCaseChecklist(actors.client, caseId)
    expect(clientView).not.toBeNull()
    expect(clientView?.items).toHaveLength(2)
    expect(clientView?.canManage).toBe(false)
    expect(clientView?.canUpload).toBe(true)

    const collaboratorView = await listCaseChecklist(actors.collaborator, caseId)
    expect(collaboratorView?.canManage).toBe(false)
    expect(collaboratorView?.canUpload).toBe(false)

    expect(await listCaseChecklist(actors.outsider, caseId)).toBeNull()
    expect(await listCaseChecklist(actors.client, 'bad-id')).toBeNull()

    expect(
      await updateChecklistItem(actors.client, created.item.id, { status: 'verified' }, NOW),
    ).toEqual({ ok: false, reason: 'forbidden' })
    expect(
      await updateChecklistItem(
        actors.collaborator,
        created.item.id,
        { status: 'needs_correction' },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'forbidden' })
  })

  it('validates status moves and records reviewer and history', async () => {
    const db = database.db!
    const { ids, actors } = await seedUsers()
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
    })
    const created = await createChecklistItem(actors.advisor, caseId, itemInput, NOW)
    if (!created.ok) throw new Error('create failed')
    const itemId = created.item.id

    const correction = await updateChecklistItem(
      actors.advisor,
      itemId,
      { status: 'needs_correction', note: 'Upload all three pages' },
      NOW,
    )
    expect(correction.ok).toBe(true)
    if (!correction.ok) throw new Error('correction failed')
    expect(correction.item.status).toBe('needs_correction')
    expect(correction.item.note).toBe('Upload all three pages')
    expect(correction.item.reviewerId).toBe(ids.advisorId)
    expect(correction.item.history.at(-1)?.action).toBe('needsCorrection')

    const verified = await updateChecklistItem(
      actors.admin,
      itemId,
      { status: 'verified' },
      NOW,
    )
    expect(verified.ok).toBe(true)
    if (!verified.ok) throw new Error('verify failed')
    expect(verified.item.status).toBe('verified')
    expect(verified.item.history.at(-1)?.action).toBe('verified')

    expect(
      await updateChecklistItem(actors.advisor, itemId, { status: 'needs_correction' }, NOW),
    ).toEqual({ ok: false, reason: 'invalid_transition' })
    expect(
      await updateChecklistItem(actors.advisor, itemId, { status: 'cancelled' }, NOW),
    ).toEqual({ ok: false, reason: 'invalid_transition' })

    const reopened = await updateChecklistItem(
      actors.advisor,
      itemId,
      { status: 'requested' },
      NOW,
    )
    expect(reopened.ok).toBe(true)
    if (!reopened.ok) throw new Error('reopen failed')
    expect(reopened.item.status).toBe('requested')
    expect(reopened.item.history.at(-1)?.action).toBe('reopened')

    const cancelled = await updateChecklistItem(
      actors.advisor,
      itemId,
      { status: 'cancelled' },
      NOW,
    )
    expect(cancelled.ok).toBe(true)
    expect(
      await updateChecklistItem(actors.advisor, itemId, { status: 'requested' }, NOW),
    ).toEqual({ ok: false, reason: 'invalid_transition' })
    expect(
      await updateChecklistItem(actors.advisor, 'missing-id', { title: 'x' }, NOW),
    ).toEqual({ ok: false, reason: 'not_found' })
    expect(
      await updateChecklistItem(actors.advisor, itemId, { note: null }, NOW),
    ).toMatchObject({ ok: true, changed: true })
  })

  it('caps a case at 50 checklist items and deletes items with their files', async () => {
    const db = database.db!
    const { ids, actors } = await seedUsers()
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
    })
    const docs = Array.from({ length: 50 }, () => ({
      caseId,
      clientUserId: ids.clientId,
      title: 'Item',
      docType: 'other',
      required: true,
      dueDate: null,
      status: 'requested',
      note: null,
      requestedBy: ids.advisorId,
      reviewerId: null,
      reviewedAt: null,
      createdAt: NOW,
      updatedAt: NOW,
      history: [],
    }))
    await db.collection(CASE_CHECKLIST_COLLECTION).insertMany(docs)
    expect(await createChecklistItem(actors.advisor, caseId, itemInput, NOW)).toEqual({
      ok: false,
      reason: 'item_limit',
    })

    const first = await db.collection(CASE_CHECKLIST_COLLECTION).findOne({ caseId })
    const itemId = String(first!._id)
    const file = await uploadCaseDocument(
      actors.client,
      caseId,
      makeFile('payslip.pdf', pdfBytes()),
      { checklistItemId: itemId },
      NOW,
    )
    expect(file.ok).toBe(true)
    expect(await deleteChecklistItem(actors.client, itemId)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    const removed = await deleteChecklistItem(actors.advisor, itemId)
    expect(removed).toEqual({ ok: true, itemId, caseId, removedFiles: 1 })
    expect(await db.collection(CASE_CHECKLIST_COLLECTION).countDocuments({ _id: first!._id })).toBe(0)
    expect(await db.collection(CASE_DOCUMENTS_COLLECTION).countDocuments({ caseId })).toBe(0)
  })
})

describe('case document uploads, downloads and deletes', () => {
  it('sniffs bytes, moves the item to received and keeps bytes private', async () => {
    const db = database.db!
    const { ids, actors } = await seedUsers()
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      collaborators: [ids.collaboratorId],
    })
    const created = await createChecklistItem(actors.advisor, caseId, itemInput, NOW)
    if (!created.ok) throw new Error('create failed')
    const itemId = created.item.id

    expect(
      await uploadCaseDocument(actors.collaborator, caseId, makeFile('a.pdf', pdfBytes()), {}, NOW),
    ).toEqual({ ok: false, reason: 'forbidden' })
    expect(
      await uploadCaseDocument(actors.outsider, caseId, makeFile('a.pdf', pdfBytes()), {}, NOW),
    ).toEqual({ ok: false, reason: 'not_found' })

    const uploaded = await uploadCaseDocument(
      actors.client,
      caseId,
      makeFile('../../payslip page.pdf', pdfBytes(), 'text/html'),
      { checklistItemId: itemId },
      NOW,
    )
    expect(uploaded.ok).toBe(true)
    if (!uploaded.ok) throw new Error('upload failed')
    expect(uploaded.file.contentType).toBe('application/pdf')
    expect(uploaded.file.filename).toBe('....payslip page.pdf')
    expect(uploaded.file.docType).toBe('payslip')
    expect(uploaded.file.title).toBe('Three payslips')
    expect(uploaded.file.checklistItemId).toBe(itemId)
    expect(uploaded.file.uploadedBy).toBe(ids.clientId)

    const view = await listCaseChecklist(actors.client, caseId)
    const item = view?.items.find((entry) => entry.id === itemId)
    expect(item?.status).toBe('received')
    expect(item?.history.at(-1)?.action).toBe('uploaded')
    expect(item?.files).toHaveLength(1)
    expect(item?.files[0].canDelete).toBe(true)
    // The checklist view never carries file bytes.
    expect('data' in (item?.files[0] ?? {})).toBe(false)

    const forClient = await getCaseDocumentFile(actors.client, uploaded.file.id)
    expect(forClient?.contentType).toBe('application/pdf')
    expect(forClient?.data.equals(pdfBytes())).toBe(true)
    const forAdvisor = await getCaseDocumentFile(actors.advisor, uploaded.file.id)
    expect(forAdvisor?.data.equals(pdfBytes())).toBe(true)
    const forCollaborator = await getCaseDocumentFile(actors.collaborator, uploaded.file.id)
    expect(forCollaborator?.data.equals(pdfBytes())).toBe(true)
    expect(await getCaseDocumentFile(actors.outsider, uploaded.file.id)).toBeNull()
    expect(await getCaseDocumentFile(actors.client, 'bad-id')).toBeNull()

    // A second upload on a received item keeps the status but adds history.
    const second = await uploadCaseDocument(
      actors.advisor,
      caseId,
      makeFile('scan.png', pngBytes(), 'image/jpeg'),
      { checklistItemId: itemId },
      NOW,
    )
    expect(second.ok).toBe(true)
    if (!second.ok) throw new Error('second upload failed')
    expect(second.file.contentType).toBe('image/png')
    const afterSecond = await listCaseChecklist(actors.advisor, caseId)
    const itemAfter = afterSecond?.items.find((entry) => entry.id === itemId)
    expect(itemAfter?.status).toBe('received')
    expect(itemAfter?.files).toHaveLength(2)
    expect(itemAfter?.history.filter((entry) => entry.action === 'uploaded')).toHaveLength(2)
  })

  it('rejects empty, unsupported and oversized files and enforces the exact 10 MB boundary', async () => {
    const db = database.db!
    const { ids, actors } = await seedUsers()
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
    })
    expect(
      await uploadCaseDocument(actors.client, caseId, makeFile('empty.pdf', Buffer.alloc(0)), {}, NOW),
    ).toEqual({ ok: false, reason: 'empty' })
    expect(
      await uploadCaseDocument(
        actors.client,
        caseId,
        makeFile('evil.html', Buffer.from('<html></html>')),
        {},
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'unsupported' })

    const exact = Buffer.alloc(MAX_CASE_DOCUMENT_BYTES)
    pdfBytes().copy(exact)
    const atLimit = await uploadCaseDocument(
      actors.client,
      caseId,
      makeFile('exact.pdf', exact),
      {},
      NOW,
    )
    expect(atLimit.ok).toBe(true)

    const over = Buffer.alloc(MAX_CASE_DOCUMENT_BYTES + 1)
    pdfBytes().copy(over)
    expect(
      await uploadCaseDocument(actors.client, caseId, makeFile('over.pdf', over), {}, NOW),
    ).toEqual({ ok: false, reason: 'too_large' })
  })

  it('refuses uploads to verified or cancelled items and unknown checklist ids', async () => {
    const db = database.db!
    const { ids, actors } = await seedUsers()
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
    })
    const created = await createChecklistItem(actors.advisor, caseId, itemInput, NOW)
    if (!created.ok) throw new Error('create failed')
    const itemId = created.item.id

    expect(
      await uploadCaseDocument(
        actors.client,
        caseId,
        makeFile('a.pdf', pdfBytes()),
        { checklistItemId: new ObjectId().toHexString() },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'item_not_found' })
    expect(
      await uploadCaseDocument(
        actors.client,
        caseId,
        makeFile('a.pdf', pdfBytes()),
        { checklistItemId: 'bad-id' },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'item_not_found' })

    const otherCaseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
    })
    const otherItem = await createChecklistItem(actors.advisor, otherCaseId, itemInput, NOW)
    if (!otherItem.ok) throw new Error('other create failed')
    expect(
      await uploadCaseDocument(
        actors.client,
        caseId,
        makeFile('a.pdf', pdfBytes()),
        { checklistItemId: otherItem.item.id },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'item_not_found' })

    await updateChecklistItem(actors.advisor, itemId, { status: 'verified' }, NOW)
    expect(
      await uploadCaseDocument(
        actors.client,
        caseId,
        makeFile('a.pdf', pdfBytes()),
        { checklistItemId: itemId },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'invalid_status' })
    await updateChecklistItem(actors.advisor, itemId, { status: 'requested' }, NOW)
    await updateChecklistItem(actors.advisor, itemId, { status: 'cancelled' }, NOW)
    expect(
      await uploadCaseDocument(
        actors.client,
        caseId,
        makeFile('a.pdf', pdfBytes()),
        { checklistItemId: itemId },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'invalid_status' })
  })

  it('returns a received item to requested when its last file is deleted', async () => {
    const db = database.db!
    const { ids, actors } = await seedUsers()
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      collaborators: [ids.collaboratorId],
    })
    const created = await createChecklistItem(actors.advisor, caseId, itemInput, NOW)
    if (!created.ok) throw new Error('create failed')
    const itemId = created.item.id
    const one = await uploadCaseDocument(
      actors.client,
      caseId,
      makeFile('one.pdf', pdfBytes('one')),
      { checklistItemId: itemId },
      NOW,
    )
    const two = await uploadCaseDocument(
      actors.client,
      caseId,
      makeFile('two.pdf', pdfBytes('two')),
      { checklistItemId: itemId },
      NOW,
    )
    if (!one.ok || !two.ok) throw new Error('uploads failed')

    // A collaborator can view files but cannot delete someone else's upload.
    expect(await deleteCaseDocumentFile(actors.collaborator, one.file.id, NOW)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(await deleteCaseDocumentFile(actors.outsider, one.file.id, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })

    const firstDelete = await deleteCaseDocumentFile(actors.client, one.file.id, NOW)
    expect(firstDelete.ok).toBe(true)
    let view = await listCaseChecklist(actors.advisor, caseId)
    expect(view?.items.find((entry) => entry.id === itemId)?.status).toBe('received')

    const secondDelete = await deleteCaseDocumentFile(actors.advisor, two.file.id, NOW)
    expect(secondDelete.ok).toBe(true)
    view = await listCaseChecklist(actors.advisor, caseId)
    const item = view?.items.find((entry) => entry.id === itemId)
    expect(item?.status).toBe('requested')
    expect(item?.files).toHaveLength(0)
    expect(item?.history.at(-1)?.action).toBe('fileRemoved')
    expect(await deleteCaseDocumentFile(actors.advisor, two.file.id, NOW)).toEqual({
      ok: false,
      reason: 'not_found',
    })
  })

  it('enforces per-item, per-case and total storage caps', async () => {
    const db = database.db!
    const { ids, actors } = await seedUsers()
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
    })
    const created = await createChecklistItem(actors.advisor, caseId, itemInput, NOW)
    if (!created.ok) throw new Error('create failed')
    const itemId = created.item.id

    const baseFile = {
      caseId,
      clientUserId: ids.clientId,
      checklistItemId: itemId,
      docType: 'payslip',
      title: 'Three payslips',
      filename: 'a.pdf',
      contentType: 'application/pdf',
      size: 10,
      data: Buffer.from('x'),
      uploadedBy: ids.clientId,
      uploadedByRole: 'client',
      uploadedAt: NOW,
    }
    await db
      .collection(CASE_DOCUMENTS_COLLECTION)
      .insertMany(Array.from({ length: MAX_FILES_PER_ITEM }, () => ({ ...baseFile })))
    expect(
      await uploadCaseDocument(
        actors.client,
        caseId,
        makeFile('a.pdf', pdfBytes()),
        { checklistItemId: itemId },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'file_limit' })

    // A different item is still blocked by the per-case file cap of 50.
    const secondItem = await createChecklistItem(actors.advisor, caseId, itemInput, NOW)
    if (!secondItem.ok) throw new Error('second item failed')
    await db.collection(CASE_DOCUMENTS_COLLECTION).insertMany(
      Array.from({ length: MAX_FILES_PER_CASE - MAX_FILES_PER_ITEM }, () => ({
        ...baseFile,
        checklistItemId: null,
      })),
    )
    expect(
      await uploadCaseDocument(
        actors.client,
        caseId,
        makeFile('a.pdf', pdfBytes()),
        { checklistItemId: secondItem.item.id },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'case_limit' })

    // Under both count caps but one huge stored file hits the 100 MB case quota.
    const quotaCaseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
    })
    await db.collection(CASE_DOCUMENTS_COLLECTION).insertOne({
      ...baseFile,
      caseId: quotaCaseId,
      checklistItemId: null,
      size: MAX_CASE_TOTAL_BYTES,
    })
    expect(
      await uploadCaseDocument(actors.client, quotaCaseId, makeFile('a.pdf', pdfBytes()), {}, NOW),
    ).toEqual({ ok: false, reason: 'case_quota' })
  })

  it('keeps client access after revocation while advisor and collaborator lose it', async () => {
    const db = database.db!
    const { ids, actors } = await seedUsers()
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      collaborators: [ids.collaboratorId],
    })
    const created = await createChecklistItem(actors.advisor, caseId, itemInput, NOW)
    if (!created.ok) throw new Error('create failed')
    const uploaded = await uploadCaseDocument(
      actors.client,
      caseId,
      makeFile('a.pdf', pdfBytes()),
      { checklistItemId: created.item.id },
      NOW,
    )
    if (!uploaded.ok) throw new Error('upload failed')

    await db
      .collection('advisor_cases')
      .updateOne({ _id: new ObjectId(caseId) }, { $set: { status: 'revoked' } })

    const clientView = await listCaseChecklist(actors.client, caseId)
    expect(clientView?.items).toHaveLength(1)
    expect(clientView?.canUpload).toBe(true)
    expect(clientView?.canManage).toBe(false)
    expect(await getCaseDocumentFile(actors.client, uploaded.file.id)).not.toBeNull()
    expect(
      await uploadCaseDocument(actors.client, caseId, makeFile('b.pdf', pdfBytes()), {}, NOW),
    ).toMatchObject({ ok: true })
    expect(await deleteCaseDocumentFile(actors.client, uploaded.file.id, NOW)).toMatchObject({
      ok: true,
    })

    expect(await listCaseChecklist(actors.advisor, caseId)).toBeNull()
    expect(await listCaseChecklist(actors.collaborator, caseId)).toBeNull()
    expect(await getCaseDocumentFile(actors.advisor, uploaded.file.id)).toBeNull()
    expect(
      await uploadCaseDocument(actors.advisor, caseId, makeFile('c.pdf', pdfBytes()), {}, NOW),
    ).toEqual({ ok: false, reason: 'not_found' })

    // Admin can still read after revocation, but cannot review or upload.
    const adminView = await listCaseChecklist(actors.admin, caseId)
    expect(adminView?.items).toHaveLength(1)
    expect(adminView?.canManage).toBe(false)
    expect(adminView?.canUpload).toBe(false)
    expect(
      await createChecklistItem(actors.admin, caseId, itemInput, NOW),
    ).toEqual({ ok: false, reason: 'not_found' })
    expect(
      await updateChecklistItem(actors.admin, created.item.id, { status: 'verified' }, NOW),
    ).toEqual({ ok: false, reason: 'not_found' })
  })
})

describe('official document library and purge helpers', () => {
  const baseLibrary = {
    title: 'Mortgage guide',
    publisher: 'Ministry of Housing',
    url: 'https://example.gov.il/guide',
    language: 'he' as const,
  }

  it('lets only admins write and caps the registry at 200 items', async () => {
    const db = database.db!
    const { ids, actors } = await seedUsers()

    expect(await createDocumentLibraryItem(actors.advisor, baseLibrary, NOW)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(await createDocumentLibraryItem(actors.client, baseLibrary, NOW)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    const created = await createDocumentLibraryItem(
      actors.admin,
      { ...baseLibrary, versionLabel: '2026', effectiveDate: '2026-01-01' },
      NOW,
    )
    expect(created.ok).toBe(true)
    if (!created.ok) throw new Error('library create failed')
    expect(created.item.reviewedAt).toEqual(NOW)
    expect(created.item.versionLabel).toBe('2026')

    expect(await listDocumentLibrary()).toHaveLength(1)
    expect(
      await updateDocumentLibraryItem(actors.advisor, created.item.id, baseLibrary, NOW),
    ).toEqual({ ok: false, reason: 'forbidden' })

    const updated = await updateDocumentLibraryItem(
      actors.admin,
      created.item.id,
      { ...baseLibrary, title: 'Updated guide', language: 'en' },
      new Date('2026-12-24T10:00:00.000Z'),
    )
    expect(updated.ok).toBe(true)
    if (!updated.ok) throw new Error('library update failed')
    expect(updated.item.title).toBe('Updated guide')
    expect(updated.item.language).toBe('en')
    expect(updated.item.versionLabel).toBeNull()
    expect(updated.item.reviewedAt).toEqual(new Date('2026-12-24T10:00:00.000Z'))

    expect(
      await updateDocumentLibraryItem(actors.admin, 'missing-id', baseLibrary, NOW),
    ).toEqual({ ok: false, reason: 'not_found' })
    expect(await deleteDocumentLibraryItem(actors.advisor, created.item.id)).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(
      await deleteDocumentLibraryItem(actors.admin, new ObjectId().toHexString()),
    ).toEqual({ ok: false, reason: 'not_found' })
    expect(await deleteDocumentLibraryItem(actors.admin, created.item.id)).toEqual({
      ok: true,
      itemId: created.item.id,
    })
    expect(await listDocumentLibrary()).toHaveLength(0)

    await db.collection(DOCUMENT_LIBRARY_COLLECTION).insertMany(
      Array.from({ length: MAX_LIBRARY_ITEMS }, () => ({
        ...baseLibrary,
        versionLabel: null,
        effectiveDate: null,
        reviewedAt: NOW,
        updatedBy: ids.adminId,
        createdAt: NOW,
        updatedAt: NOW,
      })),
    )
    expect(await createDocumentLibraryItem(actors.admin, baseLibrary, NOW)).toEqual({
      ok: false,
      reason: 'invalid',
    })
  })

  it('removes case documents with a deleted mix and with a deleted account', async () => {
    const db = database.db!
    const { ids, actors } = await seedUsers()

    // Deleting a saved mix removes the case, checklist and files.
    const mixId = new ObjectId().toHexString()
    await db.collection('saved_mixes').insertOne({
      _id: new ObjectId(mixId),
      userId: ids.clientId,
      label: 'Mix',
      termYears: 20,
      tracks: [],
      scenario: null,
      createdAt: NOW,
      updatedAt: NOW,
    })
    const caseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
      mixId,
    })
    const item = await createChecklistItem(actors.advisor, caseId, itemInput, NOW)
    if (!item.ok) throw new Error('item failed')
    const file = await uploadCaseDocument(
      actors.client,
      caseId,
      makeFile('a.pdf', pdfBytes()),
      { checklistItemId: item.item.id },
      NOW,
    )
    if (!file.ok) throw new Error('upload failed')
    expect(await deleteSavedMix(ids.clientId, mixId)).toBe(true)
    expect(await db.collection(CASE_CHECKLIST_COLLECTION).countDocuments({ caseId })).toBe(0)
    expect(await db.collection(CASE_DOCUMENTS_COLLECTION).countDocuments({ caseId })).toBe(0)

    // Deleting the client account removes their case documents.
    const clientCaseId = await insertCase(db, {
      clientUserId: ids.clientId,
      assignedAdvisorId: ids.advisorId,
    })
    const clientItem = await createChecklistItem(actors.advisor, clientCaseId, itemInput, NOW)
    if (!clientItem.ok) throw new Error('client item failed')
    await uploadCaseDocument(
      actors.client,
      clientCaseId,
      makeFile('a.pdf', pdfBytes()),
      { checklistItemId: clientItem.item.id },
      NOW,
    )
    await purgeUserData(ids.clientId)
    expect(
      await db.collection(CASE_CHECKLIST_COLLECTION).countDocuments({ clientUserId: ids.clientId }),
    ).toBe(0)
    expect(
      await db.collection(CASE_DOCUMENTS_COLLECTION).countDocuments({ clientUserId: ids.clientId }),
    ).toBe(0)

    // A file uploaded by an advisor on another client's active case stays after
    // that advisor's account is deleted (the case is reassigned first).
    const otherClientId = new ObjectId().toHexString()
    const otherAdvisorId = new ObjectId().toHexString()
    const activeCaseId = await insertCase(db, {
      clientUserId: otherClientId,
      assignedAdvisorId: ids.advisorId,
    })
    const activeItem = await createChecklistItem(actors.advisor, activeCaseId, itemInput, NOW)
    if (!activeItem.ok) throw new Error('active item failed')
    const advisorUpload = await uploadCaseDocument(
      actors.advisor,
      activeCaseId,
      makeFile('advisor.pdf', pdfBytes()),
      {},
      NOW,
    )
    if (!advisorUpload.ok) throw new Error('advisor upload failed')
    await db.collection('advisor_cases').updateOne(
      { _id: new ObjectId(activeCaseId) },
      { $set: { assignedAdvisorId: otherAdvisorId } },
    )
    await purgeUserData(ids.advisorId)
    expect(
      await db.collection(CASE_DOCUMENTS_COLLECTION).countDocuments({ caseId: activeCaseId }),
    ).toBe(1)
    expect(
      await db.collection(CASE_CHECKLIST_COLLECTION).countDocuments({ caseId: activeCaseId }),
    ).toBe(1)
  })
})
