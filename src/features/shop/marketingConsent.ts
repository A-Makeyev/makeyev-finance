/**
 * Shared rules for shop marketing consent.
 *
 * Marketing consent is its own collection and its own purpose. It is never
 * mixed with price and stock alerts, orders, saved mixes or CRM data. Every
 * stored status that is missing or unknown reads as `withdrawn`, so a corrupt
 * row can never be mailed.
 */

export type MarketingConsentStatus = 'pending' | 'active' | 'withdrawn'

export const MARKETING_STATUS_VALUES: readonly MarketingConsentStatus[] = [
  'pending',
  'active',
  'withdrawn',
] as const

/** The consent text version the address agreed to. */
export const MARKETING_POLICY_VERSION = 'shop-marketing-v1'

/** The confirmation link expires after seven days. */
export const MARKETING_CONFIRM_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000

/** Opt-in requests are budgeted per IP and per normalised address. */
export const MARKETING_IP_RATE_LIMIT = { windowSeconds: 3600, max: 5 } as const

export const MARKETING_EMAIL_RATE_LIMIT = { windowSeconds: 3600, max: 3 } as const

/** A missing or unknown stored status fails closed as withdrawn. */
export function readMarketingConsentStatus(value: unknown): MarketingConsentStatus {
  return value === 'pending' || value === 'active' || value === 'withdrawn'
    ? value
    : 'withdrawn'
}

/** Only an active row may receive a marketing email. */
export function isMarketingMailable(value: unknown): boolean {
  return value === 'active'
}

/**
 * Prefixes an admin subject with the advertisement label that section 30A of
 * the Communications Law requires, unless the admin already wrote it there.
 */
export function marketingSubject(subject: string, advertisementLabel: string): string {
  const clean = subject.trim()
  const label = advertisementLabel.trim()
  if (label.length === 0) return clean
  if (clean.toLocaleLowerCase().startsWith(label.toLocaleLowerCase())) return clean
  return `${label}: ${clean}`
}
