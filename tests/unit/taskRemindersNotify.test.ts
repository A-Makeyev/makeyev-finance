import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

const mail = vi.hoisted(() => ({ sendMail: vi.fn(), canSendMail: vi.fn() }))
vi.mock('@/server/mail/client', () => ({ sendMail: mail.sendMail }))
vi.mock('@/server/mail/config', () => ({ canSendMail: mail.canSendMail }))

import { notifyTaskReminders } from '@/server/notifications/taskReminders'
import {
  REMINDER_CLAIM_TTL_MS,
  REMINDER_MAX_ATTEMPTS,
  reminderIdempotencyKey,
} from '@/server/crm/tasks'
import { buildTaskReminderEmail, formatTaskDue } from '@/server/mail/taskReminder'

let mongo: MongoMemoryServer
let client: MongoClient

const NOW = new Date('2026-03-10T12:00:00.000Z')
const ORIGIN = 'https://site.test'
const DUE = new Date('2026-03-10T13:00:00.000Z')
const REMIND = new Date('2026-03-10T11:30:00.000Z')

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = await new MongoClient(mongo.getUri()).connect()
  database.db = client.db('task-reminders-test')
})

beforeEach(async () => {
  for (const collection of await database.db!.collections()) await collection.deleteMany({})
  mail.sendMail.mockReset()
  mail.canSendMail.mockReset()
  mail.canSendMail.mockReturnValue(true)
  mail.sendMail.mockResolvedValue(undefined)
})

afterAll(async () => {
  await client?.close()
  await mongo?.stop()
})

async function seedUser(email: string, options: { locale?: string; objectId?: boolean } = {}) {
  const _id: string | ObjectId = options.objectId ? new ObjectId() : email
  await database.db!
    .collection<{ _id: string | ObjectId; email: string; locale?: string }>('user')
    .insertOne({
      _id,
      email,
      ...(options.locale ? { locale: options.locale } : {}),
    })
  return String(_id)
}

async function seedCase(status: 'active' | 'revoked' = 'active') {
  const result = await database.db!.collection('advisor_cases').insertOne({
    clientUserId: 'client-1',
    mixId: 'mix-1',
    assignedAdvisorId: 'advisor-1',
    status,
    stageId: 'new',
    collaborators: [],
    nextAction: '',
    createdBy: 'client-1',
    createdAt: NOW,
    updatedAt: NOW,
    acceptedAt: NOW,
    history: [],
  })
  return result.insertedId
}

async function seedTask(input: {
  caseId: ObjectId
  ownerId: string | null
  title?: string
  status?: 'open' | 'done' | 'cancelled'
  reminderState?: string
  remindAt?: Date | null
  dueAt?: Date | null
  claimedAt?: Date | null
  attempts?: number
}) {
  const result = await database.db!.collection('advisor_tasks').insertOne({
    caseId: input.caseId.toHexString(),
    clientUserId: 'client-1',
    title: input.title ?? 'Call the client',
    notes: 'Internal notes that must not be emailed',
    stageId: null,
    ownerId: input.ownerId,
    dueAt: input.dueAt === undefined ? DUE : input.dueAt,
    timeZone: 'Asia/Jerusalem',
    locale: 'he',
    priority: 'high',
    status: input.status ?? 'open',
    remindAt: input.remindAt === undefined ? REMIND : input.remindAt,
    reminderState: input.reminderState ?? 'pending',
    reminderAttempts: input.attempts ?? 0,
    reminderClaimedAt: input.claimedAt ?? null,
    reminderSentAt: null,
    reminderLastAttemptAt: null,
    createdBy: input.ownerId ?? 'advisor-1',
    createdAt: NOW,
    updatedAt: NOW,
    completedAt: null,
  })
  return result.insertedId
}

describe('task reminder email content', () => {
  it('formats the due time in the task time zone across DST and escapes the title', () => {
    // 06:00 UTC on 27 March 2026 is 09:00 Israel Daylight Time.
    expect(formatTaskDue(new Date('2026-03-27T06:00:00.000Z'), 'Asia/Jerusalem', 'en')).toContain('9:00 AM')
    expect(formatTaskDue(new Date('2026-03-26T07:00:00.000Z'), 'Asia/Jerusalem', 'en')).toContain('9:00 AM')
    // The same UTC time in winter is 08:00 local (UTC+2).
    expect(formatTaskDue(new Date('2026-03-26T06:00:00.000Z'), 'Asia/Jerusalem', 'en')).toContain('8:00 AM')

    const content = buildTaskReminderEmail({
      locale: 'en',
      priority: 'high',
      title: '<script>alert(1)</script> & more',
      dueAt: DUE,
      timeZone: 'Asia/Jerusalem',
      link: `${ORIGIN}/en/advisor`,
    })
    expect(content.subject).toBe('Task reminder: <script>alert(1)</script> & more')
    expect(content.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; more')
    expect(content.html).not.toContain('<script>')
    expect(content.html).toContain('dir="ltr"')
    expect(content.html).toContain(`href="${ORIGIN}/en/advisor"`)
    expect(content.text).toContain('Priority: High')
    expect(content.text).toContain(`${ORIGIN}/en/advisor`)

    const hebrew = buildTaskReminderEmail({
      locale: 'he',
      priority: 'normal',
      title: 'להתקשר ללקוח',
      dueAt: DUE,
      timeZone: 'Asia/Jerusalem',
      link: `${ORIGIN}/advisor`,
    })
    expect(hebrew.html).toContain('dir="rtl"')
    expect(hebrew.html).toContain('להתקשר ללקוח')
    expect(hebrew.subject).toContain('להתקשר ללקוח')
  })
})

describe('task reminder sweep', () => {
  it('sends one reminder to the owner with a stable idempotency key and never twice', async () => {
    await seedUser('owner@example.test', { locale: 'en', objectId: true })
    const ownerId = String(
      (await database.db!.collection('user').findOne({ email: 'owner@example.test' }))?._id,
    )
    const caseId = await seedCase()
    const taskId = await seedTask({ caseId, ownerId })

    const summary = await notifyTaskReminders({ now: NOW.getTime(), origin: ORIGIN })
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
    expect(message.idempotencyKey).toBe(reminderIdempotencyKey(taskId.toHexString(), REMIND))
    expect(message.subject).toContain('Call the client')
    expect(message.html).toContain(`${ORIGIN}/en/advisor`)
    expect(message.html).not.toContain('Internal notes')
    expect(message.text).not.toContain('Internal notes')

    const stored = await database.db!
      .collection('advisor_tasks')
      .findOne({ _id: taskId })
    expect(stored?.reminderState).toBe('sent')
    expect(stored?.reminderAttempts).toBe(1)
    expect(stored?.reminderSentAt?.toISOString()).toBe(NOW.toISOString())

    const repeat = await notifyTaskReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(repeat).toEqual({ reminders: 0, sent: 0, failed: 0, skipped: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
  })

  it('skips reminders older than 24 hours and cancels reminders on closed or revoked work', async () => {
    const ownerId = await seedUser('owner@example.test', { objectId: true })
    const caseId = await seedCase()
    const revokedCase = await seedCase('revoked')
    const old = await seedTask({
      caseId,
      ownerId,
      remindAt: new Date(NOW.getTime() - 24 * 60 * 60 * 1000 - 1),
    })
    const done = await seedTask({ caseId, ownerId, status: 'done' })
    const revoked = await seedTask({ caseId: revokedCase, ownerId })

    const summary = await notifyTaskReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(summary.sent).toBe(0)
    expect(summary.skipped).toBe(3)
    const docs = await database.db!.collection('advisor_tasks').find({}).toArray()
    expect(docs.find((doc) => doc._id.equals(old))?.reminderState).toBe('cancelled')
    expect(docs.find((doc) => doc._id.equals(done))?.reminderState).toBe('cancelled')
    expect(docs.find((doc) => doc._id.equals(revoked))?.reminderState).toBe('cancelled')
  })

  it('retries a failed provider call up to the attempt cap and never sends past it', async () => {
    const ownerId = await seedUser('owner@example.test', { objectId: true })
    const caseId = await seedCase()
    const taskId = await seedTask({ caseId, ownerId })
    mail.sendMail.mockRejectedValue(new Error('provider down'))

    const first = await notifyTaskReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(first.failed).toBe(1)
    let stored = await database.db!.collection('advisor_tasks').findOne({ _id: taskId })
    expect(stored?.reminderState).toBe('pending')
    expect(stored?.reminderAttempts).toBe(1)

    await notifyTaskReminders({ now: NOW.getTime(), origin: ORIGIN })
    await notifyTaskReminders({ now: NOW.getTime(), origin: ORIGIN })
    stored = await database.db!.collection('advisor_tasks').findOne({ _id: taskId })
    expect(stored?.reminderState).toBe('failed')
    expect(stored?.reminderAttempts).toBe(REMINDER_MAX_ATTEMPTS)

    const afterCap = await notifyTaskReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(afterCap.reminders).toBe(0)
    expect(mail.sendMail).toHaveBeenCalledTimes(3)

    // A provider success on a later attempt marks the same stable key as sent.
    const calls = mail.sendMail.mock.calls.map((call) => (call[0] as { idempotencyKey: string }).idempotencyKey)
    expect(new Set(calls).size).toBe(1)
    expect(calls[0]).toBe(reminderIdempotencyKey(taskId.toHexString(), REMIND))
  })

  it('recovers a stale sending claim and fails one that already used its attempts', async () => {
    const ownerId = await seedUser('owner@example.test', { objectId: true })
    const caseId = await seedCase()
    const staleRetry = await seedTask({
      caseId,
      ownerId,
      reminderState: 'sending',
      claimedAt: new Date(NOW.getTime() - REMINDER_CLAIM_TTL_MS - 1),
      attempts: 1,
    })
    const staleCap = await seedTask({
      caseId,
      ownerId,
      reminderState: 'sending',
      claimedAt: new Date(NOW.getTime() - REMINDER_CLAIM_TTL_MS - 1),
      attempts: REMINDER_MAX_ATTEMPTS,
    })

    const summary = await notifyTaskReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(summary.failed).toBe(1)
    expect(summary.sent).toBe(1)
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    const docs = await database.db!.collection('advisor_tasks').find({}).toArray()
    expect(docs.find((doc) => doc._id.equals(staleRetry))?.reminderState).toBe('sent')
    expect(docs.find((doc) => doc._id.equals(staleCap))?.reminderState).toBe('failed')
  })

  it('does nothing when mail is not configured and leaves the reminder pending', async () => {
    mail.canSendMail.mockReturnValue(false)
    const ownerId = await seedUser('owner@example.test', { objectId: true })
    const caseId = await seedCase()
    const taskId = await seedTask({ caseId, ownerId })

    const summary = await notifyTaskReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(summary).toEqual({ reminders: 0, sent: 0, failed: 0, skipped: 0 })
    expect(mail.sendMail).not.toHaveBeenCalled()
    const stored = await database.db!.collection('advisor_tasks').findOne({ _id: taskId })
    expect(stored?.reminderState).toBe('pending')
  })

  it('marks a reminder cancelled when the owner account no longer exists', async () => {
    const caseId = await seedCase()
    const taskId = await seedTask({ caseId, ownerId: null })
    const summary = await notifyTaskReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(summary.skipped).toBe(1)
    expect(mail.sendMail).not.toHaveBeenCalled()
    const stored = await database.db!.collection('advisor_tasks').findOne({ _id: taskId })
    expect(stored?.reminderState).toBe('cancelled')
  })
})
