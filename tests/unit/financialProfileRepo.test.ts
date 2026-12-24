import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import {
  deleteFinancialProfile,
  getFinancialProfile,
  saveFinancialProfile,
} from '@/server/profile/repo'
import { purgeUserData } from '@/server/auth/deleteAccount'
import type { FinancialProfileInput } from '@/server/profile/schema'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = new MongoClient(mongo.getUri())
  await client.connect()
  database.db = client.db('financial-profile-test')
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

const ID1 = '22222222-2222-4222-8222-222222222222'
const ID2 = '22222222-2222-4222-8222-333333333333'

const INPUT: FinancialProfileInput = {
  mortgages: [
    {
      id: ID1,
      label: 'Home mortgage',
      lender: 'Bank',
      trackType: 'prime',
      balance: 900000,
      annualRatePercent: 5.1,
      monthlyPayment: null,
      resetDate: null,
      resetReminder: false,
      endDate: null,
      provenance: { asOfDate: '2026-12-01', lastVerifiedAt: null },
    },
  ],
  otherLoans: [],
  pensions: [],
  insurances: [],
  properties: [
    {
      id: ID2,
      label: 'Flat',
      estimatedValue: 1500000,
      provenance: { asOfDate: null, lastVerifiedAt: null },
    },
  ],
  incomes: [],
}

describe('financial profile repository', () => {
  it('saves and reloads the profile with manual provenance and preserved unknowns', async () => {
    const saved = await saveFinancialProfile('alice', INPUT)
    expect(saved.mortgages[0].provenance.source).toBe('manual')
    expect(saved.mortgages[0].monthlyPayment).toBeNull()
    expect(saved.mortgages[0].resetDate).toBeNull()
    expect(saved.properties[0].provenance).toEqual({
      source: 'manual',
      asOfDate: null,
      lastVerifiedAt: null,
    })

    const loaded = await getFinancialProfile('alice')
    expect(loaded).not.toBeNull()
    expect(loaded!.mortgages).toEqual(saved.mortgages)
    expect(loaded!.properties).toEqual(saved.properties)
    expect(loaded!.updatedAt).toBeInstanceOf(Date)
  })

  it('replaces the whole profile on the next save instead of merging', async () => {
    await saveFinancialProfile('replace-user', INPUT)
    const next: FinancialProfileInput = {
      mortgages: [],
      otherLoans: [
        {
          id: ID2,
          label: 'Car loan',
          balance: 40000,
          annualRatePercent: null,
          monthlyPayment: 900,
          endDate: '2028-01-01',
          provenance: { asOfDate: '2026-12-20', lastVerifiedAt: '2026-12-21' },
        },
      ],
      pensions: [],
      insurances: [],
      properties: [],
      incomes: [],
    }
    const saved = await saveFinancialProfile('replace-user', next)
    expect(saved.mortgages).toEqual([])
    const loaded = await getFinancialProfile('replace-user')
    expect(loaded!.mortgages).toEqual([])
    expect(loaded!.otherLoans.map((loan) => loan.label)).toEqual(['Car loan'])
  })

  it('scopes every read, save and delete to its owner', async () => {
    await saveFinancialProfile('owner-a', INPUT)

    expect(await getFinancialProfile('owner-b')).toBeNull()
    await saveFinancialProfile('owner-b', { ...INPUT, mortgages: [] })
    expect((await getFinancialProfile('owner-a'))!.mortgages).toHaveLength(1)
    expect((await getFinancialProfile('owner-b'))!.mortgages).toHaveLength(0)

    expect(await deleteFinancialProfile('owner-b')).toBe(true)
    expect((await getFinancialProfile('owner-a'))!.mortgages).toHaveLength(1)
    expect(await deleteFinancialProfile('owner-b')).toBe(false)
  })

  it('deletes only the owner profile and reports whether anything was removed', async () => {
    await saveFinancialProfile('deleter', INPUT)
    await saveFinancialProfile('keeper', INPUT)
    expect(await deleteFinancialProfile('deleter')).toBe(true)
    expect(await getFinancialProfile('deleter')).toBeNull()
    expect(await getFinancialProfile('keeper')).not.toBeNull()
    expect(await deleteFinancialProfile('never-saved')).toBe(false)
  })

  it('is purged with the rest of an account without touching another user', async () => {
    await saveFinancialProfile('purge-me', INPUT)
    await saveFinancialProfile('stay', INPUT)
    await purgeUserData('purge-me')
    expect(await getFinancialProfile('purge-me')).toBeNull()
    expect(await getFinancialProfile('stay')).not.toBeNull()
  })

  it('normalizes legacy insurance records missing the Step 40 fields on read', async () => {
    await database.db!.collection('financial_profiles').insertOne({
      userId: 'legacy-user',
      mortgages: [],
      otherLoans: [],
      pensions: [],
      insurances: [
        {
          id: ID1,
          label: 'Old policy',
          provider: 'Insurer',
          monthlyPremium: 120,
          renewalDate: '2027-01-01',
          provenance: { source: 'manual', asOfDate: null, lastVerifiedAt: null },
        },
      ],
      properties: [],
      incomes: [],
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    })
    const loaded = await getFinancialProfile('legacy-user')
    expect(loaded?.insurances[0]).toMatchObject({
      label: 'Old policy',
      policyType: null,
      coverageAmount: null,
      renewalReminder: false,
    })
  })
})
