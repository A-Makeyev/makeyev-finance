/**
 * Allowlisted provider categories and referral statuses shared by the server
 * schemas and the client UI (Step 40).
 */
export const PARTNER_CATEGORIES = [
  'real_estate_lawyer',
  'mortgage_lawyer',
  'realtor',
  'insurance_agent',
  'appraiser',
  'accountant',
  'pension_advisor',
  'other',
] as const
export type PartnerCategory = (typeof PARTNER_CATEGORIES)[number]

export const PARTNER_REFERRAL_STATUSES = ['requested', 'contacted', 'closed', 'withdrawn'] as const
export type PartnerReferralStatus = (typeof PARTNER_REFERRAL_STATUSES)[number]
