import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import {
  clearInsuranceReminders,
  createPartner,
  createReferral,
  deletePartner,
  getInsuranceReminder,
  getPartner,
  getReferral,
  listAllPartners,
  listAllReferrals,
  listEnabledPartners,
  listReferralsForUser,
  syncInsuranceReminders,
  updatePartner,
  updateReferralStatus,
  withdrawReferral,
} from '@/server/partners/repo'
import {
  INSURANCE_RENEWAL_REMINDERS_COLLECTION,
  PARTNER_REFERRALS_COLLECTION,
  PARTNERS_COLLECTION,
  type PartnerInput,
} from '@/server/partners/schema'
import { purgeUserData } from '@/server/auth/deleteAccount'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = new MongoClient(mongo.getUri())
  await client.connect()
  database.db = client.db('partners-repo-test')
})

beforeEach(async () => {
  for (const collection of await database.db!.collections()) {
    await collection.deleteMany({})
  }
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

const PARTNER: PartnerInput = {
  name: 'Dana Law',
  category: 'mortgage_lawyer',
  serviceRegion: 'Tel Aviv',
  specialty: 'Mortgage refinancing',
  contactEmail: 'office@example.test',
  phone: '+972 3 123 4567',
  website: 'https://example.test',
  affiliate: true,
  affiliateTerms: 'Referral fee of 1% paid by the provider.',
  internalNotes: 'Approved for referrals.',
  enabled: true,
}

function partner(overrides: Partial<PartnerInput> = {}): PartnerInput {
  return { ...PARTNER, ...overrides }
}

describe('partner directory repository', () => {
  it('creates, fetches and lists enabled partners alphabetically without disabled rows', async () => {
    const zeta = await createPartner(partner({ name: 'Zeta Agency', category: 'realtor' }))
    const alpha = await createPartner(partner({ name: 'Alpha Law', category: 'real_estate_lawyer' }))
    const disabled = await createPartner(partner({ name: 'Beta Insurance', enabled: false }))

    expect((await getPartner(alpha.id))?.internalNotes).toBe('Approved for referrals.')
    expect(await getPartner('missing-id')).toBeNull()

    const enabled = await listEnabledPartners()
    expect(enabled.map((item) => item.name)).toEqual(['Alpha Law', 'Zeta Agency'])
    expect(enabled.some((item) => item.id === disabled.id)).toBe(false)

    const all = await listAllPartners()
    expect(all.map((item) => item.name)).toEqual(['Alpha Law', 'Beta Insurance', 'Zeta Agency'])
    expect(all.find((item) => item.id === zeta.id)?.createdAt).toBeInstanceOf(Date)
  })

  it('merges partial updates and rejects updates that would leave an invalid record', async () => {
    const created = await createPartner(partner())

    const renamed = await updatePartner(created.id, { name: 'Dana & Co Law', enabled: false })
    expect(renamed.ok).toBe(true)
    if (!renamed.ok) return
    expect(renamed.partner.name).toBe('Dana & Co Law')
    expect(renamed.partner.enabled).toBe(false)
    expect(renamed.partner.category).toBe('mortgage_lawyer')
    expect(renamed.partner.affiliateTerms).toBe(PARTNER.affiliateTerms)

    const invalid = await updatePartner(created.id, { affiliateTerms: null })
    expect(invalid).toEqual({ ok: false, reason: 'invalid' })
    expect((await getPartner(created.id))?.name).toBe('Dana & Co Law')

    expect(await updatePartner('missing-id', { name: 'Nobody' })).toEqual({
      ok: false,
      reason: 'not_found',
    })
  })

  it('clears affiliate terms when a partner stops being an affiliate and deletes records', async () => {
    const created = await createPartner(
      partner({ name: 'Temp Partner', affiliate: false, affiliateTerms: null }),
    )
    const updated = await updatePartner(created.id, { affiliate: true, affiliateTerms: '5% fee' })
    expect(updated.ok).toBe(true)
    if (updated.ok) expect(updated.partner.affiliateTerms).toBe('5% fee')

    const unset = await updatePartner(created.id, { affiliate: false })
    expect(unset.ok).toBe(true)
    if (unset.ok) {
      expect(unset.partner.affiliate).toBe(false)
      expect(unset.partner.affiliateTerms).toBeNull()
    }

    expect(await deletePartner(created.id)).toBe(true)
    expect(await deletePartner(created.id)).toBe(false)
    expect(await getPartner(created.id)).toBeNull()
  })
})

describe('partner referral repository', () => {
  it('snapshots partner disclosure terms and rejects missing or disabled partners', async () => {
    const enabled = await createPartner(partner())
    const disabled = await createPartner(partner({ name: 'Off List', enabled: false }))

    const result = await createReferral('client-1', {
      partnerId: enabled.id,
      contactEmail: 'client@example.test',
      phone: '+972 50 123 4567',
      note: 'Please call in the morning',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.referral).toMatchObject({
      userId: 'client-1',
      partnerId: enabled.id,
      partnerName: 'Dana Law',
      partnerCategory: 'mortgage_lawyer',
      partnerAffiliate: true,
      partnerAffiliateTerms: PARTNER.affiliateTerms,
      contactEmail: 'client@example.test',
      phone: '+972 50 123 4567',
      note: 'Please call in the morning',
      status: 'requested',
      withdrawnAt: null,
    })
    expect(result.referral.consentAt).toBeInstanceOf(Date)
    expect(result.referral.history).toHaveLength(1)
    expect(result.referral.history[0]).toMatchObject({ status: 'requested', by: 'client' })

    expect(
      await createReferral('client-1', {
        partnerId: disabled.id,
        contactEmail: 'client@example.test',
        phone: null,
        note: null,
      }),
    ).toEqual({ ok: false, reason: 'partner_not_found' })
    expect(
      await createReferral('client-1', {
        partnerId: 'missing-partner',
        contactEmail: 'client@example.test',
        phone: null,
        note: null,
      }),
    ).toEqual({ ok: false, reason: 'partner_not_found' })
  })

  it('does not publish affiliate terms when the partner has no affiliate arrangement', async () => {
    const plain = await createPartner(
      partner({ name: 'Plain Realtor', category: 'realtor', affiliate: false, affiliateTerms: null }),
    )
    const result = await createReferral('client-1', {
      partnerId: plain.id,
      contactEmail: 'client@example.test',
      phone: null,
      note: null,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.referral.partnerAffiliate).toBe(false)
    expect(result.referral.partnerAffiliateTerms).toBeNull()
  })

  it('keeps partner snapshot after the directory record is edited or removed', async () => {
    const created = await createPartner(partner())
    const referral = await createReferral('client-1', {
      partnerId: created.id,
      contactEmail: 'client@example.test',
      phone: null,
      note: null,
    })
    expect(referral.ok).toBe(true)

    await updatePartner(created.id, {
      name: 'Renamed Law',
      affiliate: true,
      affiliateTerms: 'New terms',
    })
    await deletePartner(created.id)

    if (referral.ok) {
      const stored = await getReferral(referral.referral.id)
      expect(stored?.partnerName).toBe('Dana Law')
      expect(stored?.partnerAffiliateTerms).toBe(PARTNER.affiliateTerms)
    }
  })

  it('scopes client listing to the owner and gives admins the full queue', async () => {
    const one = await createPartner(partner({ name: 'One' }))
    const two = await createPartner(partner({ name: 'Two' }))

    await createReferral('client-a', {
      partnerId: one.id,
      contactEmail: 'a@example.test',
      phone: null,
      note: null,
    })
    await createReferral('client-b', {
      partnerId: two.id,
      contactEmail: 'b@example.test',
      phone: null,
      note: null,
    })

    const mine = await listReferralsForUser('client-a')
    expect(mine).toHaveLength(1)
    expect(mine[0].contactEmail).toBe('a@example.test')

    const all = await listAllReferrals()
    expect(all).toHaveLength(2)
  })

  it('moves status forward with history, is a no-op for the same status, and refuses withdrawn rows', async () => {
    const created = await createPartner(partner())
    const referral = await createReferral('client-1', {
      partnerId: created.id,
      contactEmail: 'client@example.test',
      phone: null,
      note: null,
    })
    if (!referral.ok) throw new Error('referral setup failed')
    const id = referral.referral.id

    const contacted = await updateReferralStatus(id, 'contacted')
    expect(contacted.ok).toBe(true)
    if (contacted.ok) {
      expect(contacted.referral.status).toBe('contacted')
      expect(contacted.referral.history.map((entry) => entry.status)).toEqual([
        'requested',
        'contacted',
      ])
      expect(contacted.referral.history[1].by).toBe('admin')
    }

    const repeat = await updateReferralStatus(id, 'contacted')
    expect(repeat.ok).toBe(true)
    if (repeat.ok) expect(repeat.referral.history).toHaveLength(2)

    expect(await updateReferralStatus('missing-id', 'closed')).toEqual({
      ok: false,
      reason: 'not_found',
    })

    const withdrawn = await withdrawReferral('client-1', id)
    expect(withdrawn.ok).toBe(true)
    if (!withdrawn.ok) return
    expect(withdrawn.changed).toBe(true)
    expect(withdrawn.referral.status).toBe('withdrawn')
    expect(withdrawn.referral.withdrawnAt).toBeInstanceOf(Date)
    expect(withdrawn.referral.contactEmail).toBeNull()
    expect(withdrawn.referral.phone).toBeNull()
    expect(withdrawn.referral.note).toBeNull()

    expect(await updateReferralStatus(id, 'closed')).toEqual({ ok: false, reason: 'withdrawn' })

    const again = await withdrawReferral('client-1', id)
    expect(again.ok).toBe(true)
    if (again.ok) {
      expect(again.changed).toBe(false)
      expect(again.referral.status).toBe('withdrawn')
      expect(again.referral.history).toHaveLength(3)
    }
  })

  it('only lets the owner withdraw and returns not found for another user', async () => {
    const created = await createPartner(partner())
    const referral = await createReferral('owner-1', {
      partnerId: created.id,
      contactEmail: 'owner@example.test',
      phone: null,
      note: null,
    })
    if (!referral.ok) throw new Error('referral setup failed')

    expect(await withdrawReferral('other-user', referral.referral.id)).toEqual({
      ok: false,
      reason: 'not_found',
    })
    const stored = await getReferral(referral.referral.id)
    expect(stored?.status).toBe('requested')
    expect(stored?.contactEmail).toBe('owner@example.test')
  })
})

describe('insurance reminder repository', () => {
  const ENTRY = {
    id: 'entry-1',
    label: 'Life policy',
    provider: 'Insurer',
    policyType: 'life' as const,
    renewalDate: '2027-01-15',
    renewalReminder: true,
  }

  it('creates pending rows only for opted-in policies with valid renewal dates', async () => {
    await syncInsuranceReminders('user-1', [
      ENTRY,
      { ...ENTRY, id: 'entry-2', renewalReminder: false },
      { ...ENTRY, id: 'entry-3', renewalDate: null },
      { ...ENTRY, id: 'entry-4', renewalDate: 'not-a-date' },
    ])

    const row = await getInsuranceReminder('user-1', 'entry-1')
    expect(row).toMatchObject({
      userId: 'user-1',
      entryId: 'entry-1',
      renewalDate: '2027-01-15',
      label: 'Life policy',
      provider: 'Insurer',
      policyType: 'life',
      state: 'pending',
      attempts: 0,
      claimedAt: null,
      sentAt: null,
      lastAttemptAt: null,
    })
    expect(await getInsuranceReminder('user-1', 'entry-2')).toBeNull()
    expect(await getInsuranceReminder('user-1', 'entry-3')).toBeNull()
    expect(await getInsuranceReminder('user-1', 'entry-4')).toBeNull()
  })

  it('keeps delivery state on the same renewal date, updates display fields, and re-arms on date change', async () => {
    await syncInsuranceReminders('user-1', [ENTRY])
    await database.db!.collection(INSURANCE_RENEWAL_REMINDERS_COLLECTION).updateOne(
      { userId: 'user-1', entryId: 'entry-1' },
      { $set: { state: 'sent', attempts: 1, sentAt: new Date(), claimedAt: null } },
    )

    await syncInsuranceReminders('user-1', [
      { ...ENTRY, label: 'Renamed Life', provider: 'New Insurer', policyType: 'health' },
    ])
    let row = await getInsuranceReminder('user-1', 'entry-1')
    expect(row).toMatchObject({
      state: 'sent',
      attempts: 1,
      label: 'Renamed Life',
      provider: 'New Insurer',
      policyType: 'health',
      renewalDate: '2027-01-15',
    })
    expect(row?.sentAt).toBeInstanceOf(Date)

    await syncInsuranceReminders('user-1', [{ ...ENTRY, renewalDate: '2027-02-01' }])
    row = await getInsuranceReminder('user-1', 'entry-1')
    expect(row).toMatchObject({
      state: 'pending',
      attempts: 0,
      claimedAt: null,
      sentAt: null,
      lastAttemptAt: null,
      renewalDate: '2027-02-01',
    })
  })

  it('removes rows for policies that were deleted or un-opted and clears all rows for a user', async () => {
    await syncInsuranceReminders('user-1', [ENTRY])
    await syncInsuranceReminders('user-2', [ENTRY])

    await syncInsuranceReminders('user-1', [{ ...ENTRY, renewalReminder: false }])
    expect(await getInsuranceReminder('user-1', 'entry-1')).toBeNull()
    expect(await getInsuranceReminder('user-2', 'entry-1')).not.toBeNull()

    await syncInsuranceReminders('user-2', [])
    expect(await getInsuranceReminder('user-2', 'entry-1')).toBeNull()

    await syncInsuranceReminders('user-2', [ENTRY])
    expect(await clearInsuranceReminders('user-2')).toBe(1)
    expect(await getInsuranceReminder('user-2', 'entry-1')).toBeNull()
    expect(await clearInsuranceReminders('')).toBe(0)
  })
})

describe('account purge', () => {
  it('removes the account own referrals and insurance reminders without touching another user', async () => {
    const created = await createPartner(partner())
    const referral = await createReferral('purge-me', {
      partnerId: created.id,
      contactEmail: 'purge@example.test',
      phone: null,
      note: null,
    })
    if (!referral.ok) throw new Error('referral setup failed')
    await createReferral('keep-me', {
      partnerId: created.id,
      contactEmail: 'keep@example.test',
      phone: null,
      note: null,
    })
    const entry = {
      id: 'entry-1',
      label: 'Life policy',
      provider: null,
      policyType: 'life' as const,
      renewalDate: '2027-01-15',
      renewalReminder: true,
    }
    await syncInsuranceReminders('purge-me', [entry])
    await syncInsuranceReminders('keep-me', [entry])

    await purgeUserData('purge-me')

    expect(await listReferralsForUser('purge-me')).toEqual([])
    expect(await getReferral(referral.referral.id)).toBeNull()
    expect(await getInsuranceReminder('purge-me', 'entry-1')).toBeNull()

    expect(await listReferralsForUser('keep-me')).toHaveLength(1)
    expect(await getInsuranceReminder('keep-me', 'entry-1')).not.toBeNull()
    expect(await getPartner(created.id)).not.toBeNull()
    expect(
      await database.db!.collection(PARTNERS_COLLECTION).countDocuments({ id: created.id }),
    ).toBe(1)
    expect(
      await database.db!.collection(PARTNER_REFERRALS_COLLECTION).countDocuments({}),
    ).toBe(1)
  })
})
