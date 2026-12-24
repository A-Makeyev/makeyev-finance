import type { TrackType } from '@/lib/amortization'
import type { InsurancePolicyType } from '@/lib/insurancePolicies'

/**
 * Client-side shape of the consumer financial profile. Mirrors the server
 * schema (src/server/profile/schema.ts): the response carries the server's
 * provenance source, while the save payload carries only the dates the user
 * entered (the server stamps the source itself).
 */

export type ProvenanceSource = 'manual' | 'imported' | 'ocr' | 'verified'

export interface ProvenanceDates {
  asOfDate: string | null
  lastVerifiedAt: string | null
}

export interface Provenance extends ProvenanceDates {
  source: ProvenanceSource
}

interface EntryBase {
  id: string
  label: string
  provenance: Provenance
}

export interface MortgageEntry extends EntryBase {
  lender: string | null
  trackType: TrackType
  balance: number
  annualRatePercent: number | null
  monthlyPayment: number | null
  resetDate: string | null
  resetReminder: boolean
  endDate: string | null
}

export interface OtherLoanEntry extends EntryBase {
  balance: number
  annualRatePercent: number | null
  monthlyPayment: number | null
  endDate: string | null
}

export interface PensionEntry extends EntryBase {
  balance: number
  monthlyContribution: number | null
}

export interface InsuranceEntry extends EntryBase {
  provider: string | null
  policyType: InsurancePolicyType | null
  coverageAmount: number | null
  monthlyPremium: number | null
  renewalDate: string | null
  renewalReminder: boolean
}

export interface PropertyEntry extends EntryBase {
  estimatedValue: number
}

export interface IncomeEntry extends EntryBase {
  monthlyNetAmount: number
}

export const PROFILE_SECTION_KEYS = [
  'mortgages',
  'otherLoans',
  'pensions',
  'insurances',
  'properties',
  'incomes',
] as const

export type ProfileSectionKey = (typeof PROFILE_SECTION_KEYS)[number]

export type ProfileEntry =
  | MortgageEntry
  | OtherLoanEntry
  | PensionEntry
  | InsuranceEntry
  | PropertyEntry
  | IncomeEntry

export interface FinancialProfile {
  mortgages: MortgageEntry[]
  otherLoans: OtherLoanEntry[]
  pensions: PensionEntry[]
  insurances: InsuranceEntry[]
  properties: PropertyEntry[]
  incomes: IncomeEntry[]
  updatedAt: string
}

type StripSource<T extends { provenance: Provenance }> = Omit<T, 'provenance'> & {
  provenance: ProvenanceDates
}

export type MortgagePayload = StripSource<MortgageEntry>
export type OtherLoanPayload = StripSource<OtherLoanEntry>
export type PensionPayload = StripSource<PensionEntry>
export type InsurancePayload = StripSource<InsuranceEntry>
export type PropertyPayload = StripSource<PropertyEntry>
export type IncomePayload = StripSource<IncomeEntry>

export interface FinancialProfilePayload {
  mortgages: MortgagePayload[]
  otherLoans: OtherLoanPayload[]
  pensions: PensionPayload[]
  insurances: InsurancePayload[]
  properties: PropertyPayload[]
  incomes: IncomePayload[]
}

export interface SectionEntryMap {
  mortgages: MortgagePayload
  otherLoans: OtherLoanPayload
  pensions: PensionPayload
  insurances: InsurancePayload
  properties: PropertyPayload
  incomes: IncomePayload
}

export type SectionEntry<S extends ProfileSectionKey> = SectionEntryMap[S]
