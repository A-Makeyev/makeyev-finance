import { PRIME_MARGIN } from './amortization'

/**
 * Verified prime-rate anchor data.
 *
 * Prime is the Bank of Israel policy rate plus the banking-system spread of
 * 1.5 percentage points. The app fetches the policy rate from the official
 * Bank of Israel API on the server and keeps the publication date and the
 * next decision date, so the calculator can show what the number is based on.
 *
 * Source: https://www.boi.org.il/PublicApi/GetInterest
 * Definition: https://www.boi.org.il/en/economic-roles/monetary-policy/interest-rate-announcement-dates/
 */

export const PRIME_RATE_SOURCE_PAGE =
  'https://www.boi.org.il/en/economic-roles/monetary-policy/interest-rate-announcement-dates/'

export type PrimeRateStatus = 'ok' | 'stale' | 'unavailable'

export interface PrimeRateSnapshot {
  status: PrimeRateStatus
  /** Bank of Israel policy rate in percent, or null when unavailable. */
  keyRate: number | null
  /** Policy rate plus 1.5 percentage points, or null when unavailable. */
  primeRate: number | null
  /** Publication date of the policy rate, date-only 'YYYY-MM-DD'. */
  asOf: string | null
  /** Next scheduled policy decision, date-only 'YYYY-MM-DD'. */
  nextDecisionDate: string | null
  /** When the server last fetched a valid response, ISO 8601 or null. */
  fetchedAt: string | null
}

/** Prime from a verified policy rate, rounded to two decimals. */
export function primeRateFromKeyRate(keyRate: number): number | null {
  if (!Number.isFinite(keyRate) || keyRate <= 0) return null
  return Math.round((keyRate + PRIME_MARGIN) * 100) / 100
}
