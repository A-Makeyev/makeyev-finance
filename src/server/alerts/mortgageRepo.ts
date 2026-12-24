import { randomUUID } from 'node:crypto'
import type { WithId } from 'mongodb'
import { isMortgageResetPast } from '@/lib/mortgageReminders'
import { parseDateOnly } from '@/lib/rateValidity'
import { getDb } from '../auth/mongo'
import { turnOffMortgageResetReminder } from '../profile/repo'
import {
  MORTGAGE_RESET_REMINDERS_COLLECTION,
  type MortgageResetReminderRecord,
} from './schema'

/**
 * Mongo access for personal mortgage reset reminders (Step 41).
 *
 * A reminder row exists only while the owner has `resetReminder` enabled on a
 * mortgage entry with a valid reset date. It is derived from the user's saved
 * profile, keyed by `userId` and entry id, and keeps only the label, date,
 * locale, token and delivery state - never balances, rates or payments.
 * Re-saving the same future date keeps the delivery state; changing the date
 * re-arms it; a past date cancels it; opting out removes it.
 */

let indexesEnsured: Promise<void> | null = null

export function ensureMortgageReminderIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        await db
          .collection<MortgageResetReminderRecord>(
            MORTGAGE_RESET_REMINDERS_COLLECTION,
          )
          .createIndexes([
            { key: { id: 1 }, unique: true },
            { key: { userId: 1, entryId: 1 }, unique: true },
            { key: { unsubscribeToken: 1 }, unique: true },
            { key: { state: 1, resetDate: 1 } },
          ])
      })
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 11000
  )
}

export interface MortgageReminderSyncEntry {
  id: string
  label: string
  resetDate: string | null
  resetReminder: boolean
}

export async function syncMortgageResetReminders(
  userId: string,
  mortgages: readonly MortgageReminderSyncEntry[],
  nowMs: number = Date.now(),
): Promise<void> {
  if (!userId) return
  await ensureMortgageReminderIndexes()
  const db = await getDb()
  const collection = db.collection<MortgageResetReminderRecord>(
    MORTGAGE_RESET_REMINDERS_COLLECTION,
  )

  const desired = new Map<string, { resetDate: string; label: string }>()
  for (const mortgage of mortgages) {
    if (!mortgage.resetReminder) continue
    if (!mortgage.resetDate || parseDateOnly(mortgage.resetDate) === null) continue
    desired.set(mortgage.id, { resetDate: mortgage.resetDate, label: mortgage.label })
  }

  const existing = await collection.find({ userId }).toArray()
  const now = new Date(nowMs)

  for (const row of existing) {
    const next = desired.get(row.entryId)
    if (!next) {
      await collection.deleteOne({ _id: row._id })
      continue
    }
    if (row.resetDate !== next.resetDate) {
      await collection.updateOne(
        { _id: row._id },
        {
          $set: {
            resetDate: next.resetDate,
            label: next.label,
            state: isMortgageResetPast(next.resetDate, nowMs) ? 'cancelled' : 'pending',
            attempts: 0,
            claimedAt: null,
            sentAt: null,
            lastAttemptAt: null,
            updatedAt: now,
          },
        },
      )
    } else if (row.label !== next.label) {
      await collection.updateOne(
        { _id: row._id },
        { $set: { label: next.label, updatedAt: now } },
      )
    }
    // An explicit fresh save with the same future reset date after a
    // cancelled row (for example a click on the unsubscribe link) is a new
    // consent and re-arms the reminder. A past date stays cancelled.
    if (
      row.resetDate === next.resetDate &&
      row.state === 'cancelled' &&
      !isMortgageResetPast(next.resetDate, nowMs)
    ) {
      await collection.updateOne(
        { _id: row._id },
        {
          $set: {
            label: next.label,
            state: 'pending',
            attempts: 0,
            claimedAt: null,
            sentAt: null,
            lastAttemptAt: null,
            updatedAt: now,
          },
        },
      )
    }
    desired.delete(row.entryId)
  }

  for (const [entryId, next] of desired) {
    try {
      await collection.updateOne(
        { userId, entryId },
        {
          $setOnInsert: {
            id: randomUUID(),
            userId,
            entryId,
            resetDate: next.resetDate,
            label: next.label,
            locale: 'he',
            unsubscribeToken: randomUUID(),
            state: isMortgageResetPast(next.resetDate, nowMs) ? 'cancelled' : 'pending',
            attempts: 0,
            claimedAt: null,
            sentAt: null,
            lastAttemptAt: null,
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true },
      )
    } catch (error) {
      if (!isDuplicateKey(error)) throw error
    }
  }
}

export async function clearMortgageResetReminders(userId: string): Promise<number> {
  if (!userId) return 0
  await ensureMortgageReminderIndexes()
  const db = await getDb()
  const result = await db
    .collection<MortgageResetReminderRecord>(MORTGAGE_RESET_REMINDERS_COLLECTION)
    .deleteMany({ userId })
  return result.deletedCount ?? 0
}

export async function getMortgageResetReminder(
  userId: string,
  entryId: string,
): Promise<WithId<MortgageResetReminderRecord> | null> {
  await ensureMortgageReminderIndexes()
  const db = await getDb()
  return db
    .collection<MortgageResetReminderRecord>(MORTGAGE_RESET_REMINDERS_COLLECTION)
    .findOne({ userId, entryId })
}

export interface MortgageUnsubscribeResult {
  locale: 'he' | 'en'
  changed: boolean
  id: string
}

/**
 * One-click token unsubscribe: cancels the reminder row and flips the saved
 * profile entry's flag off so the UI reflects the withdrawal. Invalid tokens
 * return null. Re-clicking a valid used token reports changed: false.
 */
export async function unsubscribeMortgageResetReminderByToken(
  token: string,
  nowMs: number = Date.now(),
): Promise<MortgageUnsubscribeResult | null> {
  if (typeof token !== 'string' || token.length === 0) return null
  await ensureMortgageReminderIndexes()
  const db = await getDb()
  const collection = db.collection<MortgageResetReminderRecord>(
    MORTGAGE_RESET_REMINDERS_COLLECTION,
  )
  const existing = await collection.findOne({ unsubscribeToken: token })
  if (!existing) return null
  const changed = existing.state !== 'cancelled'
  if (changed) {
    await collection.updateOne(
      { _id: existing._id, state: existing.state },
      {
        $set: {
          state: 'cancelled',
          claimedAt: null,
          updatedAt: new Date(nowMs),
        },
      },
    )
  }
  try {
    await turnOffMortgageResetReminder(existing.userId, existing.entryId, nowMs)
  } catch (error) {
    console.error(
      `[mortgage-reminders] clear profile flag failed: ${error instanceof Error ? error.name : 'unknown error'}`,
    )
  }
  return { locale: existing.locale, changed, id: existing.id }
}
