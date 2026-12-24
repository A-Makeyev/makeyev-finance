import { parseDateOnly } from '@/lib/rateValidity'

/**
 * Pure date and state rules for personal mortgage reset reminders (Step 41).
 *
 * A mortgage record opts in explicitly and stores a known reset date. The
 * reminder is due when that date falls within the next 30 calendar days
 * (inclusive) and has not passed. Dates are date-only strings compared in UTC,
 * so a time-zone change cannot move the reminder day. One row per user and
 * mortgage entry; re-saving the same reset date keeps its delivery state,
 * changing the date re-arms it, and opting out removes it.
 */

export const MORTGAGE_REMINDER_WINDOW_DAYS = 30
export const MORTGAGE_REMINDER_CLAIM_TTL_MS = 15 * 60 * 1000
export const MORTGAGE_REMINDER_MAX_ATTEMPTS = 3

export const MORTGAGE_REMINDER_STATES = [
  'pending',
  'sending',
  'sent',
  'failed',
  'cancelled',
] as const
export type MortgageReminderState = (typeof MORTGAGE_REMINDER_STATES)[number]

const MS_PER_DAY = 86_400_000

/** UTC calendar date of an instant, as YYYY-MM-DD. */
export function mortgageReminderDateOnly(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10)
}

export function addDaysToMortgageDate(date: string, days: number): string | null {
  const ms = parseDateOnly(date)
  if (ms === null) return null
  return new Date(ms + days * MS_PER_DAY).toISOString().slice(0, 10)
}

/** True when a reset date should be reminded at `nowMs`. */
export function isMortgageResetDue(resetDate: string, nowMs: number): boolean {
  if (parseDateOnly(resetDate) === null) return false
  const today = mortgageReminderDateOnly(nowMs)
  if (resetDate < today) return false
  const windowEnd = addDaysToMortgageDate(today, MORTGAGE_REMINDER_WINDOW_DAYS)
  return windowEnd !== null && resetDate <= windowEnd
}

/** True when a reset date has already passed and should be cancelled. */
export function isMortgageResetPast(resetDate: string, nowMs: number): boolean {
  if (parseDateOnly(resetDate) === null) return false
  return resetDate < mortgageReminderDateOnly(nowMs)
}

export function mortgageReminderIdempotencyKey(
  userId: string,
  entryId: string,
  resetDate: string,
): string {
  return `mortgage-reset:${userId}:${entryId}:${resetDate}`
}
