import { ObjectId, type Db, type Filter, type WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { siteOrigin } from '@/config/siteUrl'
import { canSendMail } from '../mail/config'
import { isEmailLike } from '../mail/contact'
import { sendMail, type MailTransport } from '../mail/client'
import { buildInsuranceReminderEmail } from '../mail/insuranceReminder'
import {
  addDaysToDateOnly,
  insuranceReminderIdempotencyKey,
  INSURANCE_REMINDER_CLAIM_TTL_MS,
  INSURANCE_REMINDER_MAX_ATTEMPTS,
  INSURANCE_REMINDER_WINDOW_DAYS,
  reminderDateOnly,
} from '@/lib/insuranceReminders'
import { INSURANCE_RENEWAL_REMINDERS_COLLECTION } from '../partners/schema'
import type { InsuranceReminderRecord } from '../partners/repo'

/**
 * Insurance renewal reminder delivery sweep.
 *
 * Mirrors the task-reminder sweep: due rows are claimed atomically
 * (pending -> sending) before the mail is sent, stale claims are recovered,
 * attempts cap at three, and a failed send returns to the pending pool. Each
 * message carries a stable provider idempotency key built from the owner,
 * entry and renewal date, so overlapping runs or a crash after provider
 * acceptance cannot deliver the same renewal reminder twice. Past renewal
 * dates are cancelled rather than mailed late.
 */

type ReminderDoc = InsuranceReminderRecord

interface UserContactDoc {
  _id: string | ObjectId
  email?: unknown
  locale?: unknown
  language?: unknown
}

function contactLocale(doc: UserContactDoc): 'he' | 'en' {
  const raw = typeof doc.locale === 'string' ? doc.locale : doc.language
  return typeof raw === 'string' && raw.toLowerCase().startsWith('en') ? 'en' : 'he'
}

async function loadUserContacts(
  userIds: string[],
): Promise<Map<string, { email: string; locale: 'he' | 'en' }>> {
  const contacts = new Map<string, { email: string; locale: 'he' | 'en' }>()
  const unique = [...new Set(userIds.filter(Boolean))]
  if (unique.length === 0) return contacts
  const db = await getDb()
  const forms = unique.flatMap((id) => [
    id,
    ...(ObjectId.isValid(id) ? [new ObjectId(id)] : []),
  ])
  const docs = await db
    .collection<UserContactDoc>('user')
    .find(
      { _id: { $in: forms } } as unknown as Filter<UserContactDoc>,
      { projection: { email: 1, locale: 1, language: 1 } },
    )
    .toArray()
  for (const doc of docs) {
    const email = typeof doc.email === 'string' ? doc.email.trim() : ''
    if (!email || !isEmailLike(email)) continue
    contacts.set(String(doc._id), { email, locale: contactLocale(doc) })
  }
  return contacts
}

export interface InsuranceRemindersNotifyOptions {
  transport?: MailTransport
  now?: number
  /** Test override; defaults to the configured public origin. */
  origin?: string
  /** Upper bound on delivered reminder messages per sweep. */
  limit?: number
}

export interface InsuranceRemindersNotifySummary {
  reminders: number
  sent: number
  failed: number
  skipped: number
}

async function markState(
  db: Db,
  ids: ObjectId[],
  patch: Partial<
    Pick<ReminderDoc, 'state' | 'claimedAt' | 'sentAt' | 'lastAttemptAt'>
  > & { updatedAt?: Date },
): Promise<void> {
  if (ids.length === 0) return
  await db
    .collection<ReminderDoc>(INSURANCE_RENEWAL_REMINDERS_COLLECTION)
    .updateMany({ _id: { $in: ids } }, { $set: patch })
}

export async function notifyInsuranceReminders(
  options: InsuranceRemindersNotifyOptions = {},
): Promise<InsuranceRemindersNotifySummary> {
  const summary: InsuranceRemindersNotifySummary = {
    reminders: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
  }
  if (!canSendMail()) return summary

  const nowMs = options.now ?? Date.now()
  const now = new Date(nowMs)
  const origin = (options.origin ?? siteOrigin()).replace(/\/+$/, '')
  const limit = Math.max(1, options.limit ?? 50)
  const today = reminderDateOnly(nowMs)
  const windowEnd = addDaysToDateOnly(today, INSURANCE_REMINDER_WINDOW_DAYS)
  if (!windowEnd) return summary
  const db = await getDb()
  const collection = db.collection<ReminderDoc>(INSURANCE_RENEWAL_REMINDERS_COLLECTION)

  // 1. Recover abandoned claims: retry below the cap, fail at the cap.
  const staleClaims = (await collection
    .find({
      state: 'sending',
      claimedAt: { $lt: new Date(nowMs - INSURANCE_REMINDER_CLAIM_TTL_MS) },
    })
    .limit(500)
    .toArray()) as WithId<ReminderDoc>[]
  const exhausted: ObjectId[] = []
  const recoverable: ObjectId[] = []
  for (const reminder of staleClaims) {
    if (reminder.attempts >= INSURANCE_REMINDER_MAX_ATTEMPTS) exhausted.push(reminder._id)
    else recoverable.push(reminder._id)
  }
  await markState(db, exhausted, {
    state: 'failed',
    claimedAt: null,
    lastAttemptAt: now,
    updatedAt: now,
  })
  summary.failed += exhausted.length
  await markState(db, recoverable, {
    state: 'pending',
    claimedAt: null,
    lastAttemptAt: now,
    updatedAt: now,
  })

  // 2. Cancel pending reminders whose renewal date already passed.
  const past = await collection.updateMany(
    { state: 'pending', renewalDate: { $lt: today } },
    { $set: { state: 'cancelled', claimedAt: null, updatedAt: now } },
  )
  summary.skipped += past.modifiedCount ?? 0

  // 3. Claim and deliver rows inside the 30-day window.
  const dueCandidates = (await collection
    .find({
      state: 'pending',
      renewalDate: { $gte: today, $lte: windowEnd },
    })
    .sort({ renewalDate: 1, _id: 1 })
    .limit(limit * 4)
    .toArray()) as WithId<ReminderDoc>[]
  if (dueCandidates.length === 0) return summary

  const contacts = await loadUserContacts(dueCandidates.map((reminder) => reminder.userId))
  let processed = 0

  for (const candidate of dueCandidates) {
    if (processed >= limit) break
    const claimed = await collection.findOneAndUpdate(
      { _id: candidate._id, state: 'pending' },
      {
        $set: {
          state: 'sending',
          claimedAt: now,
          lastAttemptAt: now,
          updatedAt: now,
        },
        $inc: { attempts: 1 },
      },
      { returnDocument: 'after' },
    )
    if (!claimed) continue
    processed += 1
    summary.reminders += 1

    const contact = contacts.get(claimed.userId)
    if (!contact) {
      await markState(db, [claimed._id], {
        state:
          claimed.attempts >= INSURANCE_REMINDER_MAX_ATTEMPTS ? 'failed' : 'pending',
        claimedAt: null,
        updatedAt: now,
      })
      summary.failed += 1
      continue
    }

    const prefix = contact.locale === 'en' ? '/en' : ''
    const content = buildInsuranceReminderEmail({
      locale: contact.locale,
      label: claimed.label,
      provider: claimed.provider,
      policyType: claimed.policyType,
      renewalDate: claimed.renewalDate,
      link: `${origin}${prefix}/profile#profile-finances`,
    })

    let sendSucceeded = false
    try {
      await sendMail(
        {
          to: contact.email,
          subject: content.subject,
          html: content.html,
          text: content.text,
          idempotencyKey: insuranceReminderIdempotencyKey(
            claimed.userId,
            claimed.entryId,
            claimed.renewalDate,
          ),
        },
        options.transport,
      )
      sendSucceeded = true
    } catch {
      sendSucceeded = false
    }

    if (sendSucceeded) {
      summary.sent += 1
      try {
        await markState(db, [claimed._id], {
          state: 'sent',
          claimedAt: null,
          sentAt: now,
          updatedAt: now,
        })
      } catch (error) {
        console.error(
          `[insurance-reminders] mark sent failed: ${error instanceof Error ? error.name : 'unknown error'}`,
        )
      }
    } else {
      summary.failed += 1
      try {
        await markState(db, [claimed._id], {
          state:
            claimed.attempts >= INSURANCE_REMINDER_MAX_ATTEMPTS ? 'failed' : 'pending',
          claimedAt: null,
          updatedAt: now,
        })
      } catch (error) {
        console.error(
          `[insurance-reminders] mark failed failed: ${error instanceof Error ? error.name : 'unknown error'}`,
        )
      }
    }
  }

  return summary
}
