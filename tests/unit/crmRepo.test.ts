import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import { createSavedMix, deleteSavedMix, updateSavedMix } from '@/server/mixes/repo'
import { createCaseNote, listCaseNotes } from '@/server/cases/notes'
import { purgeUserData } from '@/server/auth/deleteAccount'
import type { SavedMixInput } from '@/server/mixes/schema'
import {
  acceptAdvisorCase,
  addCaseCollaborator,
  addCaseNoteForAdvisorCase,
  createAdvisorCase,
  findClientMixOptions,
  getAdvisorCaseDetail,
  getAdvisorPipeline,
  listAdvisorCases,
  listCaseNotesForAdvisorCase,
  listClientCaseShares,
  removeCaseCollaborator,
  revokeAdvisorCase,
  saveAdvisorPipeline,
  updateAdvisorCase,
} from '@/server/crm/repo'
import type { CaseAccessInput } from '@/server/crm/schema'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = new MongoClient(mongo.getUri())
  await client.connect()
  database.db = client.db('crm-repo-test')
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

beforeEach(async () => {
  const db = database.db!
  for (const collection of await db.collections()) {
    await collection.deleteMany({})
  }
})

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
    createdAt: new Date(),
    updatedAt: new Date(),
  })
  return String(result.insertedId)
}

async function newMix(userId: string, label = 'First home'): Promise<string> {
  const saved = await createSavedMix(userId, { ...MIX, label })
  if (!saved.ok) throw new Error('mix save failed')
  return saved.mix.id
}

async function shareMix(clientActor: CaseAccessInput, mixId: string, advisorEmail: string) {
  return createAdvisorCase(clientActor, { mixId, advisorEmail, consent: true })
}

describe('advisor pipeline settings', () => {
  it('returns defaults and persists add, rename, reorder and remove', async () => {
    const db = database.db!
    const advisorId = await seedUser(db, 'advisor@example.com', 'advisor')
    expect((await getAdvisorPipeline(advisorId)).map((stage) => stage.id)).toEqual([
      'new',
      'documents',
      'offers',
      'submitted',
      'approved',
      'closed',
    ])

    const saved = await saveAdvisorPipeline(advisorId, [
      { id: 'new', name: 'Intake' },
      { name: 'Collect docs' },
      { id: 'closed', name: null },
    ])
    expect(saved.ok).toBe(true)
    if (!saved.ok) throw new Error('pipeline save failed')
    expect(saved.stages[0]).toEqual({ id: 'new', name: 'Intake' })
    expect(saved.stages[1].id).toMatch(/^s_[a-f0-9]{12}$/)
    expect(saved.stages[2]).toEqual({ id: 'closed', name: null })

    const reloaded = await getAdvisorPipeline(advisorId)
    expect(reloaded.map((stage) => stage.name)).toEqual(['Intake', 'Collect docs', null])
  })

  it('refuses to remove a stage still used by a case and isolates pipelines per advisor', async () => {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.com', 'client')
    const advisorId = await seedUser(db, 'advisor@example.com', 'advisor')
    const otherAdvisorId = await seedUser(db, 'other@example.com', 'advisor')
    const mixId = await newMix(clientId)
    const created = await shareMix({ id: clientId, role: 'client' }, mixId, 'advisor@example.com')
    expect(created.ok).toBe(true)

    const refused = await saveAdvisorPipeline(advisorId, [{ id: 'documents', name: null }])
    expect(refused).toEqual({ ok: false, reason: 'stage_in_use' })
    expect((await getAdvisorPipeline(advisorId))[0].id).toBe('new')

    // Another advisor's pipeline is not affected by the first advisor's cases.
    await saveAdvisorPipeline(otherAdvisorId, [{ name: 'Only stage' }])
    const other = await getAdvisorPipeline(otherAdvisorId)
    expect(other).toHaveLength(1)
    expect(other[0].name).toBe('Only stage')
  })
})

describe('client share, advisor acceptance and access boundaries', () => {
  it('creates a pending share for the assigned advisor only and accepts once', async () => {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.com', 'client', 'Dana Client')
    const advisorId = await seedUser(db, 'advisor@example.com', 'advisor', 'Avi Advisor')
    const otherAdvisorId = await seedUser(db, 'other@example.com', 'advisor')
    const mixId = await newMix(clientId, 'Dana first home')
    const created = await shareMix({ id: clientId, role: 'client' }, mixId, 'ADVISOR@example.com')
    expect(created).toMatchObject({ ok: true, status: 'pending', stageId: 'new' })
    if (!created.ok) throw new Error('share failed')

    const pending = await getAdvisorCaseDetail({ id: advisorId, role: 'advisor' }, created.caseId)
    expect(pending?.status).toBe('pending')
    expect(pending?.clientEmail).toBe('client@example.com')
    expect(pending?.clientName).toBe('Dana Client')
    expect(pending?.mix?.label).toBe('Dana first home')
    expect(pending?.access).toBe('assignedAdvisor')

    expect(
      await getAdvisorCaseDetail({ id: otherAdvisorId, role: 'advisor' }, created.caseId),
    ).toBeNull()
    expect(await acceptAdvisorCase({ id: otherAdvisorId, role: 'advisor' }, created.caseId)).toEqual(
      { ok: false, reason: 'not_found' },
    )

    const accepted = await acceptAdvisorCase({ id: advisorId, role: 'advisor' }, created.caseId)
    expect(accepted).toEqual({ ok: true, caseId: created.caseId, status: 'active' })
    expect(await acceptAdvisorCase({ id: advisorId, role: 'advisor' }, created.caseId)).toEqual({
      ok: false,
      reason: 'not_pending',
    })

    const active = await getAdvisorCaseDetail({ id: advisorId, role: 'advisor' }, created.caseId)
    expect(active?.acceptedAt).toBeInstanceOf(Date)
    expect(active?.history.map((entry) => entry.action)).toEqual(['created', 'accepted'])
  })

  it('requires consent, a real advisor account, an owned mix and no duplicates', async () => {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.com', 'client')
    const advisorId = await seedUser(db, 'advisor@example.com', 'advisor')
    const otherClientId = await seedUser(db, 'other@example.com', 'client')
    await seedUser(db, 'plain@example.com', 'client')
    const mixId = await newMix(clientId)
    const foreignMixId = await newMix(otherClientId)

    expect(await createAdvisorCase({ id: clientId, role: 'client' }, { mixId, advisorEmail: 'advisor@example.com' })).toEqual({
      ok: false,
      reason: 'consent_required',
    })
    expect(await shareMix({ id: clientId, role: 'client' }, mixId, 'plain@example.com')).toEqual({
      ok: false,
      reason: 'advisor_not_found',
    })
    expect(await shareMix({ id: clientId, role: 'client' }, mixId, 'missing@example.com')).toEqual({
      ok: false,
      reason: 'advisor_not_found',
    })
    expect(await shareMix({ id: clientId, role: 'client' }, foreignMixId, 'advisor@example.com')).toEqual({
      ok: false,
      reason: 'mix_not_found',
    })
    expect(
      await createAdvisorCase(
        { id: clientId, role: 'client' },
        { mixId, advisorEmail: 'advisor@example.com', clientEmail: 'other@example.com', consent: true },
      ),
    ).toEqual({ ok: false, reason: 'forbidden' })
    expect(
      await createAdvisorCase(
        { id: advisorId, role: 'advisor' },
        { mixId, advisorEmail: 'advisor@example.com', consent: true },
      ),
    ).toEqual({ ok: false, reason: 'forbidden' })

    expect((await shareMix({ id: clientId, role: 'client' }, mixId, 'advisor@example.com')).ok).toBe(
      true,
    )
    expect(await shareMix({ id: clientId, role: 'client' }, mixId, 'advisor@example.com')).toEqual({
      ok: false,
      reason: 'already_shared',
    })
    // A second advisor can be asked about the same mix for a second opinion.
    const secondAdvisorId = await seedUser(db, 'second@example.com', 'advisor')
    expect(
      (await shareMix({ id: clientId, role: 'client' }, mixId, 'second@example.com')).ok,
    ).toBe(true)
    expect(secondAdvisorId).toBeTruthy()
  })

  it('lets an admin create an active case for a client and view every case', async () => {
    const db = database.db!
    const adminId = await seedUser(db, 'admin@example.com', 'admin')
    const clientId = await seedUser(db, 'client@example.com', 'client')
    const advisorId = await seedUser(db, 'advisor@example.com', 'advisor')
    const mixId = await newMix(clientId)
    const created = await createAdvisorCase(
      { id: adminId, role: 'admin' },
      { mixId, advisorEmail: 'advisor@example.com', clientEmail: 'client@example.com' },
    )
    expect(created.ok).toBe(true)
    if (!created.ok) throw new Error('admin create failed')
    expect(created.status).toBe('active')

    const asAdvisor = await getAdvisorCaseDetail({ id: advisorId, role: 'advisor' }, created.caseId)
    expect(asAdvisor?.status).toBe('active')
    expect(asAdvisor?.acceptedAt).toBeNull()

    const adminList = await listAdvisorCases(
      { id: adminId, role: 'admin' },
      { q: '', page: 1, pageSize: 10, stageId: null },
    )
    expect(adminList.total).toBe(1)
    expect(adminList.cases[0].clientEmail).toBe('client@example.com')

    // Admin-created cases must target a real client account, never an advisor or admin.
    expect(
      await createAdvisorCase(
        { id: adminId, role: 'admin' },
        { mixId, advisorEmail: 'advisor@example.com', clientEmail: 'advisor@example.com' },
      ),
    ).toEqual({ ok: false, reason: 'client_not_found' })
    expect(
      await createAdvisorCase(
        { id: adminId, role: 'admin' },
        { mixId, advisorEmail: 'advisor@example.com', clientEmail: 'admin@example.com' },
      ),
    ).toEqual({ ok: false, reason: 'client_not_found' })
  })
})

describe('admin client mix lookup', () => {
  it('returns a client labels by email and null for an unknown account', async () => {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.com', 'client', 'Dana')
    const mixId = await newMix(clientId, 'Dana first home')
    const options = await findClientMixOptions(' CLIENT@Example.com ')
    expect(options).toEqual({
      client: { email: 'client@example.com', name: 'Dana' },
      mixes: [{ id: mixId, label: 'Dana first home' }],
    })
    expect(await findClientMixOptions('missing@example.com')).toBeNull()

    await seedUser(db, 'advisor@example.com', 'advisor', 'Avi')
    await seedUser(db, 'admin@example.com', 'admin', 'Root')
    expect(await findClientMixOptions('advisor@example.com')).toBeNull()
    expect(await findClientMixOptions('admin@example.com')).toBeNull()
  })
})

describe('private notes, collaborators, revocation and reassignment', () => {
  it('lets case participants add notes without exposing the owner route to outsiders', async () => {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.com', 'client')
    const advisorId = await seedUser(db, 'advisor@example.com', 'advisor')
    const collaboratorId = await seedUser(db, 'collab@example.com', 'advisor')
    const outsiderId = await seedUser(db, 'outsider@example.com', 'advisor')
    const mixId = await newMix(clientId)
    const created = await shareMix({ id: clientId, role: 'client' }, mixId, 'advisor@example.com')
    if (!created.ok) throw new Error('share failed')
    await acceptAdvisorCase({ id: advisorId, role: 'advisor' }, created.caseId)

    expect(
      (await addCaseCollaborator({ id: advisorId, role: 'advisor' }, created.caseId, 'collab@example.com'))
        .ok,
    ).toBe(true)
    expect(
      await addCaseCollaborator({ id: advisorId, role: 'advisor' }, created.caseId, 'collab@example.com'),
    ).toEqual({ ok: false, reason: 'already_collaborator' })
    expect(
      await addCaseCollaborator({ id: outsiderId, role: 'advisor' }, created.caseId, 'outsider@example.com'),
    ).toEqual({ ok: false, reason: 'not_found' })

    await createCaseNote(clientId, mixId, 'Client note')
    const advisorNote = await addCaseNoteForAdvisorCase(
      { id: advisorId, role: 'advisor' },
      created.caseId,
      'Advisor follow-up',
    )
    expect(advisorNote.ok).toBe(true)
    const collabNote = await addCaseNoteForAdvisorCase(
      { id: collaboratorId, role: 'advisor' },
      created.caseId,
      'Collab note',
    )
    expect(collabNote.ok).toBe(true)
    expect(
      await addCaseNoteForAdvisorCase({ id: outsiderId, role: 'advisor' }, created.caseId, 'Nope'),
    ).toEqual({ ok: false, reason: 'not_found' })

    const listed = await listCaseNotesForAdvisorCase(
      { id: collaboratorId, role: 'advisor' },
      created.caseId,
    )
    expect(listed?.clientUserId).toBe(clientId)
    expect(listed?.notes.map((note) => [note.body, note.authorId])).toEqual([
      ['Client note', clientId],
      ['Advisor follow-up', advisorId],
      ['Collab note', collaboratorId],
    ])
    expect(await listCaseNotesForAdvisorCase({ id: outsiderId, role: 'advisor' }, created.caseId)).toBeNull()
    // The owner-scoped client route still only sees the owner's notes for their own mix.
    expect((await listCaseNotes(clientId, mixId))?.map((note) => note.body)).toHaveLength(3)
    expect(await listCaseNotes(outsiderId, mixId)).toBeNull()

    // A collaborator can read and add notes but cannot change workflow fields.
    expect(
      await updateAdvisorCase({ id: collaboratorId, role: 'advisor' }, created.caseId, {
        nextAction: 'Call client',
      }),
    ).toEqual({ ok: false, reason: 'forbidden' })
    expect(
      await addCaseCollaborator({ id: collaboratorId, role: 'advisor' }, created.caseId, 'outsider@example.com'),
    ).toEqual({ ok: false, reason: 'forbidden' })
  })

  it('removes collaborator access immediately and lets a collaborator leave', async () => {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.com', 'client')
    const advisorId = await seedUser(db, 'advisor@example.com', 'advisor')
    const collaboratorId = await seedUser(db, 'collab@example.com', 'advisor')
    const mixId = await newMix(clientId)
    const created = await shareMix({ id: clientId, role: 'client' }, mixId, 'advisor@example.com')
    if (!created.ok) throw new Error('share failed')
    await acceptAdvisorCase({ id: advisorId, role: 'advisor' }, created.caseId)
    await addCaseCollaborator({ id: advisorId, role: 'advisor' }, created.caseId, 'collab@example.com')

    expect(
      (await getAdvisorCaseDetail({ id: collaboratorId, role: 'advisor' }, created.caseId))?.access,
    ).toBe('collaborator')
    expect(
      await removeCaseCollaborator({ id: collaboratorId, role: 'advisor' }, created.caseId, collaboratorId),
    ).toEqual({ ok: true, caseId: created.caseId, removed: true })
    expect(
      await getAdvisorCaseDetail({ id: collaboratorId, role: 'advisor' }, created.caseId),
    ).toBeNull()
    expect(
      await updateAdvisorCase({ id: collaboratorId, role: 'advisor' }, created.caseId, {
        nextAction: 'Still here?',
      }),
    ).toEqual({ ok: false, reason: 'not_found' })

    // Re-add and remove by the assigned advisor.
    await addCaseCollaborator({ id: advisorId, role: 'advisor' }, created.caseId, 'collab@example.com')
    await removeCaseCollaborator({ id: advisorId, role: 'advisor' }, created.caseId, collaboratorId)
    expect(
      await removeCaseCollaborator({ id: advisorId, role: 'advisor' }, created.caseId, collaboratorId),
    ).toEqual({ ok: false, reason: 'not_found' })
  })

  it('revokes the whole share for the client and hides the case from every advisor next request', async () => {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.com', 'client')
    const advisorId = await seedUser(db, 'advisor@example.com', 'advisor')
    const collaboratorId = await seedUser(db, 'collab@example.com', 'advisor')
    const mixId = await newMix(clientId)
    const created = await shareMix({ id: clientId, role: 'client' }, mixId, 'advisor@example.com')
    if (!created.ok) throw new Error('share failed')
    await acceptAdvisorCase({ id: advisorId, role: 'advisor' }, created.caseId)
    await addCaseCollaborator({ id: advisorId, role: 'advisor' }, created.caseId, 'collab@example.com')

    // Only the client owner or admin can revoke; the assigned advisor cannot.
    expect(
      await revokeAdvisorCase({ id: advisorId, role: 'advisor' }, created.caseId),
    ).toEqual({ ok: false, reason: 'forbidden' })
    expect(
      await revokeAdvisorCase({ id: clientId, role: 'client' }, created.caseId),
    ).toEqual({ ok: true, caseId: created.caseId, status: 'revoked', alreadyRevoked: false })
    expect(
      await revokeAdvisorCase({ id: clientId, role: 'client' }, created.caseId),
    ).toEqual({ ok: true, caseId: created.caseId, status: 'revoked', alreadyRevoked: true })

    expect(await getAdvisorCaseDetail({ id: advisorId, role: 'advisor' }, created.caseId)).toBeNull()
    expect(
      await getAdvisorCaseDetail({ id: collaboratorId, role: 'advisor' }, created.caseId),
    ).toBeNull()
    expect(
      await updateAdvisorCase({ id: advisorId, role: 'advisor' }, created.caseId, {
        nextAction: 'After revoke',
      }),
    ).toEqual({ ok: false, reason: 'not_found' })
    expect(
      await addCaseNoteForAdvisorCase({ id: advisorId, role: 'advisor' }, created.caseId, 'Nope'),
    ).toEqual({ ok: false, reason: 'not_found' })

    // Advisor list excludes revoked cases.
    const list = await listAdvisorCases(
      { id: advisorId, role: 'advisor' },
      { q: '', page: 1, pageSize: 10, stageId: null },
    )
    expect(list.total).toBe(0)

    // Client still sees the share history with revoked status and can re-share later.
    const shares = await listClientCaseShares(clientId)
    expect(shares[0].status).toBe('revoked')
    expect(shares[0].advisorEmail).toBe('advisor@example.com')
    const reshared = await shareMix({ id: clientId, role: 'client' }, mixId, 'advisor@example.com')
    expect(reshared.ok).toBe(true)
  })

  it('reassigns a case, revokes the old assignee and adapts the stage to the new pipeline', async () => {
    const db = database.db!
    const adminId = await seedUser(db, 'admin@example.com', 'admin')
    const clientId = await seedUser(db, 'client@example.com', 'client')
    const advisorId = await seedUser(db, 'advisor@example.com', 'advisor')
    const newAdvisorId = await seedUser(db, 'new@example.com', 'advisor')
    const mixId = await newMix(clientId)
    const created = await shareMix({ id: clientId, role: 'client' }, mixId, 'advisor@example.com')
    if (!created.ok) throw new Error('share failed')
    await acceptAdvisorCase({ id: advisorId, role: 'advisor' }, created.caseId)
    await addCaseCollaborator({ id: advisorId, role: 'advisor' }, created.caseId, 'new@example.com')

    // Move the case to a custom stage so the current stage is not in the new advisor's pipeline.
    const custom = await saveAdvisorPipeline(advisorId, [
      { id: 'new', name: 'Intake' },
      { name: 'Docs' },
    ])
    if (!custom.ok) throw new Error('pipeline failed')
    const stageId = custom.stages[1].id
    const staged = await updateAdvisorCase({ id: advisorId, role: 'advisor' }, created.caseId, {
      stageId,
      nextAction: 'Send documents',
    })
    expect(staged).toMatchObject({ ok: true, changed: true, stageId, nextAction: 'Send documents' })
    expect(
      await updateAdvisorCase({ id: advisorId, role: 'advisor' }, created.caseId, {
        stageId: 'does-not-exist',
      }),
    ).toEqual({ ok: false, reason: 'invalid_stage' })

    await saveAdvisorPipeline(newAdvisorId, [{ name: 'New intake' }, { name: 'New closing' }])
    const reassigned = await updateAdvisorCase({ id: advisorId, role: 'advisor' }, created.caseId, {
      assignedAdvisorEmail: 'new@example.com',
    })
    expect(reassigned.ok).toBe(true)
    if (!reassigned.ok) throw new Error('reassign failed')
    expect(reassigned.assignedAdvisorId).toBe(newAdvisorId)
    expect(reassigned.stageId).not.toBe(stageId)
    expect(reassigned.nextAction).toBe('Send documents')

    // Old assignee loses access; new assignee gains it; old collaborator entry is removed.
    expect(await getAdvisorCaseDetail({ id: advisorId, role: 'advisor' }, created.caseId)).toBeNull()
    const newDetail = await getAdvisorCaseDetail({ id: newAdvisorId, role: 'advisor' }, created.caseId)
    expect(newDetail?.access).toBe('assignedAdvisor')
    expect(newDetail?.collaborators).toEqual([])
    expect(
      (await getAdvisorPipeline(newAdvisorId)).some((stage) => stage.id === newDetail?.stageId),
    ).toBe(true)

    // Admin can reassign too, and an unknown advisor email is rejected.
    expect(
      await updateAdvisorCase({ id: adminId, role: 'admin' }, created.caseId, {
        assignedAdvisorEmail: 'missing@example.com',
      }),
    ).toEqual({ ok: false, reason: 'advisor_not_found' })
    const back = await updateAdvisorCase({ id: adminId, role: 'admin' }, created.caseId, {
      assignedAdvisorEmail: 'advisor@example.com',
    })
    expect(back.ok).toBe(true)
    expect(await getAdvisorCaseDetail({ id: newAdvisorId, role: 'advisor' }, created.caseId)).toBeNull()
  })
})

describe('search, pagination and source-record consistency', () => {
  it('searches by client email or name, mix label and next action with pagination', async () => {
    const db = database.db!
    const advisorId = await seedUser(db, 'advisor@example.com', 'advisor')
    const ids: string[] = []
    for (let i = 0; i < 7; i += 1) {
      const clientEmail = `client${i}@example.com`
      const clientId = await seedUser(db, clientEmail, 'client', i === 2 ? 'Special Name' : `Client ${i}`)
      const mixId = await newMix(clientId, i === 3 ? 'Sea view apartment' : `Mix ${i}`)
      const created = await shareMix({ id: clientId, role: 'client' }, mixId, 'advisor@example.com')
      if (!created.ok) throw new Error('share failed')
      ids.push(created.caseId)
    }
    const firstCase = ids[0]
    await updateAdvisorCase({ id: advisorId, role: 'advisor' }, firstCase, {
      nextAction: 'Wait for appraisal',
    })

    const page1 = await listAdvisorCases(
      { id: advisorId, role: 'advisor' },
      { q: '', page: 1, pageSize: 5, stageId: null },
    )
    expect(page1.total).toBe(7)
    expect(page1.cases).toHaveLength(5)
    expect(page1.hasMore).toBe(true)
    const page2 = await listAdvisorCases(
      { id: advisorId, role: 'advisor' },
      { q: '', page: 2, pageSize: 5, stageId: null },
    )
    expect(page2.cases).toHaveLength(2)
    expect(page2.hasMore).toBe(false)
    expect(new Set([...page1.cases, ...page2.cases].map((c) => c.id)).size).toBe(7)

    const byEmail = await listAdvisorCases(
      { id: advisorId, role: 'advisor' },
      { q: 'CLIENT1@example', page: 1, pageSize: 10, stageId: null },
    )
    expect(byEmail.cases.map((c) => c.clientEmail)).toEqual(['client1@example.com'])

    const byName = await listAdvisorCases(
      { id: advisorId, role: 'advisor' },
      { q: 'special name', page: 1, pageSize: 10, stageId: null },
    )
    expect(byName.cases.map((c) => c.clientEmail)).toEqual(['client2@example.com'])

    const byLabel = await listAdvisorCases(
      { id: advisorId, role: 'advisor' },
      { q: 'sea view', page: 1, pageSize: 10, stageId: null },
    )
    expect(byLabel.cases.map((c) => c.mixLabel)).toEqual(['Sea view apartment'])

    const byAction = await listAdvisorCases(
      { id: advisorId, role: 'advisor' },
      { q: 'appraisal', page: 1, pageSize: 10, stageId: null },
    )
    expect(byAction.cases.map((c) => c.id)).toEqual([firstCase])

    const byStage = await listAdvisorCases(
      { id: advisorId, role: 'advisor' },
      { q: '', page: 1, pageSize: 10, stageId: 'closed' },
    )
    expect(byStage.total).toBe(0)

    const regexSafe = await listAdvisorCases(
      { id: advisorId, role: 'advisor' },
      { q: '[', page: 1, pageSize: 10, stageId: null },
    )
    expect(regexSafe.total).toBe(0)
  })

  it('reads the client mix live and closes access when the mix is deleted', async () => {
    const db = database.db!
    const clientId = await seedUser(db, 'client@example.com', 'client')
    const advisorId = await seedUser(db, 'advisor@example.com', 'advisor')
    const mixId = await newMix(clientId, 'Before edit')
    const created = await shareMix({ id: clientId, role: 'client' }, mixId, 'advisor@example.com')
    if (!created.ok) throw new Error('share failed')
    const detail = await getAdvisorCaseDetail({ id: advisorId, role: 'advisor' }, created.caseId)
    expect(detail?.mix?.label).toBe('Before edit')

    // Updating the source mix is reflected in the case without touching the case record.
    const updated = await updateSavedMix(clientId, mixId, { ...MIX, label: 'Updated label' })
    expect(updated.ok).toBe(true)
    const reloaded = await getAdvisorCaseDetail({ id: advisorId, role: 'advisor' }, created.caseId)
    expect(reloaded?.mix?.label).toBe('Updated label')
    // Delete the original mix: the case must disappear for everyone's next request.
    expect(await deleteSavedMix(clientId, mixId)).toBe(true)
    expect(await getAdvisorCaseDetail({ id: advisorId, role: 'advisor' }, created.caseId)).toBeNull()
    expect(await db.collection('advisor_cases').countDocuments({ mixId })).toBe(0)
  })
})

describe('account deletion purge for CRM rows', () => {
  it('purges cases and pipelines tied to a deleted account and leaves others', async () => {
    const db = database.db!
    const advisorId = await seedUser(db, 'advisor@example.com', 'advisor')
    const clientId = await seedUser(db, 'client@example.com', 'client')
    const otherClientId = await seedUser(db, 'other@example.com', 'client')
    const otherAdvisorId = await seedUser(db, 'other-advisor@example.com', 'advisor')
    await saveAdvisorPipeline(advisorId, [{ name: 'Only stage' }])
    const mixA = await newMix(clientId)
    const mixB = await newMix(otherClientId)
    const caseA = await shareMix({ id: clientId, role: 'client' }, mixA, 'advisor@example.com')
    const caseB = await shareMix({ id: otherClientId, role: 'client' }, mixB, 'other-advisor@example.com')
    if (!caseA.ok || !caseB.ok) throw new Error('share failed')

    // Deleting the advisor removes their assigned case and pipeline, not the other case.
    await purgeUserData(advisorId)
    expect(await getAdvisorCaseDetail({ id: otherAdvisorId, role: 'advisor' }, caseB.caseId)).not.toBeNull()
    expect(await db.collection('advisor_cases').countDocuments({ assignedAdvisorId: advisorId })).toBe(0)
    expect(await db.collection('advisor_pipelines').countDocuments({ userId: advisorId })).toBe(0)

    // Deleting a client removes their case and their saved mixes.
    await purgeUserData(otherClientId)
    expect(await db.collection('advisor_cases').countDocuments({ clientUserId: otherClientId })).toBe(0)
    expect(await db.collection('saved_mixes').countDocuments({ userId: otherClientId })).toBe(0)
  })
})
