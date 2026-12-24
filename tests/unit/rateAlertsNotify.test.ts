import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Collection, MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

const mail = vi.hoisted(() => ({
  sendMail: vi.fn(),
  canSendMail: vi.fn(),
}))
vi.mock('@/server/mail/client', () => ({ sendMail: mail.sendMail }))
vi.mock('@/server/mail/config', () => ({ canSendMail: mail.canSendMail }))

import {
  CLAIM_TTL_MS,
  MAX_DELIVERY_ATTEMPTS,
  notifyRateExpiryAlerts,
} from '@/server/notifications/rateAlerts'
import { purgeUserData } from '@/server/auth/deleteAccount'
import {
  getOrCreateAlertPreference,
  updateAlertPreference,
} from '@/server/alerts/repo'
import { en } from '@/i18n/en'
import { formatDateOnly } from '@/lib/rateValidity'

let mongo: MongoMemoryServer
let client: MongoClient

const NOW = new Date(2026, 0, 22, 12, 0, 0) // 3 days before the 25 Jan expiry
const LATER = new Date(2026, 0, 26, 12, 0, 0) // day after expiry
const ORIGIN = 'https://site.test'

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('rate-alerts-notify-test')
})

beforeEach(async () => {
  await Promise.all([
    database.db!.collection('user').deleteMany({}),
    database.db!.collection('saved_mixes').deleteMany({}),
    database.db!.collection('saved_comparisons').deleteMany({}),
    database.db!.collection('rate_expiry_alerts').deleteMany({}),
    database.db!.collection('alert_preferences').deleteMany({}),
  ])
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
    .insertOne({
      _id,
      email,
      ...(options.locale ? { locale: options.locale } : {}),
    })
  return String(_id)
}

async function seedMix(userId: string, label: string, approvalDateText: string) {
  await database.db!.collection('saved_mixes').insertOne({
    userId,
    label,
    tracks: [],
    termYears: 20,
    scenario: { approvalDateText },
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  })
}

async function seedComparison(
  userId: string,
  label: string,
  scenarios: Array<{ label: string; approvalDateText: string }>,
) {
  await database.db!.collection('saved_comparisons').insertOne({
    userId,
    label,
    snapshot: { version: 1, shared: {}, scenarios },
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  })
}

async function alertRows() {
  return database.db!.collection('rate_expiry_alerts').find({}).toArray()
}

describe('rate-expiry alert delivery', () => {
  it('sends one digest for due saved offers, including explicit dates and actions', async () => {
    const userId = await seedUser('user-1', 'owner@example.test', { locale: 'en' })
    await seedMix(userId, 'First home', '2026-01-01')
    await seedComparison(userId, 'Banks', [
      { label: 'Bank A', approvalDateText: '2026-01-01' },
      { label: 'Invalid', approvalDateText: '2026-02-30' },
      { label: 'No date', approvalDateText: '' },
    ])
    await seedMix(userId, 'Stale offer', '2025-01-01') // expired months ago
    await seedMix(userId, 'Future offer', '2026-06-01') // far from expiry

    const summary = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(summary).toEqual({ alerts: 2, sent: 2, failed: 0, skipped: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)

    const message = mail.sendMail.mock.calls[0][0] as {
      to: string
      subject: string
      html: string
      text: string
    }
    expect(message.to).toBe('owner@example.test')
    expect(message.subject).toBe(en.translation.rateAlerts.email.subjectExpiring)
    const issue = formatDateOnly('2026-01-01', 'en-US')
    const expiry = formatDateOnly('2026-01-25', 'en-US')
    expect(message.html).toContain('dir="ltr"')
    expect(message.html).toContain('First home')
    expect(message.html).toContain('Banks · Bank A')
    expect(message.html).toContain(issue)
    expect(message.html).toContain(expiry)
    expect(message.html).toContain(
      en.translation.calculator.warnings.rateExpiring.replace('{{date}}', expiry),
    )
    expect(message.html).toContain(`${ORIGIN}/en/profile#saved-mixes`)
    expect(message.html).toContain(`${ORIGIN}/en/profile#saved-comparisons`)
    expect(message.html).not.toContain('Stale offer')
    expect(message.html).not.toContain('Future offer')
    expect(message.html).not.toContain('Invalid')

    const rows = await alertRows()
    expect(rows).toHaveLength(2)
    expect(rows.every((row) => row.status === 'sent')).toBe(true)
    expect(rows.map((row) => row.expiryDate)).toEqual(['2026-01-25', '2026-01-25'])

    // A second sweep on the same day cannot deliver the same alerts twice.
    const repeat = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(repeat).toEqual({ alerts: 2, sent: 0, failed: 0, skipped: 2 })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)

    // Once the window lapses, the expired stage is a new, actionable alert.
    const expired = await notifyRateExpiryAlerts({ now: LATER.getTime(), origin: ORIGIN })
    expect(expired).toEqual({ alerts: 2, sent: 2, failed: 0, skipped: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(2)
    const expiredMessage = mail.sendMail.mock.calls[1][0] as { subject: string; html: string }
    expect(expiredMessage.subject).toBe(en.translation.rateAlerts.email.subjectExpired)
    expect(expiredMessage.html).toContain(
      en.translation.calculator.warnings.rateExpired.replace(
        '{{date}}',
        formatDateOnly('2026-01-25', 'en-US'),
      ),
    )
    expect(await alertRows()).toHaveLength(4)
  })

  it('retries a failed digest on the next sweep and marks it sent on success', async () => {
    const userId = await seedUser('user-1', 'owner@example.test', { locale: 'en' })
    await seedMix(userId, 'First home', '2026-01-01')
    mail.sendMail.mockRejectedValueOnce(new Error('provider down')).mockResolvedValue(undefined)

    const first = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(first).toEqual({ alerts: 1, sent: 0, failed: 1, skipped: 0 })
    let rows = await alertRows()
    expect(rows[0]).toMatchObject({ status: 'failed', attempts: 1 })
    expect(rows[0].sentAt).toBeNull()

    const second = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(second).toEqual({ alerts: 1, sent: 1, failed: 0, skipped: 0 })
    rows = await alertRows()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ status: 'sent', attempts: 2 })
    expect(rows[0].sentAt).not.toBeNull()

    const third = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(third).toEqual({ alerts: 1, sent: 0, failed: 0, skipped: 1 })
    expect(mail.sendMail).toHaveBeenCalledTimes(2)
  })

  it('stops retrying after the attempt cap', async () => {
    const userId = await seedUser('user-cap', 'cap@example.test')
    await seedMix(userId, 'Cap offer', '2026-01-01')
    mail.sendMail.mockRejectedValue(new Error('provider down'))

    for (let attempt = 1; attempt <= MAX_DELIVERY_ATTEMPTS; attempt++) {
      const summary = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
      expect(summary).toEqual({ alerts: 1, sent: 0, failed: 1, skipped: 0 })
    }
    const rows = await alertRows()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ status: 'failed', attempts: MAX_DELIVERY_ATTEMPTS })

    const afterCap = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(afterCap).toEqual({ alerts: 1, sent: 0, failed: 0, skipped: 1 })
    expect(mail.sendMail).toHaveBeenCalledTimes(MAX_DELIVERY_ATTEMPTS)
  })

  it('marks an abandoned sending claim as failed once it is out of attempts', async () => {
    const userId = await seedUser('user-stale', 'stale@example.test', { locale: 'en' })
    await seedMix(userId, 'Abandoned offer', '2026-01-01')
    mail.sendMail.mockRejectedValueOnce(new Error('provider down'))
    await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })

    await database.db!.collection('rate_expiry_alerts').updateOne(
      { userId },
      {
        $set: {
          status: 'sending',
          attempts: MAX_DELIVERY_ATTEMPTS,
          claimedAt: new Date(NOW.getTime() - CLAIM_TTL_MS - 60_000),
          failedAt: null,
        },
      },
    )
    mail.sendMail.mockReset()
    mail.sendMail.mockResolvedValue(undefined)

    const summary = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(summary).toEqual({ alerts: 1, sent: 0, failed: 0, skipped: 1 })
    expect(mail.sendMail).not.toHaveBeenCalled()
    const rows = await alertRows()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      status: 'failed',
      attempts: MAX_DELIVERY_ATTEMPTS,
    })
    expect(rows[0].failedAt).toBeInstanceOf(Date)
  })

  it('keeps a sent digest counted when marking it sent fails', async () => {
    const userId = await seedUser('user-mark-sent', 'sent@example.test', { locale: 'en' })
    await seedMix(userId, 'Delivered offer', '2026-01-01')
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const updateSpy = vi
      .spyOn(Collection.prototype, 'updateMany')
      .mockRejectedValueOnce(new Error('bookkeeping failed'))
    try {
      const summary = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
      expect(summary).toEqual({ alerts: 1, sent: 1, failed: 0, skipped: 0 })
      expect(mail.sendMail).toHaveBeenCalledTimes(1)
      expect(errorSpy).toHaveBeenCalled()
      expect((await alertRows())[0].status).toBe('sending')

      // The active claim blocks an immediate duplicate send.
      const next = await notifyRateExpiryAlerts({
        now: NOW.getTime() + 1_000,
        origin: ORIGIN,
      })
      expect(next).toEqual({ alerts: 1, sent: 0, failed: 0, skipped: 1 })
      expect(mail.sendMail).toHaveBeenCalledTimes(1)
    } finally {
      updateSpy.mockRestore()
      errorSpy.mockRestore()
    }
  })

  it('counts a failed digest even when marking it failed fails', async () => {
    const userId = await seedUser('user-mark-failed', 'failed@example.test', { locale: 'en' })
    await seedMix(userId, 'Undelivered offer', '2026-01-01')
    mail.sendMail.mockRejectedValue(new Error('provider down'))
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const updateSpy = vi
      .spyOn(Collection.prototype, 'updateMany')
      .mockRejectedValueOnce(new Error('bookkeeping failed'))
    try {
      const summary = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
      expect(summary).toEqual({ alerts: 1, sent: 0, failed: 1, skipped: 0 })
      expect(errorSpy).toHaveBeenCalled()
      expect((await alertRows())[0]).toMatchObject({ status: 'sending', attempts: 1 })

      const next = await notifyRateExpiryAlerts({
        now: NOW.getTime() + 1_000,
        origin: ORIGIN,
      })
      expect(next).toEqual({ alerts: 1, sent: 0, failed: 0, skipped: 1 })
      expect(mail.sendMail).toHaveBeenCalledTimes(1)
    } finally {
      updateSpy.mockRestore()
      errorSpy.mockRestore()
    }
  })

  it('does not fire from stale or invalid stored dates and dedupes sent records', async () => {
    const userId = await seedUser('user-1', 'owner@example.test', { locale: 'en' })
    await seedMix(userId, 'Current offer', '2026-01-01')
    await seedMix(userId, 'Impossible', '2026-02-30')
    await seedMix(userId, 'Ancient', '2024-01-01')

    const first = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(first).toEqual({ alerts: 1, sent: 1, failed: 0, skipped: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)

    // The user re-prices the offer on a new approval date: the old sent record
    // stays history, and the new date is a fresh alert with its own dedupe key.
    await database.db!
      .collection('saved_mixes')
      .updateOne({ label: 'Current offer' }, { $set: { 'scenario.approvalDateText': '2025-12-30' } })

    const second = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(second).toEqual({ alerts: 1, sent: 1, failed: 0, skipped: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(2)
    const message = mail.sendMail.mock.calls[1][0] as { html: string }
    expect(message.html).toContain(formatDateOnly('2025-12-30', 'en-US'))
    expect(message.html).toContain(formatDateOnly('2026-01-23', 'en-US'))

    const rows = await alertRows()
    expect(rows).toHaveLength(2)
    expect(rows.map((row) => row.approvalDate).sort()).toEqual(['2025-12-30', '2026-01-01'])
    expect(rows.every((row) => row.status === 'sent')).toBe(true)

    // Reverting to the original date does not re-fire the already-sent alert.
    await database.db!
      .collection('saved_mixes')
      .updateOne({ label: 'Current offer' }, { $set: { 'scenario.approvalDateText': '2026-01-01' } })
    const third = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(third).toEqual({ alerts: 1, sent: 0, failed: 0, skipped: 1 })
    expect(mail.sendMail).toHaveBeenCalledTimes(2)
  })

  it('skips accounts without a valid email address and never writes claims for them', async () => {
    await seedUser('bad-email', 'not-an-email')
    await seedMix('bad-email', 'Broken address', '2026-01-01')
    await seedMix('ghost-user', 'No account', '2026-01-01')

    const summary = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(summary).toEqual({ alerts: 2, sent: 0, failed: 0, skipped: 2 })
    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(await alertRows()).toHaveLength(0)
  })

  it('is a no-op when mail is not configured', async () => {
    const userId = await seedUser('user-1', 'owner@example.test')
    await seedMix(userId, 'First home', '2026-01-01')
    mail.canSendMail.mockReturnValue(false)

    const summary = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(summary).toEqual({ alerts: 0, sent: 0, failed: 0, skipped: 0 })
    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(await alertRows()).toHaveLength(0)
  })

  it('resolves an account whose user id is stored as an ObjectId', async () => {
    const userId = await seedUser('unused', 'objectid@example.test', { objectId: true })
    await seedMix(userId, 'ObjectId owner', '2026-01-01')
    const summary = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(summary).toEqual({ alerts: 1, sent: 1, failed: 0, skipped: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    expect((mail.sendMail.mock.calls[0][0] as { to: string }).to).toBe('objectid@example.test')
  })

  it('honours the per-sweep digest limit', async () => {
    const first = await seedUser('user-1', 'one@example.test', { locale: 'en' })
    const second = await seedUser('user-2', 'two@example.test', { locale: 'en' })
    await seedMix(first, 'First', '2026-01-01')
    await seedMix(second, 'Second', '2026-01-01')

    const summary = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN, limit: 1 })
    expect(summary.sent).toBe(1)
    expect(mail.sendMail).toHaveBeenCalledTimes(1)

    const next = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN, limit: 1 })
    expect(next.sent).toBe(1)
    expect(mail.sendMail).toHaveBeenCalledTimes(2)
  })

  it('honours the saved-offer preference and includes a one-click unsubscribe link', async () => {
    const userId = await seedUser('user-1', 'owner@example.test', { locale: 'en' })
    await seedMix(userId, 'First home', '2026-01-01')
    await updateAlertPreference(userId, false, NOW.getTime())

    const off = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(off).toEqual({ alerts: 1, sent: 0, failed: 0, skipped: 1 })
    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(await alertRows()).toHaveLength(0)

    await updateAlertPreference(userId, true, NOW.getTime())
    const preference = await getOrCreateAlertPreference(userId, NOW.getTime(), 'en')
    const on = await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(on).toEqual({ alerts: 1, sent: 1, failed: 0, skipped: 0 })
    const message = mail.sendMail.mock.calls[0][0] as { html: string; text: string }
    expect(message.html).toContain(
      `${ORIGIN}/api/rate-alerts/unsubscribe?token=${preference.unsubscribeToken}`,
    )
    expect(message.text).toContain(
      `${ORIGIN}/api/rate-alerts/unsubscribe?token=${preference.unsubscribeToken}`,
    )
  })

  it('purges delivery records when the account is deleted', async () => {
    await seedUser('purge-me', 'purge@example.test')
    await seedMix('purge-me', 'First home', '2026-01-01')
    await notifyRateExpiryAlerts({ now: NOW.getTime(), origin: ORIGIN })
    expect(await alertRows()).toHaveLength(1)

    await purgeUserData('purge-me')
    expect(await alertRows()).toHaveLength(0)
  })
})
