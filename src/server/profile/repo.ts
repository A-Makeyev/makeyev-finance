import { getDb } from '../auth/mongo'
import {
  stampManualProfile,
  type FinancialProfile,
  type FinancialProfileBody,
  type FinancialProfileInput,
  type InsuranceRecord,
  type MortgageRecord,
} from './schema'

/**
 * Mongo access for the consumer financial profile.
 *
 * One document per user, keyed by the Better Auth user id (the string the
 * session reports). Every read, write and delete filters by that id, so a
 * guessed id or another user's session cannot reach someone else's row. The
 * id never comes from the client.
 *
 * Unknown values stay null in the stored document: the repo never fills a
 * missing number with 0 or a missing date with today.
 */

const COLLECTION = 'financial_profiles'

interface FinancialProfileDoc extends FinancialProfileBody {
  userId: string
  createdAt: Date
  updatedAt: Date
}

/** Fills fields added in later steps on records saved before that schema. */
function normalizeMortgage(entry: MortgageRecord): MortgageRecord {
  const legacy = entry as MortgageRecord & { resetReminder?: boolean }
  return {
    ...entry,
    resetReminder: legacy.resetReminder === true,
  }
}

function normalizeInsurance(entry: InsuranceRecord): InsuranceRecord {
  const legacy = entry as InsuranceRecord & {
    policyType?: InsuranceRecord['policyType']
    coverageAmount?: InsuranceRecord['coverageAmount']
    renewalReminder?: InsuranceRecord['renewalReminder']
  }
  return {
    ...entry,
    policyType: legacy.policyType ?? null,
    coverageAmount: legacy.coverageAmount ?? null,
    renewalReminder: legacy.renewalReminder === true,
  }
}

function toProfile(doc: FinancialProfileDoc): FinancialProfile {
  return {
    mortgages: (doc.mortgages ?? []).map(normalizeMortgage),
    otherLoans: doc.otherLoans,
    pensions: doc.pensions,
    insurances: (doc.insurances ?? []).map(normalizeInsurance),
    properties: doc.properties,
    incomes: doc.incomes,
    updatedAt: doc.updatedAt,
  }
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then((db) =>
        db
          .collection<FinancialProfileDoc>(COLLECTION)
          .createIndex({ userId: 1 }, { unique: true }),
      )
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 11000
  )
}

/** The caller's own profile, or null when none was saved yet. */
export async function getFinancialProfile(userId: string): Promise<FinancialProfile | null> {
  if (!userId) return null
  await ensureIndexes()
  const db = await getDb()
  const doc = await db
    .collection<FinancialProfileDoc>(COLLECTION)
    .findOne({ userId })
  return doc ? toProfile(doc) : null
}

/**
 * Replaces the caller's whole profile with a validated input. Entries are
 * stamped with the manual source, so a client can never claim its numbers were
 * imported, OCR-extracted or verified.
 */
export async function saveFinancialProfile(
  userId: string,
  input: FinancialProfileInput,
): Promise<FinancialProfile> {
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<FinancialProfileDoc>(COLLECTION)
  const body = stampManualProfile(input)
  const now = new Date()
  const update = () =>
    collection.updateOne(
      { userId },
      { $set: { ...body, updatedAt: now }, $setOnInsert: { createdAt: now } },
      { upsert: true },
    )
  try {
    await update()
  } catch (error) {
    // Two concurrent upserts can race the unique userId index; a single retry
    // lands on the row the other request just created instead of a 500.
    if (!isDuplicateKey(error)) throw error
    await update()
  }
  return { ...body, updatedAt: now }
}

/**
 * Turns off one mortgage's reset reminder inside the saved profile after a
 * one-click email unsubscribe. Returns whether a saved entry changed. The
 * caller scopes `userId` to the account that owns the reminder row.
 */
export async function turnOffMortgageResetReminder(
  userId: string,
  entryId: string,
  nowMs: number = Date.now(),
): Promise<boolean> {
  if (!userId || !entryId) return false
  await ensureIndexes()
  const db = await getDb()
  const collection = db.collection<FinancialProfileDoc>(COLLECTION)
  const doc = await collection.findOne({ userId })
  if (!doc) return false
  const profile = toProfile(doc)
  let changed = false
  const mortgages = profile.mortgages.map((entry) => {
    if (entry.id !== entryId || entry.resetReminder !== true) return entry
    changed = true
    return { ...entry, resetReminder: false }
  })
  if (!changed) return false
  await collection.updateOne(
    { _id: doc._id },
    { $set: { mortgages, updatedAt: new Date(nowMs) } },
  )
  return true
}

/** Removes the caller's profile. False when there was nothing to remove. */
export async function deleteFinancialProfile(userId: string): Promise<boolean> {
  if (!userId) return false
  await ensureIndexes()
  const db = await getDb()
  const result = await db
    .collection<FinancialProfileDoc>(COLLECTION)
    .deleteOne({ userId })
  return result.deletedCount === 1
}
