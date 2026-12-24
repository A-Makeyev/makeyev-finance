import { z } from 'zod'
import { TRACK_TYPES, type TrackType } from '@/lib/amortization'
import { parseDateOnly } from '@/lib/rateValidity'
import {
  INSURANCE_POLICY_TYPES,
  type InsurancePolicyType,
} from '@/lib/insurancePolicies'

/**
 * Validation for the consumer financial profile (Step 32).
 *
 * The profile is the user's own manual record of mortgages, other loans,
 * pension/retirement balances, insurance, property values and household
 * income. Nothing in it is calculated by the server and nothing is fetched
 * from a bank, insurer or pension provider: the app has no such connection,
 * and the stored provenance says so.
 *
 * The client is untrusted. Unknown keys are rejected (`.strict()`), numbers
 * must be finite and bounded, dates must be real calendar dates, and every
 * entry carries a client-generated opaque id that must be unique across the
 * whole document. Amounts and rates are rounded to a fixed precision on the
 * server instead of trusting the client's rounding.
 *
 * Provenance source is NOT accepted from the client: the request only carries
 * the as-of and last-checked dates, and the server stamps each entry as
 * `manual`. The four kinds exist on the stored type so a future server-side
 * import, OCR extraction or external verification can stamp its own kind
 * without lying about where a number came from.
 */

/** Generous ceiling (NIS) so a garbage value cannot be stored as 1e15. */
export const MAX_PROFILE_AMOUNT = 1_000_000_000
export const MAX_PROFILE_RATE = 100
export const MAX_LABEL_LENGTH = 60
export const MAX_PROVIDER_LENGTH = 60
export const MAX_DATE_LENGTH = 10

/** Policy types for an insurance record (Step 40). Null on legacy entries. */
export { INSURANCE_POLICY_TYPES, type InsurancePolicyType }

/** Writes to the profile are a deliberate action; the endpoint gets a budget. */
export const FINANCIAL_PROFILE_RATE_LIMIT = { windowSeconds: 60, max: 30 } as const

export const PROFILE_SECTIONS = [
  'mortgages',
  'otherLoans',
  'pensions',
  'insurances',
  'properties',
  'incomes',
] as const
export type ProfileSectionKey = (typeof PROFILE_SECTIONS)[number]

/** Per-section caps keep a profile document small and the UI readable. */
export const PROFILE_SECTION_LIMITS: Record<ProfileSectionKey, number> = {
  mortgages: 10,
  otherLoans: 20,
  pensions: 10,
  insurances: 20,
  properties: 10,
  incomes: 20,
}

export const PROVENANCE_SOURCES = ['manual', 'imported', 'ocr', 'verified'] as const
export type ProvenanceSource = (typeof PROVENANCE_SOURCES)[number]

export const PROVENANCE_LABELS: Record<ProvenanceSource, string> = {
  manual: 'Manual entry',
  imported: 'Imported',
  ocr: 'Extracted from a document',
  verified: 'Externally verified',
}

function dateOnly() {
  return z
    .string()
    .max(MAX_DATE_LENGTH)
    .refine((value) => value === '' || parseDateOnly(value) !== null, {
      message: 'date must be a real YYYY-MM-DD date',
    })
}

/** Money: finite, non-negative, rounded to agorot (2 decimals). */
const money = z
  .number()
  .finite()
  .min(0)
  .max(MAX_PROFILE_AMOUNT)
  .transform((value) => Math.round(value * 100) / 100)

/** Rate percent: finite, 0-100, rounded to 4 decimals. */
const ratePercent = z
  .number()
  .finite()
  .min(0)
  .max(MAX_PROFILE_RATE)
  .transform((value) => Math.round(value * 10000) / 10000)

/** Unknown stays null, never 0. */
const optionalMoney = money
  .nullish()
  .transform((value) => (value == null ? null : value))
const optionalRate = ratePercent
  .nullish()
  .transform((value) => (value == null ? null : value))
const optionalDate = dateOnly()
  .nullish()
  .transform((value) => (value == null || value === '' ? null : value))

function requiredText(max: number) {
  return z.string().trim().min(1).max(max)
}

function optionalText(max: number) {
  return z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value == null || value === '' ? null : value))
}

const entryId = z.string().uuid()

/** Dates supplied by the user for one record. */
export const provenanceInputSchema = z
  .object({
    asOfDate: optionalDate,
    lastVerifiedAt: optionalDate,
  })
  .strict()

export type ProvenanceInput = z.infer<typeof provenanceInputSchema>

const entryBase = {
  id: entryId,
  label: requiredText(MAX_LABEL_LENGTH),
  provenance: provenanceInputSchema,
}

const optionalFlag = z
  .boolean()
  .nullish()
  .transform((value) => value === true)

export const mortgageInputSchema = z
  .object({
    ...entryBase,
    lender: optionalText(MAX_PROVIDER_LENGTH),
    trackType: z.enum(TRACK_TYPES),
    balance: money,
    annualRatePercent: optionalRate,
    monthlyPayment: optionalMoney,
    resetDate: optionalDate,
    resetReminder: optionalFlag,
    endDate: optionalDate,
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.resetReminder && !value.resetDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'reset_date_required_for_reminder',
        path: ['resetDate'],
      })
    }
  })

export const otherLoanInputSchema = z
  .object({
    ...entryBase,
    balance: money,
    annualRatePercent: optionalRate,
    monthlyPayment: optionalMoney,
    endDate: optionalDate,
  })
  .strict()

export const pensionInputSchema = z
  .object({
    ...entryBase,
    balance: money,
    monthlyContribution: optionalMoney,
  })
  .strict()

const optionalPolicyType = z
  .enum(INSURANCE_POLICY_TYPES)
  .nullish()
  .transform((value) => value ?? null)

export const insuranceInputSchema = z
  .object({
    ...entryBase,
    provider: optionalText(MAX_PROVIDER_LENGTH),
    policyType: optionalPolicyType,
    coverageAmount: optionalMoney,
    monthlyPremium: optionalMoney,
    renewalDate: optionalDate,
    renewalReminder: optionalFlag,
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.renewalReminder && !value.renewalDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'renewal_date_required_for_reminder',
        path: ['renewalDate'],
      })
    }
  })

export const propertyInputSchema = z
  .object({
    ...entryBase,
    estimatedValue: money,
  })
  .strict()

export const incomeInputSchema = z
  .object({
    ...entryBase,
    monthlyNetAmount: money,
  })
  .strict()

export const financialProfileInputSchema = z
  .object({
    mortgages: z.array(mortgageInputSchema).max(PROFILE_SECTION_LIMITS.mortgages),
    otherLoans: z.array(otherLoanInputSchema).max(PROFILE_SECTION_LIMITS.otherLoans),
    pensions: z.array(pensionInputSchema).max(PROFILE_SECTION_LIMITS.pensions),
    insurances: z.array(insuranceInputSchema).max(PROFILE_SECTION_LIMITS.insurances),
    properties: z.array(propertyInputSchema).max(PROFILE_SECTION_LIMITS.properties),
    incomes: z.array(incomeInputSchema).max(PROFILE_SECTION_LIMITS.incomes),
  })
  .strict()
  .superRefine((profile, ctx) => {
    // Entry ids are the stable handle the UI and the next step use, so one id
    // may appear only once across the whole document.
    const seen = new Set<string>()
    for (const section of PROFILE_SECTIONS) {
      for (const entry of profile[section]) {
        if (seen.has(entry.id)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'duplicate entry id',
            path: [section],
          })
          return
        }
        seen.add(entry.id)
      }
    }
  })

export type MortgageInput = z.infer<typeof mortgageInputSchema>
export type OtherLoanInput = z.infer<typeof otherLoanInputSchema>
export type PensionInput = z.infer<typeof pensionInputSchema>
export type InsuranceInput = z.infer<typeof insuranceInputSchema>
export type PropertyInput = z.infer<typeof propertyInputSchema>
export type IncomeInput = z.infer<typeof incomeInputSchema>
export type FinancialProfileInput = z.infer<typeof financialProfileInputSchema>

/** Stored/returned provenance: dates plus the server-stamped source. */
export interface Provenance extends ProvenanceInput {
  source: ProvenanceSource
}

type WithProvenance<T extends { provenance: ProvenanceInput }> = Omit<T, 'provenance'> & {
  provenance: Provenance
}

export type MortgageRecord = WithProvenance<MortgageInput> & { trackType: TrackType }
export type OtherLoanRecord = WithProvenance<OtherLoanInput>
export type PensionRecord = WithProvenance<PensionInput>
export type InsuranceRecord = WithProvenance<InsuranceInput>
export type PropertyRecord = WithProvenance<PropertyInput>
export type IncomeRecord = WithProvenance<IncomeInput>

export interface FinancialProfile {
  mortgages: MortgageRecord[]
  otherLoans: OtherLoanRecord[]
  pensions: PensionRecord[]
  insurances: InsuranceRecord[]
  properties: PropertyRecord[]
  incomes: IncomeRecord[]
  updatedAt: Date
}

export type FinancialProfileBody = Omit<FinancialProfile, 'updatedAt'>

/**
 * Stamps every entry in a validated input with the server-controlled source.
 * In this step the only producer is manual entry, so the source is always
 * `manual`; a future import/OCR/verification path gets its own stamper.
 */
export function stampManualProfile(input: FinancialProfileInput): FinancialProfileBody {
  const stamp = <T extends { provenance: ProvenanceInput }>(
    entries: T[],
  ): WithProvenance<T>[] =>
    entries.map((entry) => ({
      ...entry,
      provenance: {
        source: 'manual' as const,
        asOfDate: entry.provenance.asOfDate,
        lastVerifiedAt: entry.provenance.lastVerifiedAt,
      },
    })) as WithProvenance<T>[]
  return {
    mortgages: stamp(input.mortgages) as MortgageRecord[],
    otherLoans: stamp(input.otherLoans),
    pensions: stamp(input.pensions),
    insurances: stamp(input.insurances),
    properties: stamp(input.properties),
    incomes: stamp(input.incomes),
  }
}

/** Per-section entry counts, safe to keep in audit metadata. */
export function profileEntryCounts(body: FinancialProfileBody): Record<ProfileSectionKey, number> {
  return {
    mortgages: body.mortgages.length,
    otherLoans: body.otherLoans.length,
    pensions: body.pensions.length,
    insurances: body.insurances.length,
    properties: body.properties.length,
    incomes: body.incomes.length,
  }
}
