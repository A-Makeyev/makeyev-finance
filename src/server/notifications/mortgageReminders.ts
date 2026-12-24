import { ObjectId, type Db, type Filter } from 'mongodb'
import { siteOrigin } from '@/config/siteUrl'
import {
  addDaysToMortgageDate,
  MORTGAGE_REMINDER_CLAIM_TTL_MS,
  MORTGAGE_REMINDER_MAX_ATTEMPTS,
  MORTGAGE_REMINDER_WINDOW_DAYS,
  mortgageReminderDateOnly,
  mortgageReminderIdempotencyKey,
} from '@/lib/mortgageReminders'
import { getDb } from '../auth/mongo'
import { canSendMail } from '../mail/config'
import { sendMail, type MailTransport } from '../mail/client'
import { isEmailLike } from '../mail/contact'
import { buildMortgageResetEmail } from '../mail/mortgageResetEmail'
import {
  ensureMortgageReminderIndexes,
} from '../alerts/mortgageRepo'
import {
  MORTGAGE_RESET_REMINDERS_COLLECTION,
  type MortgageResetReminderRecord,
} from '../alerts/schema'

/**
 * Personal mortgage reset reminder sweep (Step 41).
 *
 * Mirrors the insurance/task reminder sweeps: due rows are claimed atomically
 * (pending -> sending), abandoned claims older than 15 minutes are recovered,
 * failures return to pending until three attempts have been used, and past
 * reset dates are cancelled instead of mailed late. The email contains only
 * the entry label, entered reset date and links; balances, rates and payments
 * never enter the message. The claim sets the account's email locale so the
 * one-click unsubscribe redirect can answer in the same language.
 */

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

export interface MortgageRemindersNotifyOptions {
  transport?: MailTransport
  now?: number
  /** Test override; defaults to the configured public origin. */
  origin?: string
  /** Upper bound on delivered reminder messages per sweep. */
  limit?: number
}

export interface MortgageRemindersNotifySummary {
  reminders: number
  sent: number
  failed: number
  skipped: number
}

async function markState(
  db: Db,
  ids: ObjectId[],
  patch: Partial<
    Pick<MortgageResetReminderRecord, 'state' | 'claimedAt' | 'sentAt' | 'lastAttemptAt'>
  > & { updatedAt?: Date },
): Promise<void> {
  if (ids.length === 0) return
  await db
    .collection<MortgageResetReminderRecord>(MORTGAGE_RESET_REMINDERS_COLLECTION)
    .updateMany({ _id: { $in: ids } }, { $set: patch })
}

export async function notifyMortgageResetReminders(
  options: MortgageRemindersNotifyOptions = {},
): Promise<MortgageRemindersNotifySummary> {
  const summary: MortgageRemindersNotifySummary = {
    reminders: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
  }
  if (!canSendMail()) return summary

  await ensureMortgageReminderIndexes()
  const nowMs = options.now ?? Date.now()
  const now = new Date(nowMs)
  const origin = (options.origin ?? siteOrigin()).replace(/\/+$/, '')
  const limit = Math.max(1, options.limit ?? 50)
  const today = mortgageReminderDateOnly(nowMs)
  const windowEnd = addDaysToMortgageDate(today, MORTGAGE_REMINDER_WINDOW_DAYS)
  if (!windowEnd) return summary
  const db = await getDb()
  const collection = db.collection<MortgageResetReminderRecord>(
    MORTGAGE_RESET_REMINDERS_COLLECTION,
  )

  // 1. Recover abandoned claims: retry below the cap, fail at the cap.
  const staleClaims = await collection
    .find({
      state: 'sending',
      claimedAt: { $lt: new Date(nowMs - MORTGAGE_REMINDER_CLAIM_TTL_MS) },
    })
    .limit(500)
    .toArray()
  const exhausted: ObjectId[] = []
  const recoverable: ObjectId[] = []
  for (const reminder of staleClaims) {
    if (reminder.attempts >= MORTGAGE_REMINDER_MAX_ATTEMPTS) exhausted.push(reminder._id)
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

  // 2. Cancel pending reminders whose reset date already passed.
  const past = await collection.updateMany(
    { state: 'pending', resetDate: { $lt: today } },
    { $set: { state: 'cancelled', claimedAt: null, updatedAt: now } },
  )
  summary.skipped += past.modifiedCount ?? 0

  // 3. Claim and deliver rows inside the 30-day window.
  const dueCandidates = await collection
    .find({
      state: 'pending',
      resetDate: { $gte: today, $lte: windowEnd },
    })
    .sort({ resetDate: 1, _id: 1 })
    .limit(limit * 4)
    .toArray()
  if (dueCandidates.length === 0) return summary

  const contacts = await loadUserContacts(dueCandidates.map((reminder) => reminder.userId))
  let processed = 0

  for (const candidate of dueCandidates) {
    if (processed >= limit) break
    const contact = contacts.get(candidate.userId)
    const claimed = await collection.findOneAndUpdate(
      { _id: candidate._id, state: 'pending', resetDate: candidate.resetDate },
      {
        $set: {
          state: 'sending',
          claimedAt: now,
          lastAttemptAt: now,
          locale: contact?.locale ?? candidate.locale,
          updatedAt: now,
        },
        $inc: { attempts: 1 },
      },
      { returnDocument: 'after' },
    )
    if (!claimed) continue
    processed += 1
    summary.reminders += 1

    if (!contact) {
      await markState(db, [claimed._id], {
        state:
          claimed.attempts >= MORTGAGE_REMINDER_MAX_ATTEMPTS ? 'failed' : 'pending',
        claimedAt: null,
        updatedAt: now,
      })
      summary.failed += 1
      continue
    }

    const prefix = contact.locale === 'en' ? '/en' : ''
    const content = buildMortgageResetEmail({
      locale: contact.locale,
      label: claimed.label,
      resetDate: claimed.resetDate,
      link: `${origin}${prefix}/profile#profile-finances`,
      preferencesUrl: `${origin}${prefix}/profile#profile-alerts`,
      unsubscribeUrl: `${origin}/api/mortgage-reminders/unsubscribe?token=${encodeURIComponent(claimed.unsubscribeToken)}`,
    })

    let sendSucceeded = false
    try {
      await sendMail(
        {
          to: contact.email,
          subject: content.subject,
          html: content.html,
          text: content.text,
          idempotencyKey: mortgageReminderIdempotencyKey(
            claimed.userId,
            claimed.entryId,
            claimed.resetDate,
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
          `[mortgage-reminders] mark sent failed: ${error instanceof Error ? error.name : 'unknown error'}`,
        )
      }
    } else {
      summary.failed += 1
      try {
        await markState(db, [claimed._id], {
          state:
            claimed.attempts >= MORTGAGE_REMINDER_MAX_ATTEMPTS ? 'failed' : 'pending',
          claimedAt: null,
          updatedAt: now,
        })
      } catch (error) {
        console.error(
          `[mortgage-reminders] mark failed failed: ${error instanceof Error ? error.name : 'unknown error'}`,
        )
      }
    }
  }

  return summary
}
