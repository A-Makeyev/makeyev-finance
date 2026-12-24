import { z } from 'zod'
import type { AverageRateBucketId } from '@/lib/averageRates'
import {
  ALL_AVERAGE_RATE_BUCKET_IDS,
  MAX_RATE_THRESHOLD_PP,
  RATE_CHANGE_CLASSIFICATION,
  RATE_SUBSCRIPTION_FREQUENCIES,
  RATE_SUBSCRIPTION_LOCALES,
  RATE_WATCH_SOURCES,
  isValidWatchBucket,
  rateWatchKey,
  type RateChangeClassification,
  type RateSubscriptionFrequency,
  type RateSubscriptionLocale,
  type RateWatchSource,
} from '@/lib/rateSubscriptions'
import {
  MORTGAGE_REMINDER_STATES,
  type MortgageReminderState,
} from '@/lib/mortgageReminders'

/**
 * Server schemas and collection names for Step 41 opt-in alerts.
 *
 * Public rate-change subscriptions and personal alert preferences are account
 * rows keyed by the session user id. The official publication snapshots and
 * detected change events are global records derived only from verified Bank
 * of Israel data; they carry no user information. Mortgage reset reminders
 * are derived from the user's own profile and carry only the fields the
 * reminder needs to render (never balances, rates or payments).
 */

export const RATE_SUBSCRIPTIONS_COLLECTION = 'rate_subscriptions'
export const RATE_PUBLICATIONS_COLLECTION = 'rate_change_publications'
export const RATE_CHANGE_EVENTS_COLLECTION = 'rate_change_events'
export const RATE_CHANGE_DELIVERIES_COLLECTION = 'rate_change_deliveries'
export const ALERT_PREFERENCES_COLLECTION = 'alert_preferences'
export const MORTGAGE_RESET_REMINDERS_COLLECTION = 'mortgage_reset_reminders'

export const RATE_SUBSCRIPTION_WRITE_RATE_LIMIT = { windowSeconds: 60, max: 20 } as const
export const ALERT_PREFERENCE_RATE_LIMIT = { windowSeconds: 60, max: 30 } as const
export const MAX_RATE_SUBSCRIPTIONS = 50
export const MAX_RATE_EVENTS_PER_WATCH = 20
export const RATE_CHANGE_CLAIM_TTL_MS = 15 * 60 * 1000
export const RATE_CHANGE_MAX_ATTEMPTS = 3

const bucketSchema = z.enum(ALL_AVERAGE_RATE_BUCKET_IDS as [AverageRateBucketId, ...AverageRateBucketId[]])

const thresholdSchema = z
  .number()
  .finite()
  .min(0)
  .max(MAX_RATE_THRESHOLD_PP)
  .superRefine((value, ctx) => {
    // Check the raw value before rounding: a tiny positive threshold must be
    // rejected, not silently rounded down to 0 (which means "any change").
    if (value > 0 && value < 0.01) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'threshold_too_small',
        path: ['thresholdPp'],
      })
    }
  })
  .transform((value) => Math.round(value * 100) / 100)

export const rateSubscriptionInputSchema = z
  .object({
    source: z.enum(RATE_WATCH_SOURCES),
    bucket: bucketSchema.nullish().transform((value) => value ?? null),
    thresholdPp: thresholdSchema.nullish().transform((value) => value ?? null),
    frequency: z.enum(RATE_SUBSCRIPTION_FREQUENCIES),
    locale: z.enum(RATE_SUBSCRIPTION_LOCALES),
    consent: z.boolean(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (!isValidWatchBucket(value.source, value.bucket)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'invalid_bucket',
        path: ['bucket'],
      })
    }
  })

export type RateSubscriptionInput = z.infer<typeof rateSubscriptionInputSchema>

export const alertPreferenceInputSchema = z
  .object({
    offerExpiryEmails: z.boolean(),
  })
  .strict()

export type AlertPreferenceInput = z.infer<typeof alertPreferenceInputSchema>

export type RateSubscriptionStatus = 'active' | 'unsubscribed'

export interface RateSubscriptionRecord {
  id: string
  userId: string
  watchKey: string
  source: RateWatchSource
  bucket: AverageRateBucketId | null
  thresholdPp: number | null
  frequency: RateSubscriptionFrequency
  locale: RateSubscriptionLocale
  status: RateSubscriptionStatus
  consentAt: Date
  unsubscribeToken: string
  unsubscribedAt: Date | null
  lastDigestDate: string | null
  createdAt: Date
  updatedAt: Date
}

export interface RatePublicationRecord {
  watchKey: string
  source: RateWatchSource
  bucket: AverageRateBucketId | null
  value: number
  asOf: string
  classification: RateChangeClassification
  sourceUrl: string
  createdAt: Date
  updatedAt: Date
}

export interface RateChangeEventRecord {
  eventKey: string
  watchKey: string
  source: RateWatchSource
  bucket: AverageRateBucketId | null
  oldValue: number
  newValue: number
  changePp: number
  asOf: string
  classification: RateChangeClassification
  sourceUrl: string
  detectedAt: Date
  createdAt: Date
}

export type RateChangeDeliveryStatus = 'sending' | 'sent' | 'failed' | 'stale'

export interface RateChangeDeliveryRecord {
  userId: string
  subscriptionId: string
  eventKey: string
  status: RateChangeDeliveryStatus
  attempts: number
  claimedAt: Date
  createdAt: Date
  updatedAt: Date
  sentAt: Date | null
  failedAt: Date | null
  staleAt: Date | null
}

export interface AlertPreferenceRecord {
  userId: string
  offerExpiryEmails: boolean
  locale: RateSubscriptionLocale
  unsubscribeToken: string
  unsubscribedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface MortgageResetReminderRecord {
  id: string
  userId: string
  entryId: string
  resetDate: string
  label: string
  locale: RateSubscriptionLocale
  unsubscribeToken: string
  state: MortgageReminderState
  attempts: number
  claimedAt: Date | null
  sentAt: Date | null
  lastAttemptAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export const RATE_CHANGE_EVENT_CLASSIFICATION = RATE_CHANGE_CLASSIFICATION
export { MORTGAGE_REMINDER_STATES }
export type { MortgageReminderState }

export function watchKeyForInput(input: Pick<RateSubscriptionInput, 'source' | 'bucket'>): string {
  return rateWatchKey(input.source, input.bucket)
}
