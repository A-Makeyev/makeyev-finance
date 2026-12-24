import type { AverageRateBucketId } from '@/lib/averageRates'
import type {
  RateSubscriptionFrequency,
  RateSubscriptionLocale,
  RateWatchSource,
} from '@/lib/rateSubscriptions'

/** Client shapes for Step 41 opt-in email alerts. */

export interface RateSubscription {
  id: string
  source: RateWatchSource
  bucket: AverageRateBucketId | null
  watchKey: string
  thresholdPp: number | null
  frequency: RateSubscriptionFrequency
  locale: RateSubscriptionLocale
  status: 'active' | 'unsubscribed'
  consentAt: string
  unsubscribedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface AlertPreferences {
  offerExpiryEmails: boolean
  updatedAt: string
}

export interface RateSubscriptionPayload {
  source: RateWatchSource
  bucket: AverageRateBucketId | null
  thresholdPp: number | null
  frequency: RateSubscriptionFrequency
  locale: RateSubscriptionLocale
  consent: boolean
}
