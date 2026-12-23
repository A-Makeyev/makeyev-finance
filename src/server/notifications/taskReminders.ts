import { ObjectId, type Db, type Filter, type WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { siteOrigin } from '@/config/siteUrl'
import { canSendMail } from '../mail/config'
import { isEmailLike } from '../mail/contact'
import { sendMail, type MailTransport } from '../mail/client'
import { buildTaskReminderEmail } from '../mail/taskReminder'
import {
  ADVISOR_TASKS_COLLECTION,
  REMINDER_CATCH_UP_MS,
  REMINDER_CLAIM_TTL_MS,
  REMINDER_MAX_ATTEMPTS,
  reminderIdempotencyKey,
  type ReminderState,
  type TaskLocale,
  type TaskPriority,
  type TaskStatus,
} from '../crm/tasks'

/**
 * Task reminder delivery sweep.
 *
 * Each due task is claimed atomically (pending -> sending) before the mail is
 * sent. A claim older than 15 minutes is recovered as stale; attempts cap at
 * three. A reminder more than 24 hours overdue is cancelled instead of mailed.
 * The provider receives a stable idempotency key built from the task id and
 * the reminder instant, so a retry or two overlapping runs cannot deliver the
 * same reminder twice, even after a crash between provider acceptance and the
 * sent write. The mail goes only to the task owner's account address.
 */

interface ReminderTaskDoc {
  _id: ObjectId
  caseId: string
  ownerId: string | null
  title: string
  dueAt: Date | null
  remindAt: Date | null
  timeZone: string
  locale: TaskLocale
  priority: TaskPriority
  status: TaskStatus
  reminderState: ReminderState
  reminderAttempts: number
  reminderClaimedAt: Date | null
  reminderSentAt: Date | null
  reminderLastAttemptAt: Date | null
}

interface CaseStatusDoc {
  _id: ObjectId
  status?: unknown
}

interface UserContactDoc {
  _id: string | ObjectId
  email?: unknown
  locale?: unknown
  language?: unknown
}

function contactLocale(doc: UserContactDoc): TaskLocale {
  const raw = typeof doc.locale === 'string' ? doc.locale : doc.language
  return typeof raw === 'string' && raw.toLowerCase().startsWith('en') ? 'en' : 'he'
}

async function loadUserContacts(userIds: string[]): Promise<Map<string, { email: string; locale: TaskLocale }>> {
  const contacts = new Map<string, { email: string; locale: TaskLocale }>()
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

export interface TaskRemindersNotifyOptions {
  transport?: MailTransport
  now?: number
  /** Test override; defaults to the configured public origin. */
  origin?: string
  /** Upper bound on delivered reminder messages per sweep. */
  limit?: number
}

export interface TaskRemindersNotifySummary {
  reminders: number
  sent: number
  failed: number
  skipped: number
}

async function markState(
  db: Db,
  ids: ObjectId[],
  patch: Partial<
    Pick<
      ReminderTaskDoc,
      'reminderState' | 'reminderClaimedAt' | 'reminderSentAt' | 'reminderLastAttemptAt'
    >
  >,
): Promise<void> {
  if (ids.length === 0) return
  await db
    .collection<ReminderTaskDoc>(ADVISOR_TASKS_COLLECTION)
    .updateMany({ _id: { $in: ids } }, { $set: patch })
}

export async function notifyTaskReminders(
  options: TaskRemindersNotifyOptions = {},
): Promise<TaskRemindersNotifySummary> {
  const summary: TaskRemindersNotifySummary = { reminders: 0, sent: 0, failed: 0, skipped: 0 }
  if (!canSendMail()) return summary

  const nowMs = options.now ?? Date.now()
  const now = new Date(nowMs)
  const origin = (options.origin ?? siteOrigin()).replace(/\/+$/, '')
  const limit = Math.max(1, options.limit ?? 50)
  const db = await getDb()
  const collection = db.collection<ReminderTaskDoc>(ADVISOR_TASKS_COLLECTION)

  // 1. Recover abandoned claims: retry below the cap, fail at the cap.
  const staleClaims = (await collection
    .find({
      reminderState: 'sending',
      reminderClaimedAt: { $lt: new Date(nowMs - REMINDER_CLAIM_TTL_MS) },
    })
    .limit(500)
    .toArray()) as WithId<ReminderTaskDoc>[]
  const exhausted: ObjectId[] = []
  const recoverable: ObjectId[] = []
  for (const task of staleClaims) {
    if (task.reminderAttempts >= REMINDER_MAX_ATTEMPTS) exhausted.push(task._id)
    else recoverable.push(task._id)
  }
  await markState(db, exhausted, { reminderState: 'failed', reminderLastAttemptAt: now })
  summary.failed += exhausted.length
  await markState(db, recoverable, {
    reminderState: 'pending',
    reminderClaimedAt: null,
    reminderLastAttemptAt: now,
  })

  // 2. Cancel reminders whose task is no longer open.
  const nonOpen = await collection.updateMany(
    { reminderState: 'pending', status: { $ne: 'open' } },
    { $set: { reminderState: 'cancelled', reminderClaimedAt: null } },
  )
  summary.skipped += nonOpen.modifiedCount ?? 0

  // 3. Cancel reminders older than the catch-up window instead of sending late mail.
  const expired = await collection.updateMany(
    {
      reminderState: 'pending',
      remindAt: { $lt: new Date(nowMs - REMINDER_CATCH_UP_MS) },
    },
    { $set: { reminderState: 'cancelled', reminderClaimedAt: null } },
  )
  summary.skipped += expired.modifiedCount ?? 0

  // 4. Cancel reminders whose case was revoked or deleted.
  const dueCandidates = (await collection
    .find({
      reminderState: 'pending',
      status: 'open',
      remindAt: { $gte: new Date(nowMs - REMINDER_CATCH_UP_MS), $lte: now },
    })
    .sort({ remindAt: 1, _id: 1 })
    .limit(limit * 4)
    .toArray()) as WithId<ReminderTaskDoc>[]
  if (dueCandidates.length === 0) return summary
  const caseIds = [...new Set(dueCandidates.map((task) => task.caseId))]
  const caseForms: unknown[] = caseIds.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id))
  const caseDocs = (await db
    .collection<CaseStatusDoc>('advisor_cases')
    .find({ _id: { $in: caseForms } } as unknown as Filter<CaseStatusDoc>)
    .toArray()) as WithId<CaseStatusDoc>[]
  const caseMap = new Map(caseDocs.map((doc) => [doc._id.toHexString(), doc.status]))
  const deadCaseIds: ObjectId[] = []
  const live: WithId<ReminderTaskDoc>[] = []
  for (const task of dueCandidates) {
    const status = caseMap.get(task.caseId)
    if (status === 'revoked' || status === undefined) deadCaseIds.push(task._id)
    else live.push(task)
  }
  await markState(db, deadCaseIds, { reminderState: 'cancelled', reminderClaimedAt: null })
  summary.skipped += deadCaseIds.length

  const contacts = await loadUserContacts(
    live.flatMap((task) => (task.ownerId ? [task.ownerId] : [])),
  )
  let processed = 0

  for (const candidate of live) {
    if (processed >= limit) break
    const claimed = await collection.findOneAndUpdate(
      { _id: candidate._id, reminderState: 'pending' },
      {
        $set: {
          reminderState: 'sending',
          reminderClaimedAt: now,
          reminderLastAttemptAt: now,
        },
        $inc: { reminderAttempts: 1 },
      },
      { returnDocument: 'after' },
    )
    if (!claimed) continue
    processed += 1
    summary.reminders += 1

    if (!claimed.ownerId || !claimed.remindAt || !claimed.dueAt) {
      await markState(db, [claimed._id], { reminderState: 'cancelled', reminderClaimedAt: null })
      summary.skipped += 1
      continue
    }
    const contact = contacts.get(claimed.ownerId)
    if (!contact) {
      await markState(db, [claimed._id], {
        reminderState:
          claimed.reminderAttempts >= REMINDER_MAX_ATTEMPTS ? 'failed' : 'pending',
        reminderClaimedAt: null,
      })
      summary.failed += 1
      continue
    }

    const prefix = contact.locale === 'en' ? '/en' : ''
    const content = buildTaskReminderEmail({
      locale: contact.locale,
      priority: claimed.priority,
      title: claimed.title,
      dueAt: claimed.dueAt,
      timeZone: claimed.timeZone,
      link: `${origin}${prefix}/advisor`,
    })

    let sendSucceeded = false
    try {
      await sendMail(
        {
          to: contact.email,
          subject: content.subject,
          html: content.html,
          text: content.text,
          idempotencyKey: reminderIdempotencyKey(claimed._id.toHexString(), claimed.remindAt),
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
          reminderState: 'sent',
          reminderClaimedAt: null,
          reminderSentAt: now,
        })
      } catch (error) {
        console.error(
          `[task-reminders] mark sent failed: ${error instanceof Error ? error.name : 'unknown error'}`,
        )
      }
    } else {
      summary.failed += 1
      try {
        await markState(db, [claimed._id], {
          reminderState:
            claimed.reminderAttempts >= REMINDER_MAX_ATTEMPTS ? 'failed' : 'pending',
          reminderClaimedAt: null,
        })
      } catch (error) {
        console.error(
          `[task-reminders] mark failed failed: ${error instanceof Error ? error.name : 'unknown error'}`,
        )
      }
    }
  }

  return summary
}
