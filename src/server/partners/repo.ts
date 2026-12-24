import { randomUUID } from 'node:crypto'
import type { WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { parseDateOnly } from '@/lib/rateValidity'
import type { InsuranceReminderState } from '@/lib/insuranceReminders'
import {
  INSURANCE_RENEWAL_REMINDERS_COLLECTION,
  PARTNER_REFERRALS_COLLECTION,
  PARTNERS_COLLECTION,
  partnerInputSchema,
  sortPartnersAlphabetically,
  type AdminReferralStatus,
  type PartnerCategory,
  type PartnerInput,
  type PartnerRecord,
  type PartnerReferralRecord,
  type PartnerReferralStatus,
  type PartnerUpdateInput,
} from './schema'
import type { InsurancePolicyType } from '../profile/schema'

/**
 * Mongo access for partners, referrals and insurance renewal reminders.
 *
 * Partners are global, admin-managed records. Referrals are owned by the
 * client who requested them (`userId`) and only that owner or an admin can
 * read them; withdrawal is owner-only, terminal and clears the shared
 * contact fields. Insurance reminders are keyed by `userId` and entry id so
 * account deletion purges them with the rest of the account-owned data.
 */

interface PartnerDoc extends Omit<PartnerRecord, 'id'> {
  id: string
}

interface ReferralDoc extends Omit<PartnerReferralRecord, 'id'> {
  id: string
}

export interface InsuranceReminderRecord {
  id: string
  userId: string
  entryId: string
  renewalDate: string
  label: string
  provider: string | null
  policyType: InsurancePolicyType | null
  state: InsuranceReminderState
  attempts: number
  claimedAt: Date | null
  sentAt: Date | null
  lastAttemptAt: Date | null
  createdAt: Date
  updatedAt: Date
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then(async (db) => {
        await db.collection<PartnerDoc>(PARTNERS_COLLECTION).createIndexes([
          { key: { id: 1 }, unique: true },
          { key: { enabled: 1, name: 1 } },
        ])
        await db.collection<ReferralDoc>(PARTNER_REFERRALS_COLLECTION).createIndexes([
          { key: { id: 1 }, unique: true },
          { key: { userId: 1, createdAt: -1 } },
          { key: { status: 1, createdAt: -1 } },
        ])
        await db.collection<InsuranceReminderRecord>(INSURANCE_RENEWAL_REMINDERS_COLLECTION).createIndexes([
          { key: { id: 1 }, unique: true },
          { key: { userId: 1, entryId: 1 }, unique: true },
          { key: { state: 1, renewalDate: 1 } },
        ])
      })
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

function toPartner(doc: PartnerDoc): PartnerRecord {
  return {
    id: doc.id,
    name: doc.name,
    category: doc.category,
    serviceRegion: doc.serviceRegion,
    specialty: doc.specialty,
    contactEmail: doc.contactEmail,
    phone: doc.phone,
    website: doc.website,
    affiliate: doc.affiliate,
    affiliateTerms: doc.affiliateTerms,
    internalNotes: doc.internalNotes,
    enabled: doc.enabled,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  }
}

function toReferral(doc: ReferralDoc): PartnerReferralRecord {
  return {
    id: doc.id,
    userId: doc.userId,
    partnerId: doc.partnerId,
    partnerName: doc.partnerName,
    partnerCategory: doc.partnerCategory,
    partnerAffiliate: doc.partnerAffiliate,
    partnerAffiliateTerms: doc.partnerAffiliateTerms,
    contactEmail: doc.contactEmail,
    phone: doc.phone,
    note: doc.note,
    consentAt: doc.consentAt,
    status: doc.status,
    withdrawnAt: doc.withdrawnAt,
    history: doc.history ?? [],
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  }
}

export async function listEnabledPartners(): Promise<PartnerRecord[]> {
  await ensureIndexes()
  const db = await getDb()
  const docs = await db
    .collection<PartnerDoc>(PARTNERS_COLLECTION)
    .find({ enabled: true })
    .limit(500)
    .toArray()
  return sortPartnersAlphabetically(docs.map(toPartner))
}

export async function listAllPartners(): Promise<PartnerRecord[]> {
  await ensureIndexes()
  const db = await getDb()
  const docs = await db
    .collection<PartnerDoc>(PARTNERS_COLLECTION)
    .find({})
    .limit(500)
    .toArray()
  return sortPartnersAlphabetically(docs.map(toPartner))
}

export async function getPartner(id: string): Promise<PartnerRecord | null> {
  await ensureIndexes()
  const db = await getDb()
  const doc = await db.collection<PartnerDoc>(PARTNERS_COLLECTION).findOne({ id })
  return doc ? toPartner(doc) : null
}

export async function createPartner(input: PartnerInput): Promise<PartnerRecord> {
  await ensureIndexes()
  const db = await getDb()
  const now = new Date()
  const doc: PartnerDoc = {
    id: randomUUID(),
    ...input,
    createdAt: now,
    updatedAt: now,
  }
  await db.collection<PartnerDoc>(PARTNERS_COLLECTION).insertOne(doc)
  return toPartner(doc)
}

export type PartnerUpdateResult =
  | { ok: true; partner: PartnerRecord }
  | { ok: false; reason: 'not_found' | 'invalid' }

export async function updatePartner(
  id: string,
  patch: PartnerUpdateInput,
): Promise<PartnerUpdateResult> {
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<PartnerDoc>(PARTNERS_COLLECTION)
  const existing = await collection.findOne({ id })
  if (!existing) return { ok: false, reason: 'not_found' }

  const current = toPartner(existing)
  const merged = {
    name: patch.name ?? current.name,
    category: patch.category ?? current.category,
    serviceRegion: patch.serviceRegion !== undefined ? patch.serviceRegion : current.serviceRegion,
    specialty: patch.specialty !== undefined ? patch.specialty : current.specialty,
    contactEmail: patch.contactEmail !== undefined ? patch.contactEmail : current.contactEmail,
    phone: patch.phone !== undefined ? patch.phone : current.phone,
    website: patch.website !== undefined ? patch.website : current.website,
    affiliate: patch.affiliate ?? current.affiliate,
    affiliateTerms:
      patch.affiliateTerms !== undefined ? patch.affiliateTerms : current.affiliateTerms,
    internalNotes:
      patch.internalNotes !== undefined ? patch.internalNotes : current.internalNotes,
    enabled: patch.enabled ?? current.enabled,
  }
  const parsed = partnerInputSchema.safeParse(merged)
  if (!parsed.success) return { ok: false, reason: 'invalid' }

  const now = new Date()
  const updated = await collection.findOneAndUpdate(
    { id },
    { $set: { ...parsed.data, updatedAt: now } },
    { returnDocument: 'after' },
  )
  if (!updated) return { ok: false, reason: 'not_found' }
  return { ok: true, partner: toPartner(updated) }
}

export async function deletePartner(id: string): Promise<boolean> {
  await ensureIndexes()
  const db = await getDb()
  const result = await db.collection<PartnerDoc>(PARTNERS_COLLECTION).deleteOne({ id })
  return result.deletedCount === 1
}

export type CreateReferralResult =
  | { ok: true; referral: PartnerReferralRecord }
  | { ok: false; reason: 'partner_not_found' }

export async function createReferral(
  userId: string,
  input: {
    partnerId: string
    contactEmail: string
    phone: string | null
    note: string | null
  },
): Promise<CreateReferralResult> {
  await ensureIndexes()
  const db = await getDb()
  const partner = await db
    .collection<PartnerDoc>(PARTNERS_COLLECTION)
    .findOne({ id: input.partnerId, enabled: true })
  if (!partner) return { ok: false, reason: 'partner_not_found' }

  const now = new Date()
  const doc: ReferralDoc = {
    id: randomUUID(),
    userId,
    partnerId: partner.id,
    partnerName: partner.name,
    partnerCategory: partner.category,
    partnerAffiliate: partner.affiliate,
    partnerAffiliateTerms: partner.affiliate ? partner.affiliateTerms : null,
    contactEmail: input.contactEmail,
    phone: input.phone,
    note: input.note,
    consentAt: now,
    status: 'requested',
    withdrawnAt: null,
    history: [{ status: 'requested', at: now, by: 'client' }],
    createdAt: now,
    updatedAt: now,
  }
  await db.collection<ReferralDoc>(PARTNER_REFERRALS_COLLECTION).insertOne(doc)
  return { ok: true, referral: toReferral(doc) }
}

export async function listReferralsForUser(userId: string): Promise<PartnerReferralRecord[]> {
  await ensureIndexes()
  const db = await getDb()
  const docs = await db
    .collection<ReferralDoc>(PARTNER_REFERRALS_COLLECTION)
    .find({ userId })
    .sort({ createdAt: -1 })
    .limit(200)
    .toArray()
  return docs.map(toReferral)
}

export async function listAllReferrals(): Promise<PartnerReferralRecord[]> {
  await ensureIndexes()
  const db = await getDb()
  const docs = await db
    .collection<ReferralDoc>(PARTNER_REFERRALS_COLLECTION)
    .find({})
    .sort({ createdAt: -1 })
    .limit(500)
    .toArray()
  return docs.map(toReferral)
}

export async function getReferral(id: string): Promise<PartnerReferralRecord | null> {
  await ensureIndexes()
  const db = await getDb()
  const doc = await db.collection<ReferralDoc>(PARTNER_REFERRALS_COLLECTION).findOne({ id })
  return doc ? toReferral(doc) : null
}

export type ReferralStatusResult =
  | { ok: true; referral: PartnerReferralRecord }
  | { ok: false; reason: 'not_found' | 'withdrawn' | 'conflict' }

export async function updateReferralStatus(
  id: string,
  status: AdminReferralStatus,
): Promise<ReferralStatusResult> {
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<ReferralDoc>(PARTNER_REFERRALS_COLLECTION)
  const existing = await collection.findOne({ id })
  if (!existing) return { ok: false, reason: 'not_found' }
  if (existing.status === 'withdrawn') return { ok: false, reason: 'withdrawn' }
  if (existing.status === status) return { ok: true, referral: toReferral(existing) }

  const now = new Date()
  const updated = await collection.findOneAndUpdate(
    { id, status: existing.status },
    {
      $set: { status, updatedAt: now },
      $push: { history: { status, at: now, by: 'admin' } },
    },
    { returnDocument: 'after' },
  )
  if (!updated) return { ok: false, reason: 'conflict' }
  return { ok: true, referral: toReferral(updated) }
}

export type WithdrawReferralResult =
  | { ok: true; referral: PartnerReferralRecord; changed: boolean }
  | { ok: false; reason: 'not_found' }

export async function withdrawReferral(
  userId: string,
  id: string,
): Promise<WithdrawReferralResult> {
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<ReferralDoc>(PARTNER_REFERRALS_COLLECTION)
  const existing = await collection.findOne({ id, userId })
  if (!existing) return { ok: false, reason: 'not_found' }
  if (existing.status === 'withdrawn') {
    return { ok: true, referral: toReferral(existing), changed: false }
  }

  const now = new Date()
  const updated = await collection.findOneAndUpdate(
    { id, userId, status: existing.status },
    {
      $set: {
        status: 'withdrawn' as const,
        withdrawnAt: now,
        contactEmail: null,
        phone: null,
        note: null,
        updatedAt: now,
      },
      $push: { history: { status: 'withdrawn', at: now, by: 'client' } },
    },
    { returnDocument: 'after' },
  )
  if (!updated) {
    const latest = await collection.findOne({ id, userId })
    if (!latest) return { ok: false, reason: 'not_found' }
    return { ok: true, referral: toReferral(latest), changed: false }
  }
  return { ok: true, referral: toReferral(updated), changed: true }
}

/**
 * Aligns the user's reminder rows with the opted-in insurances in their saved
 * profile. Same renewal date keeps the existing delivery state; a changed
 * renewal date, or a newly opted-in policy, starts pending. Removed or
 * un-opted entries and past dates are deleted.
 */
export async function syncInsuranceReminders(
  userId: string,
  insurances: readonly {
    id: string
    label: string
    provider: string | null
    policyType: InsurancePolicyType | null
    renewalDate: string | null
    renewalReminder: boolean
  }[],
): Promise<void> {
  if (!userId) return
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<InsuranceReminderRecord>(
    INSURANCE_RENEWAL_REMINDERS_COLLECTION,
  )

  const desired = new Map<
    string,
    {
      renewalDate: string
      label: string
      provider: string | null
      policyType: InsurancePolicyType | null
    }
  >()
  for (const insurance of insurances) {
    if (!insurance.renewalReminder) continue
    if (!insurance.renewalDate || parseDateOnly(insurance.renewalDate) === null) continue
    desired.set(insurance.id, {
      renewalDate: insurance.renewalDate,
      label: insurance.label,
      provider: insurance.provider,
      policyType: insurance.policyType,
    })
  }

  const existing = await collection.find({ userId }).toArray()
  const now = new Date()

  for (const row of existing) {
    const next = desired.get(row.entryId)
    if (!next) {
      await collection.deleteOne({ _id: row._id })
      continue
    }
    if (row.renewalDate !== next.renewalDate) {
      await collection.updateOne(
        { _id: row._id },
        {
          $set: {
            renewalDate: next.renewalDate,
            label: next.label,
            provider: next.provider,
            policyType: next.policyType,
            state: 'pending',
            attempts: 0,
            claimedAt: null,
            sentAt: null,
            lastAttemptAt: null,
            updatedAt: now,
          },
        },
      )
    } else if (
      row.label !== next.label ||
      row.provider !== next.provider ||
      row.policyType !== next.policyType
    ) {
      await collection.updateOne(
        { _id: row._id },
        {
          $set: {
            label: next.label,
            provider: next.provider,
            policyType: next.policyType,
            updatedAt: now,
          },
        },
      )
    }
    desired.delete(row.entryId)
  }

  for (const [entryId, next] of desired) {
    try {
      await collection.updateOne(
        { userId, entryId },
        {
          $setOnInsert: {
            id: randomUUID(),
            userId,
            entryId,
            renewalDate: next.renewalDate,
            label: next.label,
            provider: next.provider,
            policyType: next.policyType,
            state: 'pending',
            attempts: 0,
            claimedAt: null,
            sentAt: null,
            lastAttemptAt: null,
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true },
      )
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error
    }
  }
}

export async function clearInsuranceReminders(userId: string): Promise<number> {
  if (!userId) return 0
  await ensureIndexes()
  const db = await getDb()
  const result = await db
    .collection<InsuranceReminderRecord>(INSURANCE_RENEWAL_REMINDERS_COLLECTION)
    .deleteMany({ userId })
  return result.deletedCount ?? 0
}

/** Exposed for tests and the reminder sweep to update a claimed row. */
export async function getInsuranceReminder(
  userId: string,
  entryId: string,
): Promise<WithId<InsuranceReminderRecord> | null> {
  await ensureIndexes()
  const db = await getDb()
  return db
    .collection<InsuranceReminderRecord>(INSURANCE_RENEWAL_REMINDERS_COLLECTION)
    .findOne({ userId, entryId })
}

export type { PartnerCategory, PartnerReferralStatus }
