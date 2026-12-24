import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

const mail = vi.hoisted(() => ({ sendMail: vi.fn(), canSendMail: vi.fn() }))
vi.mock('@/server/mail/client', () => ({ sendMail: mail.sendMail }))
vi.mock('@/server/mail/config', () => ({ canSendMail: mail.canSendMail }))

import {
  clearMortgageResetReminders,
  getMortgageResetReminder,
  syncMortgageResetReminders,
  unsubscribeMortgageResetReminderByToken,
} from '@/server/alerts/mortgageRepo'
import { MORTGAGE_RESET_REMINDERS_COLLECTION } from '@/server/alerts/schema'
import { notifyMortgageResetReminders } from '@/server/notifications/mortgageReminders'
import { saveFinancialProfile } from '@/server/profile/repo'
import { purgeUserData } from '@/server/auth/deleteAccount'
import { MORTGAGE_REMINDER_CLAIM_TTL_MS } from '@/lib/mortgageReminders'
import { formatDateOnly } from '@/lib/rateValidity'

let mongo: MongoMemoryServer
let client: MongoClient

const ORIGIN = 'https://site.test'
const NOW = Date.UTC(2026, 11, 24, 12, 0, 0)
const TODAY = '2026-12-24'

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = new MongoClient(mongo.getUri())
  await client.connect()
  database.db = client.db('mortgage-reminders-notify-test')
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

function entry(overrides: Record<string, unknown> = {}) {
  return {
    id: 'entry-1',
    label: 'Home mortgage',
    resetDate: '2027-01-15',
    resetReminder: true,
    ...overrides,
  }
}

describe('mortgage reset reminder row sync', () => {
  it('creates rows only for opted-in entries with a valid date and removes them on opt-out', async () => {
    await syncMortgageResetReminders(
      'user-1',
      [
        entry(),
        entry({ id: 'entry-2', resetReminder: false }),
        entry({ id: 'entry-3', resetDate: null }),
        entry({ id: 'entry-4', resetDate: '2026-02-30' }),
        entry({ id: 'entry-5', label: 'Past reset', resetDate: '2026-12-01' }),
      ],
      NOW,
    )
    const rows = await database.db!
      .collection(MORTGAGE_RESET_REMINDERS_COLLECTION)
      .find({})
      .sort({ entryId: 1 })
      .toArray()
    expect(rows.map((row) => row.entryId)).toEqual(['entry-1', 'entry-5'])
    expect(rows.find((row) => row.entryId === 'entry-1')).toMatchObject({
      resetDate: '2027-01-15',
      label: 'Home mortgage',
      state: 'pending',
      attempts: 0,
    })
    expect(rows.find((row) => row.entryId === 'entry-5')).toMatchObject({
      state: 'cancelled',
    })

    // Re-saving the same future date keeps delivery state; a new date re-arms it.
    await syncMortgageResetReminders('user-1', [entry({ label: 'Renamed' })], NOW)
    expect(await database.db!.collection(MORTGAGE_RESET_REMINDERS_COLLECTION).countDocuments({}))
      .toBe(1)
    const renamed = await getMortgageResetReminder('user-1', 'entry-1')
    expect(renamed).toMatchObject({ label: 'Renamed', state: 'pending' })

    await syncMortgageResetReminders(
      'user-1',
      [entry({ resetDate: '2027-02-15' })],
      NOW,
    )
    expect(await getMortgageResetReminder('user-1', 'entry-1')).toMatchObject({
      resetDate: '2027-02-15',
      state: 'pending',
      attempts: 0,
    })

    await syncMortgageResetReminders('user-1', [entry({ resetReminder: false })], NOW)
    expect(await getMortgageResetReminder('user-1', 'entry-1')).toBeNull()

    await syncMortgageResetReminders('user-2', [entry()], NOW)
    expect(await clearMortgageResetReminders('user-2')).toBe(1)
    expect(await clearMortgageResetReminders('')).toBe(0)
  })
})

describe('mortgage reset reminder sweep', () => {
  it('sends one reminder for a due reset date and never sends it twice', async () => {
    const userId = await seedUser('user-1', 'owner@example.test', { locale: 'en' })
    await syncMortgageResetReminders(userId, [entry()], NOW)
    const reminder = await getMortgageResetReminder(userId, 'entry-1')

    const summary = await notifyMortgageResetReminders({
      now: NOW,
      origin: ORIGIN,
      limit: 50,
    })
    expect(summary).toEqual({ reminders: 1, sent: 1, failed: 0, skipped: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    const message = mail.sendMail.mock.calls[0][0] as {
      to: string
      subject: string
      html: string
      text: string
      idempotencyKey: string
    }
    expect(message.to).toBe('owner@example.test')
    expect(message.subject).toBe('Mortgage reset reminder: Home mortgage')
    expect(message.html).toContain('dir="ltr"')
    expect(message.html).toContain(formatDateOnly('2027-01-15', 'en-US'))
    expect(message.html).toContain(`${ORIGIN}/en/profile#profile-finances`)
    expect(message.html).toContain(`${ORIGIN}/en/profile#profile-alerts`)
    expect(message.html).toContain(
      `${ORIGIN}/api/mortgage-reminders/unsubscribe?token=${reminder!.unsubscribeToken}`,
    )
    expect(message.idempotencyKey).toBe(
      `mortgage-reset:${userId}:entry-1:2027-01-15`,
    )
    expect(message.html).not.toContain('900000')
    expect(message.html).not.toContain('4.5%')
    expect(message.text).not.toContain('Monthly payment')

    const repeat = await notifyMortgageResetReminders({ now: NOW, origin: ORIGIN })
    expect(repeat).toEqual({ reminders: 0, sent: 0, failed: 0, skipped: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    expect(await getMortgageResetReminder(userId, 'entry-1')).toMatchObject({
      state: 'sent',
      attempts: 1,
    })
  })

  it('cancels past pending rows without mailing them and skips dates outside 30 days', async () => {
    const userId = await seedUser('user-1', 'owner@example.test', { locale: 'he' })
    await syncMortgageResetReminders(
      userId,
      [
        entry({ id: 'entry-past', resetDate: '2026-12-20' }),
        entry({ id: 'entry-late', resetDate: '2027-02-01' }),
        entry({ id: 'entry-today', resetDate: TODAY }),
        entry({ id: 'entry-edge', resetDate: '2027-01-23' }),
        entry({ id: 'entry-out', resetDate: '2027-01-24' }),
      ],
      NOW,
    )
    // A row that was pending when the date passed is cancelled, not mailed late.
    await database.db!.collection(MORTGAGE_RESET_REMINDERS_COLLECTION).updateOne(
      { userId, entryId: 'entry-past' },
      { $set: { state: 'pending' } },
    )

    const summary = await notifyMortgageResetReminders({ now: NOW, origin: ORIGIN })
    expect(summary).toEqual({ reminders: 2, sent: 2, failed: 0, skipped: 1 })
    expect(mail.sendMail).toHaveBeenCalledTimes(2)
    const rows = await database.db!
      .collection(MORTGAGE_RESET_REMINDERS_COLLECTION)
      .find({})
      .toArray()
    expect(rows.find((row) => row.entryId === 'entry-past')?.state).toBe('cancelled')
    expect(rows.find((row) => row.entryId === 'entry-late')?.state).toBe('pending')
    expect(rows.find((row) => row.entryId === 'entry-edge')?.state).toBe('sent')
    expect(rows.find((row) => row.entryId === 'entry-out')?.state).toBe('pending')
  })

  it('retries a failed send up to three attempts and recovers abandoned claims', async () => {
    const userId = await seedUser('user-1', 'owner@example.test', { locale: 'en' })
    await syncMortgageResetReminders(userId, [entry()], NOW)
    mail.sendMail.mockRejectedValue(new Error('provider down'))

    for (let attempt = 1; attempt <= 3; attempt++) {
      const result = await notifyMortgageResetReminders({ now: NOW, origin: ORIGIN })
      expect(result).toEqual({ reminders: 1, sent: 0, failed: 1, skipped: 0 })
    }
    const afterCapRow = await getMortgageResetReminder(userId, 'entry-1')
    expect(afterCapRow).toMatchObject({ state: 'failed', attempts: 3 })
    const afterCap = await notifyMortgageResetReminders({ now: NOW, origin: ORIGIN })
    expect(afterCap).toEqual({ reminders: 0, sent: 0, failed: 0, skipped: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(3)

    // A stale sending claim below the cap returns to pending and sends later.
    const second = await seedUser('user-2', 'two@example.test', { locale: 'en' })
    await syncMortgageResetReminders(second, [entry({ id: 'entry-2' })], NOW)
    await database.db!.collection(MORTGAGE_RESET_REMINDERS_COLLECTION).updateOne(
      { userId: second, entryId: 'entry-2' },
      {
        $set: {
          state: 'sending',
          attempts: 1,
          claimedAt: new Date(NOW - MORTGAGE_REMINDER_CLAIM_TTL_MS - 60_000),
        },
      },
    )
    mail.sendMail.mockReset()
    mail.sendMail.mockResolvedValue(undefined)
    const recovered = await notifyMortgageResetReminders({ now: NOW, origin: ORIGIN })
    expect(recovered).toEqual({ reminders: 1, sent: 1, failed: 0, skipped: 0 })
    expect(await getMortgageResetReminder(second, 'entry-2')).toMatchObject({
      state: 'sent',
      attempts: 2,
    })
  })

  it('does not send stale claims at the attempt cap and handles missing emails', async () => {
    const userId = await seedUser('user-1', 'not-an-email', { locale: 'en' })
    await syncMortgageResetReminders(userId, [entry()], NOW)
    const result = await notifyMortgageResetReminders({ now: NOW, origin: ORIGIN })
    expect(result).toEqual({ reminders: 1, sent: 0, failed: 1, skipped: 0 })
    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(await getMortgageResetReminder(userId, 'entry-1')).toMatchObject({
      state: 'pending',
      attempts: 1,
    })

    await database.db!.collection(MORTGAGE_RESET_REMINDERS_COLLECTION).updateOne(
      { userId, entryId: 'entry-1' },
      {
        $set: {
          state: 'sending',
          attempts: 3,
          claimedAt: new Date(NOW - MORTGAGE_REMINDER_CLAIM_TTL_MS - 60_000),
        },
      },
    )
    const exhausted = await notifyMortgageResetReminders({ now: NOW, origin: ORIGIN })
    expect(exhausted).toEqual({ reminders: 0, sent: 0, failed: 1, skipped: 0 })
    expect(await getMortgageResetReminder(userId, 'entry-1')).toMatchObject({
      state: 'failed',
      attempts: 3,
    })
  })

  it('uses the account locale for ObjectId users and is a no-op without mail', async () => {
    const userId = await seedUser('user-1', 'object@example.test', {
      locale: 'he',
      objectId: true,
    })
    await syncMortgageResetReminders(userId, [entry()], NOW)

    mail.canSendMail.mockReturnValueOnce(false)
    const off = await notifyMortgageResetReminders({ now: NOW, origin: ORIGIN })
    expect(off).toEqual({ reminders: 0, sent: 0, failed: 0, skipped: 0 })
    expect(mail.sendMail).not.toHaveBeenCalled()

    mail.canSendMail.mockReturnValue(true)
    const on = await notifyMortgageResetReminders({ now: NOW, origin: ORIGIN })
    expect(on.sent).toBe(1)
    const message = mail.sendMail.mock.calls[0][0] as { to: string; html: string }
    expect(message.to).toBe('object@example.test')
    expect(message.html).toContain('dir="rtl"')
    expect(message.html).toContain(`${ORIGIN}/profile#profile-finances`)
    expect(message.html).toContain(`${ORIGIN}/profile#profile-alerts`)
  })
})

describe('mortgage reminder unsubscribe and purge', () => {
  it('cancels the row, turns the profile flag off and reports repeated clicks', async () => {
    const userId = await seedUser('user-1', 'owner@example.test', { locale: 'en' })
    await saveFinancialProfile(userId, {
      mortgages: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          label: 'Home mortgage',
          lender: null,
          trackType: 'fixed',
          balance: 900000,
          annualRatePercent: 4.5,
          monthlyPayment: 4500,
          resetDate: '2027-01-15',
          resetReminder: true,
          endDate: null,
          provenance: { asOfDate: null, lastVerifiedAt: null },
        },
      ],
      otherLoans: [],
      pensions: [],
      insurances: [],
      properties: [],
      incomes: [],
    })
    await syncMortgageResetReminders(
      userId,
      [
        entry({
          id: '11111111-1111-4111-8111-111111111111',
        }),
      ],
      NOW,
    )
    const row = await getMortgageResetReminder(
      userId,
      '11111111-1111-4111-8111-111111111111',
    )
    const token = row!.unsubscribeToken

    expect(await unsubscribeMortgageResetReminderByToken('')).toBeNull()
    expect(await unsubscribeMortgageResetReminderByToken('unknown')).toBeNull()
    const first = await unsubscribeMortgageResetReminderByToken(token, NOW)
    expect(first).toEqual({ locale: 'he', changed: true, id: row!.id })
    expect(await getMortgageResetReminder(
      userId,
      '11111111-1111-4111-8111-111111111111',
    )).toMatchObject({ state: 'cancelled' })

    const profile = await database.db!
      .collection('financial_profiles')
      .findOne({ userId })
    expect(profile?.mortgages?.[0]?.resetReminder).toBe(false)

    const second = await unsubscribeMortgageResetReminderByToken(token, NOW)
    expect(second).toEqual({ locale: 'he', changed: false, id: row!.id })
  })

  it('purges reminder rows when the account is deleted', async () => {
    await seedUser('purge-me', 'purge@example.test', { locale: 'en' })
    await syncMortgageResetReminders('purge-me', [entry()], NOW)
    expect(
      await database.db!.collection(MORTGAGE_RESET_REMINDERS_COLLECTION).countDocuments({}),
    ).toBe(1)
    await purgeUserData('purge-me')
    expect(
      await database.db!.collection(MORTGAGE_RESET_REMINDERS_COLLECTION).countDocuments({}),
    ).toBe(0)
  })
})
