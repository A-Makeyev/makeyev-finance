import { getDb } from '../auth/mongo'
import {
  stampManualProfile,
  type FinancialProfile,
  type FinancialProfileBody,
  type FinancialProfileInput,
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

function toProfile(doc: FinancialProfileDoc): FinancialProfile {
  return {
    mortgages: doc.mortgages,
    otherLoans: doc.otherLoans,
    pensions: doc.pensions,
    insurances: doc.insurances,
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
