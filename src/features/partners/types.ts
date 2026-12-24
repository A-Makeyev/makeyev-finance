import type { PartnerCategory, PartnerReferralStatus } from '@/lib/partners'

export type { PartnerCategory, PartnerReferralStatus }

/** Public directory partner shape from GET /api/partners. */
export interface Partner {
  id: string
  name: string
  category: PartnerCategory
  serviceRegion: string | null
  specialty: string | null
  contactEmail: string | null
  phone: string | null
  website: string | null
  affiliate: boolean
  affiliateTerms: string | null
  enabled: boolean
  /** Admin views include these; the public directory omits them. */
  internalNotes?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface PartnerInput {
  name: string
  category: PartnerCategory
  serviceRegion: string | null
  specialty: string | null
  contactEmail: string | null
  phone: string | null
  website: string | null
  affiliate: boolean
  affiliateTerms: string | null
  internalNotes: string | null
  enabled: boolean
}

export interface PartnerReferralHistoryEntry {
  status: PartnerReferralStatus
  at: string
  by: 'client' | 'admin'
}

export interface PartnerReferral {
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
  consentAt: string
  status: PartnerReferralStatus
  withdrawnAt: string | null
  history: PartnerReferralHistoryEntry[]
  createdAt: string
  updatedAt: string
}

export type AdminReferralStatus = 'requested' | 'contacted' | 'closed'
