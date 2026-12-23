import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import { createSavedMix, deleteSavedMix, findSavedMix } from '@/server/mixes/repo'
import { createCaseNote, deleteCaseNote, listCaseNotes, updateCaseNote } from '@/server/cases/notes'
import { purgeUserData } from '@/server/auth/deleteAccount'
import type { SavedMixInput } from '@/server/mixes/schema'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = new MongoClient(mongo.getUri())
  await client.connect()
  database.db = client.db('case-notes-test')
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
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

async function newMix(userId: string, label = 'First home'): Promise<string> {
  const saved = await createSavedMix(userId, { ...MIX, label })
  if (!saved.ok) throw new Error('mix save failed')
  return saved.mix.id
}

describe('case notes ownership and lifecycle', () => {
  it('creates, lists and updates dated notes for an owned mix', async () => {
    const mixId = await newMix('alice')
    const first = await createCaseNote('alice', mixId, 'First note')
    expect(first.ok).toBe(true)
    if (!first.ok) throw new Error('note create failed')

    const second = await createCaseNote('alice', mixId, 'Second note')
    expect(second.ok).toBe(true)

    const notes = await listCaseNotes('alice', mixId)
    expect(notes?.map((note) => note.body)).toEqual(['First note', 'Second note'])
    expect(notes?.[0].createdAt).toBeInstanceOf(Date)
    expect(notes?.[0].updatedAt.getTime()).toBe(notes?.[0].createdAt.getTime())

    const updated = await updateCaseNote('alice', first.note.id, 'First note edited')
    expect(updated?.body).toBe('First note edited')
    expect(updated!.updatedAt.getTime()).toBeGreaterThanOrEqual(first.note.createdAt.getTime())
  })

  it('denies another user every read, create, edit and delete by mix or note id', async () => {
    const mixId = await newMix('owner-a', 'Owned mix')
    const created = await createCaseNote('owner-a', mixId, 'Private note')
    if (!created.ok) throw new Error('note create failed')

    expect(await listCaseNotes('owner-b', mixId)).toBeNull()
    expect(await createCaseNote('owner-b', mixId, 'Intruder note')).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(await updateCaseNote('owner-b', created.note.id, 'Tampered')).toBeNull()
    expect(await deleteCaseNote('owner-b', created.note.id)).toBe(false)
    expect((await listCaseNotes('owner-a', mixId))?.map((note) => note.body)).toEqual([
      'Private note',
    ])
  })

  it('answers not found for malformed ids and missing mixes', async () => {
    expect(await listCaseNotes('alice', 'not-an-object-id')).toBeNull()
    expect(await createCaseNote('alice', 'not-an-object-id', 'Note')).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(await updateCaseNote('alice', 'not-an-object-id', 'Note')).toBeNull()
    expect(await deleteCaseNote('alice', 'not-an-object-id')).toBe(false)
  })

  it('ignores the mix owner for notes authored by someone else, while legacy notes stay editable', async () => {
    const mixId = await newMix('owner-author', 'Shared case')
    const advisorNote = await createCaseNote('owner-author', mixId, 'Advisor note', 'advisor-1')
    if (!advisorNote.ok) throw new Error('note create failed')

    expect(advisorNote.note.authorId).toBe('advisor-1')
    expect((await listCaseNotes('owner-author', mixId))?.map((note) => note.authorId)).toEqual([
      'advisor-1',
    ])
    expect(await updateCaseNote('owner-author', advisorNote.note.id, 'Tampered')).toBeNull()
    expect(await deleteCaseNote('owner-author', advisorNote.note.id)).toBe(false)

    const legacy = await database.db!.collection('case_notes').insertOne({
      userId: 'owner-author',
      mixId,
      body: 'Legacy note',
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    const legacyId = legacy.insertedId.toHexString()
    expect((await listCaseNotes('owner-author', mixId))?.map((note) => note.authorId)).toContain(
      'owner-author',
    )
    expect((await updateCaseNote('owner-author', legacyId, 'Legacy edited'))?.body).toBe(
      'Legacy edited',
    )
    expect(await deleteCaseNote('owner-author', legacyId)).toBe(true)
  })

  it('deletes a note only for its owner', async () => {
    const mixId = await newMix('deleter')
    const created = await createCaseNote('deleter', mixId, 'To delete')
    if (!created.ok) throw new Error('note create failed')

    expect(await deleteCaseNote('deleter', created.note.id)).toBe(true)
    expect(await listCaseNotes('deleter', mixId)).toEqual([])
  })

  it('removes the mix notes when the owner deletes the mix', async () => {
    const mixId = await newMix('cascade')
    await createCaseNote('cascade', mixId, 'Goes with the mix')
    await createCaseNote('cascade', mixId, 'Also goes')

    expect(await findSavedMix('cascade', mixId)).not.toBeNull()
    expect(await deleteSavedMix('cascade', mixId)).toBe(true)
    expect(await database.db!.collection('case_notes').countDocuments({ mixId })).toBe(0)
  })

  it('purges case notes when the account is deleted, leaving other users untouched', async () => {
    const aliceMix = await newMix('purge-a')
    const bobMix = await newMix('purge-b')
    await createCaseNote('purge-a', aliceMix, 'Alice note')
    await createCaseNote('purge-b', bobMix, 'Bob note')

    await purgeUserData('purge-a')

    expect(await database.db!.collection('case_notes').countDocuments({ userId: 'purge-a' })).toBe(0)
    expect((await listCaseNotes('purge-b', bobMix))?.map((note) => note.body)).toEqual([
      'Bob note',
    ])
  })
})
