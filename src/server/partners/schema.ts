import { z } from 'zod'
import {
  PARTNER_CATEGORIES,
  PARTNER_REFERRAL_STATUSES,
  type PartnerCategory,
  type PartnerReferralStatus,
} from '@/lib/partners'

/**
 * Controlled partner/affiliate directory, referrals and insurance reminder
 * records (Step 40).
 *
 * The directory is admin-managed and deliberately has no commission,
 * payment or sponsored-placement field at all, so ordering can never be
 * bought or influenced by payouts. Ordering is alphabetical by partner name
 * with the id as a stable tie-breaker (see `sortPartnersAlphabetically`).
 *
 * Referral consent is explicit and the record keeps only the minimal fields
 * the user entered to share. Withdrawal is terminal and clears those fields;
 * the partner snapshot and consent timestamp remain as the consent trail.
 */

export const PARTNERS_COLLECTION = 'partners'
export const PARTNER_REFERRALS_COLLECTION = 'partner_referrals'
export const INSURANCE_RENEWAL_REMINDERS_COLLECTION = 'insurance_renewal_reminders'

export { PARTNER_CATEGORIES, PARTNER_REFERRAL_STATUSES }
export type { PartnerCategory, PartnerReferralStatus }

export const ADMIN_REFERRAL_STATUSES = ['requested', 'contacted', 'closed'] as const
export type AdminReferralStatus = (typeof ADMIN_REFERRAL_STATUSES)[number]

export const MAX_PARTNER_NAME_LENGTH = 100
export const MAX_PARTNER_REGION_LENGTH = 100
export const MAX_PARTNER_SPECIALTY_LENGTH = 160
export const MAX_PARTNER_PHONE_LENGTH = 40
export const MAX_PARTNER_WEBSITE_LENGTH = 300
export const MAX_PARTNER_TERMS_LENGTH = 600
export const MAX_PARTNER_NOTES_LENGTH = 1000
export const MAX_REFERRAL_NOTE_LENGTH = 500
export const MAX_PARTNER_RECORDS = 500

export const PARTNER_WRITE_RATE_LIMIT = { windowSeconds: 60, max: 30 } as const
export const PARTNER_REFERRAL_RATE_LIMIT = { windowSeconds: 60, max: 20 } as const

function optionalText(max: number) {
  return z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value == null || value === '' ? null : value))
}

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .email()
  .nullish()
  .transform((value) => (value == null || value === '' ? null : value))

export function isHttpsWebsite(value: string): boolean {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }
  return (
    url.protocol === 'https:' &&
    url.hostname.length > 0 &&
    url.username === '' &&
    url.password === ''
  )
}

const optionalWebsite = z
  .string()
  .trim()
  .max(MAX_PARTNER_WEBSITE_LENGTH)
  .refine((value) => value === '' || isHttpsWebsite(value), {
    message: 'website_must_be_https',
  })
  .nullish()
  .transform((value) => (value == null || value === '' ? null : value))

const optionalPhone = z
  .string()
  .trim()
  .max(MAX_PARTNER_PHONE_LENGTH)
  .refine(
    (value) => value === '' || /^\+?[0-9][0-9\s().-]{4,39}$/.test(value),
    { message: 'invalid_phone' },
  )
  .nullish()
  .transform((value) => (value == null || value === '' ? null : value))

const partnerFields = {
  name: z.string().trim().min(1).max(MAX_PARTNER_NAME_LENGTH),
  category: z.enum(PARTNER_CATEGORIES),
  serviceRegion: optionalText(MAX_PARTNER_REGION_LENGTH),
  specialty: optionalText(MAX_PARTNER_SPECIALTY_LENGTH),
  contactEmail: optionalEmail,
  phone: optionalPhone,
  website: optionalWebsite,
  affiliate: z.boolean(),
  affiliateTerms: optionalText(MAX_PARTNER_TERMS_LENGTH),
  internalNotes: optionalText(MAX_PARTNER_NOTES_LENGTH),
  enabled: z.boolean(),
}

function refinePartner(
  value: {
    affiliate: boolean
    affiliateTerms: string | null
  },
  ctx: z.RefinementCtx,
) {
  if (value.affiliate && !value.affiliateTerms) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'affiliate_terms_required',
      path: ['affiliateTerms'],
    })
  }
}

export const partnerInputSchema = z
  .object({
    ...partnerFields,
    affiliate: partnerFields.affiliate.default(false),
    enabled: partnerFields.enabled.default(true),
  })
  .strict()
  .superRefine(refinePartner)
  .transform((value) => ({
    ...value,
    affiliateTerms: value.affiliate ? value.affiliateTerms : null,
  }))

export const partnerUpdateInputSchema = z
  .object({
    name: partnerFields.name.optional(),
    category: partnerFields.category.optional(),
    serviceRegion: optionalText(MAX_PARTNER_REGION_LENGTH).optional(),
    specialty: optionalText(MAX_PARTNER_SPECIALTY_LENGTH).optional(),
    contactEmail: optionalEmail.optional(),
    phone: optionalPhone.optional(),
    website: optionalWebsite.optional(),
    affiliate: z.boolean().optional(),
    affiliateTerms: optionalText(MAX_PARTNER_TERMS_LENGTH).optional(),
    internalNotes: optionalText(MAX_PARTNER_NOTES_LENGTH).optional(),
    enabled: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), {
    message: 'empty_patch',
  })

export type PartnerInput = z.infer<typeof partnerInputSchema>
export type PartnerUpdateInput = z.infer<typeof partnerUpdateInputSchema>

export interface PartnerRecord extends PartnerInput {
  id: string
  createdAt: Date
  updatedAt: Date
}

/** Public directory shape: internal notes never leave the admin view. */
export type PublicPartner = Omit<PartnerRecord, 'internalNotes' | 'createdAt' | 'updatedAt'>

export interface PartnerReferralInput {
  partnerId: string
  consent: boolean
  contactEmail: string
  phone: string | null
  note: string | null
}

export const referralInputSchema = z
  .object({
    partnerId: z.string().uuid(),
    consent: z.boolean(),
    contactEmail: z.string().trim().toLowerCase().max(254).email(),
    phone: optionalPhone,
    note: optionalText(MAX_REFERRAL_NOTE_LENGTH),
  })
  .strict()

export const referralStatusInputSchema = z
  .object({
    status: z.enum(ADMIN_REFERRAL_STATUSES),
  })
  .strict()

export type ReferralStatusInput = z.infer<typeof referralStatusInputSchema>

export interface ReferralHistoryEntry {
  status: PartnerReferralStatus
  at: Date
  by: 'client' | 'admin'
}

export interface PartnerReferralRecord {
  id: string
  userId: string
  partnerId: string
  partnerName: string
  partnerCategory: PartnerCategory
  partnerAffiliate: boolean
  partnerAffiliateTerms: string | null
  contactEmail: string | null
  phone: string | null
  note: string | null
  consentAt: Date
  status: PartnerReferralStatus
  withdrawnAt: Date | null
  history: ReferralHistoryEntry[]
  createdAt: Date
  updatedAt: Date
}

export interface PartnerActor {
  id: string
  role: 'client' | 'advisor' | 'admin'
}

/** Any signed-in user can read the enabled directory. */
export function canViewPartnerDirectory(role: string | null | undefined): boolean {
  return role === 'client' || role === 'advisor' || role === 'admin'
}

/** Only admins manage directory records. */
export function canManagePartners(role: string | null | undefined): boolean {
  return role === 'admin'
}

/** A referral is visible to its owner and to admins, never to other users. */
export function canViewReferral(
  actor: PartnerActor,
  referral: Pick<PartnerReferralRecord, 'userId'>,
): boolean {
  return actor.role === 'admin' || referral.userId === actor.id
}

/** Only the owner can withdraw consent, and only while not already withdrawn. */
export function canWithdrawReferral(
  actor: PartnerActor,
  referral: Pick<PartnerReferralRecord, 'userId' | 'status'>,
): boolean {
  return actor.id === referral.userId && referral.status !== 'withdrawn'
}

/** Admins manage the referral queue; owners withdraw, not edit status. */
export function canUpdateReferralStatus(role: string | null | undefined): boolean {
  return role === 'admin'
}

const partnerCollator = new Intl.Collator('en', { sensitivity: 'base' })

/**
 * Stable alphabetical order for the directory. No payment, commission or
 * sponsorship field is accepted anywhere in the schema, so the ranking
 * cannot be bought.
 */
export function sortPartnersAlphabetically<T extends { name: string; id: string }>(
  partners: readonly T[],
): T[] {
  return [...partners].sort(
    (a, b) =>
      partnerCollator.compare(a.name, b.name) ||
      a.name.localeCompare(b.name) ||
      a.id.localeCompare(b.id),
  )
}
