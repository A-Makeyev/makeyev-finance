import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

const mail = vi.hoisted(() => ({ sendMail: vi.fn(), canSendMail: vi.fn() }))
vi.mock('@/server/mail/client', () => ({ sendMail: mail.sendMail }))
vi.mock('@/server/mail/config', () => ({ canSendMail: mail.canSendMail }))

import { notifyRateSubscriptions } from '@/server/notifications/rateSubscriptions'
import {
  RATE_CHANGE_DELIVERIES_COLLECTION,
  RATE_SUBSCRIPTIONS_COLLECTION,
  type RateSubscriptionInput,
} from '@/server/alerts/schema'
import {
  getOrCreateAlertPreference,
  subscribeToRateAlerts,
  unsubscribeRateSubscriptionByToken,
} from '@/server/alerts/repo'
import { purgeUserData } from '@/server/auth/deleteAccount'
import { RATE_WATCH_SOURCE_URLS, type VerifiedRateValue } from '@/lib/rateSubscriptions'
import { en } from '@/i18n/en'
import { formatDateOnly } from '@/lib/rateValidity'

let mongo: MongoMemoryServer
let client: MongoClient

const ORIGIN = 'https://site.test'
const CONSENT_AT = Date.UTC(2026, 11, 1, 10, 0, 0)
const SWEEP_1 = Date.UTC(2026, 11, 2, 12, 0, 0)
const SWEEP_2 = Date.UTC(2026, 11, 3, 12, 0, 0)

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = new MongoClient(mongo.getUri())
  await client.connect()
  database.db = client.db('rate-subscriptions-notify-test')
})

beforeEach(async () => {
  for (const collection of await database.db!.collections()) {
    await collection.deleteMany({})
  }
  mail.sendMail.mockReset()
  mail.canSendMail.mockReset()
  mail.canSendMail.mockReturnValue(true)
  mail.sendMail.mockResolvedValue(undefined)
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

async function seedUser(
  userId: string,
  email: string,
  options: { locale?: string; objectId?: boolean } = {},
) {
  const _id: string | ObjectId = options.objectId ? new ObjectId() : userId
  await database.db!
    .collection<{ _id: string | ObjectId; email: string; locale?: string }>('user')
    .insertOne({ _id, email, ...(options.locale ? { locale: options.locale } : {}) })
  return String(_id)
}

function prime(value: number, asOf: string): VerifiedRateValue {
  return {
    watchKey: 'prime',
    source: 'prime',
    bucket: null,
    value,
    asOf,
    classification: 'official',
    sourceUrl: RATE_WATCH_SOURCE_URLS.prime,
  }
}

function input(overrides: Partial<RateSubscriptionInput> = {}): RateSubscriptionInput {
  return {
    source: 'prime',
    bucket: null,
    thresholdPp: null,
    frequency: 'immediate',
    locale: 'en',
    consent: true,
    ...overrides,
  }
}

async function subscribe(userId: string, overrides: Partial<RateSubscriptionInput> = {}) {
  const result = await subscribeToRateAlerts(userId, input(overrides), CONSENT_AT)
  if (!result.ok) throw new Error('fixture subscription failed')
  return result.subscription
}

function sweeper(values: VerifiedRateValue[], overrides: Record<string, unknown> = {}) {
  return () =>
    notifyRateSubscriptions({
      now: SWEEP_1,
      origin: ORIGIN,
      loadVerifiedValues: async () => values,
      ...overrides,
    })
}

describe('verified rate-change sweep', () => {
  it('uses the first publication as baseline, sends the change once and links preferences', async () => {
    const userId = await seedUser('user-1', 'owner@example.test', { locale: 'en' })
    const subscription = await subscribe(userId)

    const baseline = await sweeper([prime(6, '2026-12-01')], { now: SWEEP_1 })()
    expect(baseline).toEqual({
      detected: 0,
      alerts: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
      messages: 0,
    })
    expect(mail.sendMail).not.toHaveBeenCalled()

    const unchanged = await sweeper([prime(6, '2026-12-10')], { now: SWEEP_1 })()
    expect(unchanged.detected).toBe(0)
    expect(mail.sendMail).not.toHaveBeenCalled()

    const changed = await sweeper([prime(6.25, '2027-01-04')], { now: SWEEP_2 })()
    expect(changed).toEqual({
      detected: 1,
      alerts: 1,
      sent: 1,
      failed: 0,
      skipped: 0,
      messages: 1,
    })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    const message = mail.sendMail.mock.calls[0][0] as {
      to: string
      subject: string
      html: string
      text: string
      idempotencyKey: string
    }
    expect(message.to).toBe('owner@example.test')
    expect(message.subject).toBe('Verified rate update: Bank of Israel prime rate')
    expect(message.html).toContain('6.00%')
    expect(message.html).toContain('6.25%')
    expect(message.html).toContain('+0.25 pp')
    expect(message.html).toContain(formatDateOnly('2027-01-04', 'en-US'))
    expect(message.html).toContain(RATE_WATCH_SOURCE_URLS.prime)
    expect(message.html).toContain(en.translation.alerts.rateEmail.disclaimer)
    expect(message.html).toContain(`${ORIGIN}/en/profile#profile-alerts`)
    expect(message.html).toContain(
      `${ORIGIN}/api/rate-subscriptions/unsubscribe?token=${subscription.unsubscribeToken}`,
    )
    expect(message.idempotencyKey).toMatch(/^rate-change:/)
    expect(`${message.html} ${message.text}`).not.toContain('owner@example.test')
    expect(message.text.toLowerCase()).not.toContain('balance')

    const repeat = await sweeper([prime(6.25, '2027-01-04')], { now: SWEEP_2 })()
    expect(repeat).toEqual({
      detected: 0,
      alerts: 1,
      sent: 0,
      failed: 0,
      skipped: 1,
      messages: 0,
    })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)

    const deliveries = await database.db!
      .collection(RATE_CHANGE_DELIVERIES_COLLECTION)
      .find({})
      .toArray()
    expect(deliveries).toHaveLength(1)
    expect(deliveries[0]).toMatchObject({ status: 'sent', attempts: 1 })
  })

  it('ignores stale or unavailable sources and an unchanged publication', async () => {
    const userId = await seedUser('user-1', 'owner@example.test', { locale: 'en' })
    await subscribe(userId)
    await sweeper([prime(6, '2026-12-01')], { now: SWEEP_1 })()

    const stale = await sweeper([], { now: SWEEP_2 })()
    expect(stale).toEqual({
      detected: 0,
      alerts: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
      messages: 0,
    })
    expect(mail.sendMail).not.toHaveBeenCalled()
  })

  it('applies the threshold and the watched average-rate bucket', async () => {
    const userId = await seedUser('user-1', 'owner@example.test', { locale: 'en' })
    await subscribe(userId, {
      source: 'average_indexed',
      bucket: 'over25',
      thresholdPp: 0.5,
    })
    const average = (value: number, asOf: string): VerifiedRateValue => ({
      watchKey: 'average_indexed:over25',
      source: 'average_indexed',
      bucket: 'over25',
      value,
      asOf,
      classification: 'official',
      sourceUrl: RATE_WATCH_SOURCE_URLS.average_indexed,
    })
    await sweeper([average(4, '2026-12-01')], { now: SWEEP_1 })()

    const small = await sweeper([average(4.25, '2027-01-01')], { now: SWEEP_2 })()
    expect(small.detected).toBe(1)
    expect(small.alerts).toBe(0)
    expect(mail.sendMail).not.toHaveBeenCalled()

    const big = await sweeper([average(4.8, '2027-02-01')], { now: SWEEP_2 })()
    expect(big.detected).toBe(1)
    expect(big.sent).toBe(1)
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    const message = mail.sendMail.mock.calls[0][0] as { subject: string; html: string }
    expect(message.subject).toContain(en.translation.rates.buckets.over25)
    expect(message.html).toContain('4.25%')
    expect(message.html).toContain('4.80%')
    expect(message.html).toContain('+0.55 pp')
  })

  it('sends at most one daily digest per UTC day and catches up on the next day', async () => {
    const userId = await seedUser('user-1', 'owner@example.test', { locale: 'en' })
    await subscribe(userId, { frequency: 'daily' })
    await sweeper([prime(6, '2026-12-01')], { now: SWEEP_1 })()

    const first = await sweeper([prime(6.25, '2027-01-04')], { now: SWEEP_1 + 60_000 })()
    expect(first.sent).toBe(1)
    expect(first.messages).toBe(1)

    const second = await sweeper([prime(6.5, '2027-02-01')], { now: SWEEP_1 + 120_000 })()
    expect(second.sent).toBe(0)
    expect(second.messages).toBe(0)
    expect(mail.sendMail).toHaveBeenCalledTimes(1)

    const nextDay = await sweeper([prime(6.5, '2027-02-01')], {
      now: SWEEP_1 + 24 * 60 * 60 * 1000,
    })()
    expect(nextDay.sent).toBe(1)
    expect(mail.sendMail).toHaveBeenCalledTimes(2)
    const message = mail.sendMail.mock.calls[1][0] as { html: string; text: string }
    expect(message.html).toContain('6.25%')
    expect(message.html).toContain('6.50%')
    expect(message.html).not.toContain('6.00%')
  })

  it('retries a failed send and stops after three attempts', async () => {
    const userId = await seedUser('user-1', 'owner@example.test', { locale: 'en' })
    await subscribe(userId)
    await sweeper([prime(6, '2026-12-01')], { now: SWEEP_1 })()

    mail.sendMail.mockRejectedValue(new Error('provider down'))
    for (let attempt = 1; attempt <= 3; attempt++) {
      const summary = await sweeper([prime(6.25, '2027-01-04')], { now: SWEEP_2 })()
      expect(summary).toMatchObject({ alerts: 1, sent: 0, failed: 1, messages: 0 })
    }
    const deliveries = await database.db!
      .collection(RATE_CHANGE_DELIVERIES_COLLECTION)
      .find({})
      .toArray()
    expect(deliveries[0]).toMatchObject({ status: 'failed', attempts: 3 })

    mail.sendMail.mockResolvedValue(undefined)
    const afterCap = await sweeper([prime(6.25, '2027-01-04')], { now: SWEEP_2 })()
    expect(afterCap).toMatchObject({ alerts: 1, sent: 0, failed: 0, skipped: 1 })
    expect(mail.sendMail).toHaveBeenCalledTimes(3)
  })

  it('does not send events from before consent or to an unsubscribed row', async () => {
    const userId = await seedUser('user-1', 'owner@example.test', { locale: 'en' })
    const subscription = await subscribe(userId)
    await sweeper([prime(6, '2026-12-01')], { now: SWEEP_1 })()

    // Unsubscribe before the change publishes.
    await unsubscribeRateSubscriptionByToken(subscription.unsubscribeToken, SWEEP_1)
    const summary = await sweeper([prime(6.25, '2027-01-04')], { now: SWEEP_2 })()
    expect(summary.sent).toBe(0)
    expect(mail.sendMail).not.toHaveBeenCalled()

    // A new consent after the event exists does not deliver the earlier change.
    const reconsented = await subscribeToRateAlerts(
      userId,
      input({ thresholdPp: 0 }),
      SWEEP_2 + 60_000,
    )
    expect(reconsented.ok).toBe(true)
    const afterConsent = await notifyRateSubscriptions({
      now: SWEEP_2 + 60_000,
      origin: ORIGIN,
      loadVerifiedValues: async () => [prime(6.25, '2027-01-04')],
    })
    expect(afterConsent.sent).toBe(0)
    expect(mail.sendMail).not.toHaveBeenCalled()
  })

  it('skips accounts without a valid email and honours the per-sweep limit', async () => {
    await seedUser('bad-email', 'not-an-email')
    await subscribe('bad-email')
    await sweeper([prime(6, '2026-12-01')], { now: SWEEP_1 })()

    const noEmail = await sweeper([prime(6.25, '2027-01-04')], { now: SWEEP_2 })()
    expect(noEmail.sent).toBe(0)
    expect(noEmail.failed).toBe(0)
    expect(mail.sendMail).not.toHaveBeenCalled()

    const first = await seedUser('user-1', 'one@example.test', { locale: 'en' })
    const second = await seedUser('user-2', 'two@example.test', { locale: 'he' })
    await subscribe(first)
    await subscribe(second)
    // Reset the stored publication by starting from a clean set of events.
    await database.db!.collection(RATE_SUBSCRIPTIONS_COLLECTION).deleteMany({})
    const third = await subscribe(first)
    const fourth = await subscribe(second)
    expect(third.id).not.toBe(fourth.id)

    await database.db!
      .collection('rate_change_events')
      .deleteMany({})
    await database.db!
      .collection('rate_change_publications')
      .deleteMany({})
    await database.db!
      .collection(RATE_CHANGE_DELIVERIES_COLLECTION)
      .deleteMany({})
    const base = await notifyRateSubscriptions({
      now: SWEEP_1,
      origin: ORIGIN,
      loadVerifiedValues: async () => [prime(6, '2026-12-01')],
    })
    expect(base.detected).toBe(0)

    const one = await notifyRateSubscriptions({
      now: SWEEP_2,
      origin: ORIGIN,
      limit: 1,
      loadVerifiedValues: async () => [prime(6.25, '2027-01-04')],
    })
    expect(one.messages).toBe(1)
    expect(one.sent).toBe(1)

    const next = await notifyRateSubscriptions({
      now: SWEEP_2,
      origin: ORIGIN,
      limit: 1,
      loadVerifiedValues: async () => [prime(6.25, '2027-01-04')],
    })
    expect(next.messages).toBe(1)
    expect(next.sent).toBe(1)
    expect(mail.sendMail).toHaveBeenCalledTimes(2)
  })

  it('is a no-op without mail configuration and resolves ObjectId user ids', async () => {
    const objectUser = await seedUser('user-1', 'object@example.test', {
      locale: 'en',
      objectId: true,
    })
    await subscribe(objectUser)
    await sweeper([prime(6, '2026-12-01')], { now: SWEEP_1 })()

    mail.canSendMail.mockReturnValueOnce(false)
    const off = await sweeper([prime(6.25, '2027-01-04')], { now: SWEEP_2 })()
    expect(off).toEqual({
      detected: 0,
      alerts: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
      messages: 0,
    })

    mail.canSendMail.mockReturnValue(true)
    const on = await sweeper([prime(6.25, '2027-01-04')], { now: SWEEP_2 })()
    expect(on.sent).toBe(1)
    expect((mail.sendMail.mock.calls[0][0] as { to: string }).to).toBe('object@example.test')
  })

  it('purges subscriptions, preferences and deliveries on account deletion', async () => {
    const userId = await seedUser('purge-me', 'purge@example.test', { locale: 'en' })
    await subscribe(userId)
    await getOrCreateAlertPreference(userId, CONSENT_AT, 'en')
    expect(await database.db!.collection('alert_preferences').countDocuments({})).toBe(1)
    await sweeper([prime(6, '2026-12-01')], { now: SWEEP_1 })()
    await sweeper([prime(6.25, '2027-01-04')], { now: SWEEP_2 })()
    expect(
      await database.db!.collection(RATE_SUBSCRIPTIONS_COLLECTION).countDocuments({}),
    ).toBe(1)
    expect(
      await database.db!.collection(RATE_CHANGE_DELIVERIES_COLLECTION).countDocuments({}),
    ).toBe(1)

    await purgeUserData(userId)
    expect(
      await database.db!.collection(RATE_SUBSCRIPTIONS_COLLECTION).countDocuments({}),
    ).toBe(0)
    expect(
      await database.db!.collection(RATE_CHANGE_DELIVERIES_COLLECTION).countDocuments({}),
    ).toBe(0)
    expect(await database.db!.collection('alert_preferences').countDocuments({})).toBe(0)
  })
})
