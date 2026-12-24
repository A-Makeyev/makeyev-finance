import { parseDateOnly } from '@/lib/rateValidity'

/**
 * Pure date and state rules for insurance renewal reminders (Step 40).
 *
 * A reminder is due when the renewal date falls within the next 30 calendar
 * days (inclusive) and has not passed. Dates are date-only strings, compared
 * lexicographically as real ISO dates, so no time-zone conversion can shift
 * the renewal day. One row per user and policy entry; re-saving the same
 * renewal date keeps its delivery state, while changing the renewal date
 * re-arms it.
 */

export const INSURANCE_REMINDER_WINDOW_DAYS = 30
export const INSURANCE_REMINDER_CLAIM_TTL_MS = 15 * 60 * 1000
export const INSURANCE_REMINDER_MAX_ATTEMPTS = 3

export const INSURANCE_REMINDER_STATES = [
  'pending',
  'sending',
  'sent',
  'failed',
  'cancelled',
] as const
export type InsuranceReminderState = (typeof INSURANCE_REMINDER_STATES)[number]

const MS_PER_DAY = 86_400_000

/** UTC calendar date of an instant, as YYYY-MM-DD. */
export function reminderDateOnly(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10)
}

export function addDaysToDateOnly(date: string, days: number): string | null {
  const ms = parseDateOnly(date)
  if (ms === null) return null
  return new Date(ms + days * MS_PER_DAY).toISOString().slice(0, 10)
}

/** True when a renewal date should be reminded at `nowMs`. */
export function isRenewalReminderDue(renewalDate: string, nowMs: number): boolean {
  if (parseDateOnly(renewalDate) === null) return false
  const today = reminderDateOnly(nowMs)
  if (renewalDate < today) return false
  const windowEnd = addDaysToDateOnly(today, INSURANCE_REMINDER_WINDOW_DAYS)
  return windowEnd !== null && renewalDate <= windowEnd
}

/** True when a reminder date has already passed and should be cancelled. */
export function isRenewalReminderPast(renewalDate: string, nowMs: number): boolean {
  if (parseDateOnly(renewalDate) === null) return false
  return renewalDate < reminderDateOnly(nowMs)
}

export function insuranceReminderIdempotencyKey(
  userId: string,
  entryId: string,
  renewalDate: string,
): string {
  return `insurance-reminder:${userId}:${entryId}:${renewalDate}`
}
