import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import {
  claimMarketingRecipients,
  confirmMarketingConsent,
  getMarketingConsentCounts,
  listMarketingConsents,
  markMarketingBroadcastSent,
  releaseMarketingClaim,
  subscribeToMarketing,
  withdrawMarketingConsent,
} from '@/server/shop/marketing'
import {
  MARKETING_CONFIRM_TOKEN_TTL_MS,
  MARKETING_POLICY_VERSION,
  marketingSubject,
  readMarketingConsentStatus,
} from '@/features/shop/marketingConsent'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('shop-marketing-test')
})

beforeEach(async () => {
  await database.db!.collection('shop_marketing_consents').deleteMany({})
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

const input = { email: 'Buyer@Example.COM', locale: 'en' as const }

async function row(email = 'buyer@example.com') {
  return database.db!.collection('shop_marketing_consents').findOne({ email })
}

describe('marketing consent rules', () => {
  it('reads missing or unknown statuses as withdrawn', () => {
    expect(readMarketingConsentStatus('pending')).toBe('pending')
    expect(readMarketingConsentStatus('active')).toBe('active')
    expect(readMarketingConsentStatus('withdrawn')).toBe('withdrawn')
    for (const value of ['notifying', 'unsubscribed', '', null, undefined, 42]) {
      expect(readMarketingConsentStatus(value), String(value)).toBe('withdrawn')
    }
  })

  it('adds the advertisement label to the subject once', () => {
    expect(marketingSubject('Sale this week', 'Advertisement')).toBe(
      'Advertisement: Sale this week',
    )
    expect(marketingSubject('Advertisement: Sale this week', 'Advertisement')).toBe(
      'Advertisement: Sale this week',
    )
    expect(marketingSubject('  Sale  ', 'פרסומת')).toBe('פרסומת: Sale')
    expect(marketingSubject('  Sale  ', '  ')).toBe('Sale')
  })

  it('keeps the policy version fixed for this consent text', () => {
    expect(MARKETING_POLICY_VERSION).toBe('shop-marketing-v1')
  })
})

describe('marketing consent lifecycle', () => {
  it('stores a pending row that only a confirmation can activate', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    const subscription = await subscribeToMarketing(input, now)

    const pending = await row()
    expect(pending).toMatchObject({
      email: 'buyer@example.com',
      locale: 'en',
      status: 'pending',
      policyVersion: MARKETING_POLICY_VERSION,
      confirmToken: subscription.confirmToken,
      unsubscribeToken: subscription.unsubscribeToken,
      confirmedAt: null,
      withdrawnAt: null,
    })
    expect(pending?.consentAt.toISOString()).toBe('2026-12-01T10:00:00.000Z')
    expect(pending?.createdAt.toISOString()).toBe('2026-12-01T10:00:00.000Z')
    expect(pending).not.toHaveProperty('userId')
    expect(pending).not.toHaveProperty('orderId')

    expect(await confirmMarketingConsent(subscription.confirmToken, now + 5)).toEqual({
      ok: true,
      locale: 'en',
    })
    expect((await row())?.status).toBe('active')
    expect((await row())?.confirmedAt?.toISOString()).toBe('2026-12-01T10:00:00.005Z')

    // A second click on the same link is harmless and keeps the first time.
    expect(await confirmMarketingConsent(subscription.confirmToken, now + 9)).toEqual({
      ok: true,
      locale: 'en',
    })
    expect((await row())?.confirmedAt?.toISOString()).toBe('2026-12-01T10:00:00.005Z')
  })

  it('rejects confirmation tokens that are expired, unknown or empty', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    const subscription = await subscribeToMarketing(input, now)

    expect(
      await confirmMarketingConsent(
        subscription.confirmToken,
        now + MARKETING_CONFIRM_TOKEN_TTL_MS + 1,
      ),
    ).toEqual({ ok: false, locale: 'en' })
    expect((await row())?.status).toBe('pending')
    expect(await confirmMarketingConsent('missing')).toEqual({ ok: false, locale: null })
    expect(await confirmMarketingConsent('')).toEqual({ ok: false, locale: null })
  })

  it('does not touch or re-mail an already active address', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    const first = await subscribeToMarketing(input, now)
    await confirmMarketingConsent(first.confirmToken, now + 1)

    const second = await subscribeToMarketing(input, now + 2)

    expect(second.alreadyActive).toBe(true)
    expect(second.confirmToken).toBe(first.confirmToken)
    expect(second.unsubscribeToken).toBe(first.unsubscribeToken)
    const stored = await row()
    expect(stored?.status).toBe('active')
    expect(stored?.consentAt.toISOString()).toBe('2026-12-01T10:00:00.000Z')
  })

  it('withdraws by token and keeps the withdrawal token across a resubscribe', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    const first = await subscribeToMarketing(input, now)
    await confirmMarketingConsent(first.confirmToken, now + 1)

    expect(await withdrawMarketingConsent(first.unsubscribeToken, now + 2)).toBe('en')
    const withdrawn = await row()
    expect(withdrawn?.status).toBe('withdrawn')
    expect(withdrawn?.withdrawnAt?.toISOString()).toBe('2026-12-01T10:00:00.002Z')

    // Withdrawing again is idempotent and does not move the timestamp.
    expect(await withdrawMarketingConsent(first.unsubscribeToken, now + 3)).toBe('en')
    expect((await row())?.withdrawnAt?.toISOString()).toBe('2026-12-01T10:00:00.002Z')

    // A withdrawn address cannot be confirmed by the old link.
    expect(await confirmMarketingConsent(first.confirmToken, now + 4)).toEqual({
      ok: false,
      locale: 'en',
    })

    // Re-subscribing starts consent again with a fresh confirm token.
    const second = await subscribeToMarketing(input, now + 5)
    expect(second.unsubscribeToken).toBe(first.unsubscribeToken)
    expect(second.confirmToken).not.toBe(first.confirmToken)
    expect(await row()).toMatchObject({
      status: 'pending',
      confirmedAt: null,
      withdrawnAt: null,
      consentAt: new Date(now + 5),
    })
  })

  it('refuses to withdraw with unknown or empty tokens', async () => {
    expect(await withdrawMarketingConsent('missing')).toBeNull()
    expect(await withdrawMarketingConsent('')).toBeNull()
  })

  it('claims only active rows, once per broadcast key', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    const active = await subscribeToMarketing(input, now)
    await confirmMarketingConsent(active.confirmToken, now)
    await subscribeToMarketing({ ...input, email: 'pending@example.com' }, now)
    const gone = await subscribeToMarketing({ ...input, email: 'gone@example.com' }, now)
    await withdrawMarketingConsent(gone.unsubscribeToken, now)
    await subscribeToMarketing({ ...input, email: 'odd@example.com' }, now)
    await database.db!
      .collection('shop_marketing_consents')
      .updateOne({ email: 'odd@example.com' }, { $set: { status: 'notifying' } })

    const claimed = await claimMarketingRecipients('run-1', now + 1, 50)
    expect(claimed.map((doc) => doc.email)).toEqual(['buyer@example.com'])

    // The claim is a lock: a concurrent send gets nothing.
    expect(await claimMarketingRecipients('run-1', now + 2, 50)).toHaveLength(0)

    await markMarketingBroadcastSent(claimed[0]._id, 'run-1', now + 3)
    expect(await row()).toMatchObject({ lastBroadcastKey: 'run-1', broadcastClaimAt: null })

    // A new run picks the active row up again; the same key does not.
    expect(await claimMarketingRecipients('run-1', now + 4, 50)).toHaveLength(0)
    expect(await claimMarketingRecipients('run-2', now + 4, 50)).toHaveLength(1)
  })

  it('retries a stale claim and releases a failed send', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    const subscription = await subscribeToMarketing(input, now)
    await confirmMarketingConsent(subscription.confirmToken, now)

    const claimed = await claimMarketingRecipients('run-1', now + 1, 50)
    expect(claimed).toHaveLength(1)
    expect(await claimMarketingRecipients('run-1', now + 2, 50)).toHaveLength(0)

    // A claim older than 15 minutes is treated as crashed and can be retried.
    const stale = await claimMarketingRecipients('run-1', now + 16 * 60 * 1000, 50)
    expect(stale).toHaveLength(1)

    await releaseMarketingClaim(stale[0]._id, now + 16 * 60 * 1000)
    expect((await row())?.broadcastClaimAt).toBeNull()
    expect(await claimMarketingRecipients('run-1', now + 17 * 60 * 1000, 50)).toHaveLength(1)
  })

  it('counts and lists rows, reading unknown stored statuses as withdrawn', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    const a = await subscribeToMarketing(input, now)
    await confirmMarketingConsent(a.confirmToken, now)
    await subscribeToMarketing({ ...input, email: 'pending@example.com' }, now)
    const c = await subscribeToMarketing({ ...input, email: 'gone@example.com' }, now)
    await withdrawMarketingConsent(c.unsubscribeToken, now)
    await database.db!
      .collection('shop_marketing_consents')
      .insertOne({
        email: 'broken@example.com',
        locale: 'he',
        status: 'weird',
        consentAt: new Date(now),
        createdAt: new Date(now),
        updatedAt: new Date(now),
        policyVersion: MARKETING_POLICY_VERSION,
        confirmToken: 'broken-confirm',
        confirmTokenExpiresAt: new Date(now),
        unsubscribeToken: 'broken-unsub',
        confirmedAt: null,
        withdrawnAt: null,
        lastBroadcastKey: null,
        broadcastClaimAt: null,
      })

    expect(await getMarketingConsentCounts()).toEqual({
      active: 1,
      pending: 1,
      withdrawn: 2,
    })
    const list = await listMarketingConsents(50)
    expect(list).toHaveLength(4)
    expect(list.find((item) => item.email === 'broken@example.com')?.status).toBe(
      'withdrawn',
    )
    expect(list[0]).toHaveProperty('subscribedAt')
  })
})
