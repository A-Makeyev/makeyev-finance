import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

import {
  CONFIRM_TOKEN_TTL_MS,
  claimStockNotifications,
  confirmStockNotification,
  listWaitingStockNotificationSizes,
  markStockNotificationSent,
  normalizeStockEmail,
  releaseStockNotificationClaim,
  retireStockNotification,
  subscribeToStockNotifications,
  unsubscribeStockNotifications,
} from '@/server/shop/stockNotifications'

let mongo: MongoMemoryServer
let client: MongoClient

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('shop-stock-notifications-test')
})

beforeEach(async () => {
  await database.db!.collection('shop_stock_notifications').deleteMany({})
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

const input = {
  email: 'Buyer@Example.COM',
  productId: 'stonks-only-go-up',
  size: 'M' as const,
  locale: 'en' as const,
}

async function row(email = 'buyer@example.com') {
  return database.db!
    .collection('shop_stock_notifications')
    .findOne({ email, productId: input.productId, size: input.size })
}

describe('normalizeStockEmail', () => {
  it('trims and lowercases a valid address', () => {
    expect(normalizeStockEmail('  Buyer@Example.COM ')).toBe('buyer@example.com')
  })

  it('rejects missing, non-string, oversize and malformed values', () => {
    for (const value of [
      undefined,
      null,
      42,
      '',
      '   ',
      'not-an-email',
      `${'a'.repeat(250)}@example.com`,
    ]) {
      expect(normalizeStockEmail(value), String(value)).toBeNull()
    }
  })
})

describe('stock notification consent lifecycle', () => {
  it('stores a pending row that only a confirmation can activate', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    const subscription = await subscribeToStockNotifications(input, now)

    const pending = await row()
    expect(pending).toMatchObject({
      email: 'buyer@example.com',
      status: 'pending',
      locale: 'en',
      confirmToken: subscription.confirmToken,
      unsubscribeToken: subscription.unsubscribeToken,
    })
    expect(pending?.consentAt.toISOString()).toBe('2026-12-01T10:00:00.000Z')
    expect(pending?.confirmedAt).toBeNull()

    const confirmed = await confirmStockNotification(subscription.confirmToken, now + 1)
    expect(confirmed).toEqual({ ok: true, locale: 'en' })
    expect(await row()).toMatchObject({ status: 'waiting' })

    // A second click on the same link is harmless.
    expect(await confirmStockNotification(subscription.confirmToken, now + 2)).toEqual({
      ok: true,
      locale: 'en',
    })
    expect((await row())?.confirmedAt?.toISOString()).toBe('2026-12-01T10:00:00.001Z')
  })

  it('rejects a confirmation token after seven days', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    const subscription = await subscribeToStockNotifications(input, now)

    expect(
      await confirmStockNotification(
        subscription.confirmToken,
        now + CONFIRM_TOKEN_TTL_MS + 1,
      ),
    ).toEqual({ ok: false, locale: 'en' })
    expect((await row())?.status).toBe('pending')
  })

  it('rejects unknown and empty tokens', async () => {
    expect(await confirmStockNotification('')).toEqual({ ok: false, locale: null })
    expect(await confirmStockNotification('missing')).toEqual({ ok: false, locale: null })
  })

  it('unsubscribes by token and refuses to confirm afterwards', async () => {
    const subscription = await subscribeToStockNotifications(input)
    await confirmStockNotification(subscription.confirmToken)

    expect(await unsubscribeStockNotifications(subscription.unsubscribeToken)).toBe('en')
    expect((await row())?.status).toBe('unsubscribed')
    expect(await confirmStockNotification(subscription.confirmToken)).toEqual({
      ok: false,
      locale: 'en',
    })
  })

  it('keeps the unsubscribe token across a resubscribe and starts consent again', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    const first = await subscribeToStockNotifications(input, now)
    await confirmStockNotification(first.confirmToken, now + 1)
    await unsubscribeStockNotifications(first.unsubscribeToken, now + 2)

    const second = await subscribeToStockNotifications(input, now + 3)
    expect(second.unsubscribeToken).toBe(first.unsubscribeToken)
    expect(second.confirmToken).not.toBe(first.confirmToken)
    expect(await row()).toMatchObject({
      status: 'pending',
      confirmedAt: null,
      notifiedAt: null,
      unsubscribedAt: null,
    })
  })

  it('only claims confirmed rows for the requested size, once', async () => {
    const m = await subscribeToStockNotifications(input)
    const l = await subscribeToStockNotifications({ ...input, size: 'L' })
    await subscribeToStockNotifications({ ...input, email: 'pending@example.com' })
    await subscribeToStockNotifications({
      ...input,
      email: 'gone@example.com',
    }).then((subscription) =>
      unsubscribeStockNotifications(subscription.unsubscribeToken),
    )
    await confirmStockNotification(m.confirmToken)
    await confirmStockNotification(l.confirmToken)

    const claimed = await claimStockNotifications('M', Date.now(), 50)
    expect(claimed).toHaveLength(1)
    expect(claimed[0].email).toBe('buyer@example.com')

    // The claim is a lock: a concurrent restock gets nothing.
    expect(await claimStockNotifications('M', Date.now(), 50)).toHaveLength(0)
  })

  it('lists sizes with confirmed watchers, including stale claims', async () => {
    const s = await subscribeToStockNotifications({ ...input, size: 'S' })
    const xl = await subscribeToStockNotifications({ ...input, size: 'XL' })
    await subscribeToStockNotifications({ ...input, size: 'L' })
    await confirmStockNotification(s.confirmToken)
    await confirmStockNotification(xl.confirmToken)

    expect(await listWaitingStockNotificationSizes()).toEqual(['S', 'XL'])

    const claimed = await claimStockNotifications('XL', Date.now())
    expect(claimed).toHaveLength(1)
    expect(await listWaitingStockNotificationSizes()).toEqual(['S'])
    expect(
      await listWaitingStockNotificationSizes(Date.now() + 16 * 60 * 1000),
    ).toEqual(['S', 'XL'])
  })

  it('retries a stale claim and releases a failed send', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    const subscription = await subscribeToStockNotifications(input, now)
    await confirmStockNotification(subscription.confirmToken, now)

    const claimed = await claimStockNotifications('M', now + 1)
    expect(claimed).toHaveLength(1)

    expect(await claimStockNotifications('M', now + 2)).toHaveLength(0)
    const stale = await claimStockNotifications('M', now + 16 * 60 * 1000)
    expect(stale).toHaveLength(1)

    await releaseStockNotificationClaim(stale[0]._id, now + 16 * 60 * 1000)
    expect((await row())?.status).toBe('waiting')
    expect(await claimStockNotifications('M', now + 17 * 60 * 1000)).toHaveLength(1)
  })

  it('marks a sent claim and retires one whose design is gone', async () => {
    const now = Date.parse('2026-12-01T10:00:00Z')
    const a = await subscribeToStockNotifications(input, now)
    const b = await subscribeToStockNotifications(
      { ...input, email: 'other@example.com' },
      now,
    )
    await confirmStockNotification(a.confirmToken, now)
    await confirmStockNotification(b.confirmToken, now)

    const claimed = await claimStockNotifications('M', now + 1)
    await markStockNotificationSent(claimed[0]._id, now + 2)
    await retireStockNotification(claimed[1]._id, now + 2)

    const rows = await database.db!
      .collection('shop_stock_notifications')
      .find({})
      .sort({ email: 1 })
      .toArray()
    expect(rows.map((doc) => doc.status).sort()).toEqual(['notified', 'unsubscribed'])
    expect(rows.find((doc) => doc.status === 'notified')?.notifiedAt).toEqual(
      new Date(now + 2),
    )
  })
})
