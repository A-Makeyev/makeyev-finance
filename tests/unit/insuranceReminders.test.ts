import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server'

const database = vi.hoisted(() => ({ db: null as Db | null }))
vi.mock('@/server/auth/mongo', () => ({ getDb: async () => database.db! }))

const mail = vi.hoisted(() => ({ sendMail: vi.fn(), canSendMail: vi.fn() }))
vi.mock('@/server/mail/client', () => ({ sendMail: mail.sendMail }))
vi.mock('@/server/mail/config', () => ({ canSendMail: mail.canSendMail }))

import { notifyInsuranceReminders } from '@/server/notifications/insuranceReminders'
import { buildInsuranceReminderEmail } from '@/server/mail/insuranceReminder'
import { INSURANCE_RENEWAL_REMINDERS_COLLECTION } from '@/server/partners/schema'
import {
  INSURANCE_REMINDER_CLAIM_TTL_MS,
  INSURANCE_REMINDER_MAX_ATTEMPTS,
  insuranceReminderIdempotencyKey,
} from '@/lib/insuranceReminders'
import { formatDateOnly } from '@/lib/rateValidity'
import { en } from '@/i18n/en'
import { he } from '@/i18n/he'

let mongo: MongoMemoryServer
let client: MongoClient

const NOW = new Date('2026-03-10T12:00:00.000Z')
const ORIGIN = 'https://site.test'

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  client = new MongoClient(mongo.getUri())
  await client.connect()
  database.db = client.db('insurance-reminders-test')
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

describe('insurance renewal reminder email', () => {
  it('builds an English LTR message with escaped values and the profile link', () => {
    const link = `${ORIGIN}/en/profile#profile-finances`
    const content = buildInsuranceReminderEmail({
      locale: 'en',
      label: '<script>alert(1)</script> & Life',
      provider: 'Insurer <b>Co</b>',
      policyType: 'life',
      renewalDate: '2027-01-15',
      link,
    })

    const copy = en.translation.partners.insuranceEmail
    const copyTypes = en.translation.financialProfile.policyTypes

    expect(content.subject).toContain('Insurance renewal reminder:')
    expect(content.subject).toContain('<script>alert(1)</script> & Life')
    expect(content.subject).not.toMatch(/[\r\n]/)
    expect(content.html).toContain('dir="ltr"')
    expect(content.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; Life')
    expect(content.html).not.toContain('<script>')
    expect(content.html).not.toContain('<b>Co</b>')
    expect(content.html).toContain('Insurer &lt;b&gt;Co&lt;/b&gt;')
    expect(content.html).toContain(copyTypes.life)
    expect(content.html).toContain(formatDateOnly('2027-01-15', 'en-US'))
    expect(content.html).toContain(`href="${link}"`)
    expect(content.text).toContain(`Policy: <script>alert(1)</script> & Life`)
    expect(content.text).toContain(`Provider: Insurer <b>Co</b>`)
    expect(content.text).toContain(`${copy.openProfile}: ${link}`)
    expect(content.text).toContain(copy.footer)
    expect(content.text.toLowerCase()).not.toContain('coverage')
    expect(content.text.toLowerCase()).not.toContain('premium')
  })

  it('builds a Hebrew RTL message and omits rows when provider and policy type are null', () => {
    const link = `${ORIGIN}/profile#profile-finances`
    const content = buildInsuranceReminderEmail({
      locale: 'he',
      label: 'ביטוח חיים',
      provider: null,
      policyType: null,
      renewalDate: '2027-01-15',
      link,
    })

    const copy = he.translation.partners.insuranceEmail
    expect(content.html).toContain('dir="rtl"')
    expect(content.html).toContain('lang="he"')
    expect(content.subject).toBe(`${copy.subject.replace('{{label}}', 'ביטוח חיים')}`)
    expect(content.html).toContain(copy.heading)
    expect(content.html).toContain('ביטוח חיים')
    expect(content.html).not.toContain(`${copy.providerLabel}:`)
    expect(content.html).not.toContain(`${copy.policyTypeLabel}:`)
    expect(content.text).not.toContain(copy.providerLabel)
    expect(content.text).not.toContain(copy.policyTypeLabel)
    expect(content.text).toContain(formatDateOnly('2027-01-15', 'he-IL'))
    expect(content.text).toContain(link)
  })

  it('strips CR/LF from the subject so a label cannot inject headers', () => {
    const content = buildInsuranceReminderEmail({
      locale: 'en',
      label: 'Life\r\nBcc: someone@example.test',
      provider: null,
      policyType: 'other',
      renewalDate: '2027-01-15',
      link: `${ORIGIN}/en/profile#profile-finances`,
    })
    expect(content.subject).not.toContain('\r')
    expect(content.subject).not.toContain('\n')
    expect(content.subject).toBe('Insurance renewal reminder: Life Bcc: someone@example.test')
  })
})

async function seedUser(
  id: string,
  email: string,
  options: { locale?: string; language?: string; objectId?: boolean } = {},
) {
  const _id: string | ObjectId = options.objectId ? new ObjectId(id) : id
  await database.db!
    .collection<{ _id: string | ObjectId; email: string; locale?: string; language?: string }>('user')
    .insertOne({
      _id,
      email,
      ...(options.locale !== undefined ? { locale: options.locale } : {}),
      ...(options.language !== undefined ? { language: options.language } : {}),
    })
}

async function seedReminder(input: {
  userId: string
  entryId?: string
  renewalDate?: string
  label?: string
  provider?: string | null
  policyType?: string | null
  state?: string
  attempts?: number
  claimedAt?: Date | null
}) {
  const now = new Date('2026-03-01T00:00:00.000Z')
  const doc = {
    id: `reminder-${input.entryId ?? 'entry-1'}-${input.userId}`,
    userId: input.userId,
    entryId: input.entryId ?? 'entry-1',
    renewalDate: input.renewalDate ?? '2026-03-20',
    label: input.label ?? 'Life policy',
    provider: input.provider === undefined ? 'Insurer' : input.provider,
    policyType: input.policyType === undefined ? 'life' : input.policyType,
    state: input.state ?? 'pending',
    attempts: input.attempts ?? 0,
    claimedAt: input.claimedAt ?? null,
    sentAt: null,
    lastAttemptAt: null,
    createdAt: now,
    updatedAt: now,
  }
  await database.db!.collection(INSURANCE_RENEWAL_REMINDERS_COLLECTION).insertOne(doc)
  return doc
}

async function readReminder(userId: string, entryId = 'entry-1') {
  return database.db!
    .collection(INSURANCE_RENEWAL_REMINDERS_COLLECTION)
    .findOne({ userId, entryId })
}

describe('insurance renewal reminder sweep', () => {
  it('sends within the 30-day window, cancels past rows and respects locale links', async () => {
    await seedUser('user-he', 'he@example.test', { locale: 'he' })
    const enId = new ObjectId()
    await seedUser(enId.toHexString(), 'en@example.test', {
      objectId: true,
      locale: 'en-US',
    })

    await seedReminder({ userId: 'user-he', entryId: 'entry-today', renewalDate: '2026-03-10' })
    await seedReminder({
      userId: enId.toHexString(),
      entryId: 'entry-edge',
      renewalDate: '2026-04-09',
      label: 'Home structure',
      policyType: 'structure',
      provider: null,
    })
    await seedReminder({ userId: 'user-he', entryId: 'entry-far', renewalDate: '2026-04-10' })
    await seedReminder({ userId: 'user-he', entryId: 'entry-past', renewalDate: '2026-03-09' })
    await seedReminder({
      userId: 'user-he',
      entryId: 'entry-past-sent',
      renewalDate: '2026-03-09',
      state: 'sent',
    })

    const summary = await notifyInsuranceReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(summary).toEqual({ reminders: 2, sent: 2, failed: 0, skipped: 1 })
    expect(mail.sendMail).toHaveBeenCalledTimes(2)

    const calls = mail.sendMail.mock.calls.map((call) => call[0] as {
      to: string
      html: string
      text: string
      idempotencyKey: string
    })
    const heMessage = calls.find((message) => message.to === 'he@example.test')!
    const enMessage = calls.find((message) => message.to === 'en@example.test')!
    expect(heMessage.html).toContain('dir="rtl"')
    expect(heMessage.html).toContain(`${ORIGIN}/profile#profile-finances`)
    expect(heMessage.idempotencyKey).toBe(
      insuranceReminderIdempotencyKey('user-he', 'entry-today', '2026-03-10'),
    )
    expect(enMessage.html).toContain('dir="ltr"')
    expect(enMessage.html).toContain(`${ORIGIN}/en/profile#profile-finances`)
    expect(enMessage.html).toContain('Home structure')
    expect(enMessage.text).not.toContain('Provider:')
    expect(enMessage.idempotencyKey).toBe(
      insuranceReminderIdempotencyKey(enId.toHexString(), 'entry-edge', '2026-04-09'),
    )

    expect(await readReminder('user-he', 'entry-today')).toMatchObject({
      state: 'sent',
      attempts: 1,
      claimedAt: null,
    })
    expect((await readReminder('user-he', 'entry-today'))?.sentAt).toEqual(NOW)
    expect(await readReminder(enId.toHexString(), 'entry-edge')).toMatchObject({
      state: 'sent',
      attempts: 1,
    })
    expect(await readReminder('user-he', 'entry-far')).toMatchObject({ state: 'pending', attempts: 0 })
    expect(await readReminder('user-he', 'entry-past')).toMatchObject({ state: 'cancelled' })
    expect(await readReminder('user-he', 'entry-past-sent')).toMatchObject({ state: 'sent' })

    const repeat = await notifyInsuranceReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(repeat).toEqual({ reminders: 0, sent: 0, failed: 0, skipped: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(2)
  })

  it('retries failed sends up to the attempt cap with the same idempotency key', async () => {
    await seedUser('user-1', 'owner@example.test', { locale: 'he' })
    await seedReminder({ userId: 'user-1', renewalDate: '2026-03-20' })
    mail.sendMail.mockRejectedValue(new Error('provider down'))

    const first = await notifyInsuranceReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(first).toEqual({ reminders: 1, sent: 0, failed: 1, skipped: 0 })
    expect(await readReminder('user-1')).toMatchObject({ state: 'pending', attempts: 1, claimedAt: null })

    const second = await notifyInsuranceReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(second).toEqual({ reminders: 1, sent: 0, failed: 1, skipped: 0 })
    expect(await readReminder('user-1')).toMatchObject({ state: 'pending', attempts: 2 })

    const third = await notifyInsuranceReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(third).toEqual({ reminders: 1, sent: 0, failed: 1, skipped: 0 })
    expect(await readReminder('user-1')).toMatchObject({
      state: 'failed',
      attempts: INSURANCE_REMINDER_MAX_ATTEMPTS,
      claimedAt: null,
    })

    const afterCap = await notifyInsuranceReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(afterCap).toEqual({ reminders: 0, sent: 0, failed: 0, skipped: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(3)
    const keys = mail.sendMail.mock.calls.map(
      (call) => (call[0] as { idempotencyKey: string }).idempotencyKey,
    )
    expect(new Set(keys)).toEqual(
      new Set([insuranceReminderIdempotencyKey('user-1', 'entry-1', '2026-03-20')]),
    )
  })

  it('recovers stale sending claims below the cap and fails those at the cap', async () => {
    await seedUser('user-1', 'owner@example.test', { locale: 'en' })
    await seedReminder({
      userId: 'user-1',
      entryId: 'stale-retry',
      state: 'sending',
      attempts: 1,
      claimedAt: new Date(NOW.getTime() - INSURANCE_REMINDER_CLAIM_TTL_MS - 1),
    })
    await seedReminder({
      userId: 'user-1',
      entryId: 'stale-cap',
      state: 'sending',
      attempts: INSURANCE_REMINDER_MAX_ATTEMPTS,
      claimedAt: new Date(NOW.getTime() - INSURANCE_REMINDER_CLAIM_TTL_MS - 1),
    })
    await seedReminder({
      userId: 'user-1',
      entryId: 'fresh-claim',
      state: 'sending',
      attempts: 1,
      claimedAt: new Date(NOW.getTime() - 1000),
    })

    const summary = await notifyInsuranceReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(summary).toEqual({ reminders: 1, sent: 1, failed: 1, skipped: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)

    expect(await readReminder('user-1', 'stale-retry')).toMatchObject({ state: 'sent', attempts: 2 })
    expect(await readReminder('user-1', 'stale-cap')).toMatchObject({ state: 'failed', attempts: 3 })
    expect(await readReminder('user-1', 'fresh-claim')).toMatchObject({ state: 'sending' })
  })

  it('returns a due reminder to pending when the owner has no usable email', async () => {
    await seedReminder({ userId: 'ghost-user', renewalDate: '2026-03-20' })

    const summary = await notifyInsuranceReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(summary).toEqual({ reminders: 1, sent: 0, failed: 1, skipped: 0 })
    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(await readReminder('ghost-user')).toMatchObject({
      state: 'pending',
      attempts: 1,
      claimedAt: null,
    })

    await seedUser('invalid-email', 'not-an-email', { locale: 'en' })
    await seedReminder({ userId: 'invalid-email', entryId: 'entry-1' })
    await notifyInsuranceReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(mail.sendMail).not.toHaveBeenCalled()
  })

  it('does nothing when mail is not configured', async () => {
    mail.canSendMail.mockReturnValue(false)
    await seedUser('user-1', 'owner@example.test', { locale: 'en' })
    await seedReminder({ userId: 'user-1', renewalDate: '2026-03-20' })

    const summary = await notifyInsuranceReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(summary).toEqual({ reminders: 0, sent: 0, failed: 0, skipped: 0 })
    expect(mail.sendMail).not.toHaveBeenCalled()
    expect(await readReminder('user-1')).toMatchObject({ state: 'pending', attempts: 0 })
  })

  it('bounds the number of messages per sweep and strips a trailing slash from the origin', async () => {
    await seedUser('user-1', 'owner@example.test', { language: 'en-GB' })
    await seedReminder({ userId: 'user-1', entryId: 'entry-a', renewalDate: '2026-03-11' })
    await seedReminder({ userId: 'user-1', entryId: 'entry-b', renewalDate: '2026-03-12' })

    const first = await notifyInsuranceReminders({
      now: NOW.getTime(),
      origin: `${ORIGIN}/`,
      limit: 1,
    })
    expect(first).toEqual({ reminders: 1, sent: 1, failed: 0, skipped: 0 })
    const message = mail.sendMail.mock.calls[0][0] as { html: string }
    expect(message.html).toContain(`${ORIGIN}/en/profile#profile-finances`)
    expect(message.html).not.toContain(`${ORIGIN}//en/profile`)

    const second = await notifyInsuranceReminders({ now: NOW.getTime(), origin: ORIGIN })
    expect(second).toEqual({ reminders: 1, sent: 1, failed: 0, skipped: 0 })
    expect(mail.sendMail).toHaveBeenCalledTimes(2)
  })
})
