import { ObjectId, type WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import { findSavedMix } from '../mixes/repo'

/**
 * Owner-scoped dated case notes.
 *
 * A note belongs to one of the caller's own saved mixes. Every read and write
 * filters by the session user id, and the mix is re-checked as owned before a
 * note is listed or created. A malformed id or another user's mix/note answers
 * the same "not found", so ids cannot be probed.
 */

const COLLECTION = 'case_notes'

export interface CaseNoteDoc {
  userId: string
  mixId: string
  body: string
  /** The account that wrote the note. Older rows have no author and belong to the owner. */
  authorId?: string
  createdAt: Date
  updatedAt: Date
}

export interface CaseNote {
  id: string
  mixId: string
  body: string
  authorId: string
  createdAt: Date
  updatedAt: Date
}

function toCaseNote(doc: WithId<CaseNoteDoc>): CaseNote {
  return {
    id: doc._id.toHexString(),
    mixId: doc.mixId,
    body: doc.body,
    authorId: doc.authorId ?? doc.userId,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  }
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then((db) =>
        db
          .collection<CaseNoteDoc>(COLLECTION)
          .createIndex({ userId: 1, mixId: 1, createdAt: 1 }),
      )
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

/**
 * The caller's notes for one owned mix, oldest first (a case log). Returns
 * null when the mix does not exist or belongs to someone else.
 */
export async function listCaseNotes(userId: string, mixId: string): Promise<CaseNote[] | null> {
  const mix = await findSavedMix(userId, mixId)
  if (!mix) return null
  await ensureIndexes()
  const db = await getDb()
  const docs = await db
    .collection<CaseNoteDoc>(COLLECTION)
    .find({ userId, mixId })
    .sort({ createdAt: 1, _id: 1 })
    .toArray()
  return docs.map(toCaseNote)
}

export type CreateCaseNoteResult =
  | { ok: true; note: CaseNote }
  | { ok: false; reason: 'not_found' }

export async function createCaseNote(
  userId: string,
  mixId: string,
  body: string,
  authorId: string = userId,
): Promise<CreateCaseNoteResult> {
  const mix = await findSavedMix(userId, mixId)
  if (!mix) return { ok: false, reason: 'not_found' }
  await ensureIndexes()
  const now = new Date()
  const doc: CaseNoteDoc = { userId, mixId, body, authorId, createdAt: now, updatedAt: now }
  const db = await getDb()
  const result = await db.collection<CaseNoteDoc>(COLLECTION).insertOne(doc)
  return { ok: true, note: toCaseNote({ ...doc, _id: result.insertedId }) }
}

/**
 * Edits one of the caller's own notes. Null when missing, not owned or
 * authored by someone else. Notes written on a shared case keep the client's
 * mix as their owner, so authorship is checked too; legacy rows without
 * `authorId` belong to the mix owner.
 */
export async function updateCaseNote(
  userId: string,
  noteId: string,
  body: string,
): Promise<CaseNote | null> {
  if (!ObjectId.isValid(noteId)) return null
  await ensureIndexes()
  const db = await getDb()
  const updated = await db
    .collection<CaseNoteDoc>(COLLECTION)
    .findOneAndUpdate(
      {
        _id: new ObjectId(noteId),
        userId,
        $or: [{ authorId: userId }, { authorId: { $exists: false } }],
      },
      { $set: { body, updatedAt: new Date() } },
      { returnDocument: 'after' },
    )
  return updated ? toCaseNote(updated) : null
}

/** Deletes one of the caller's own notes. False when missing, not owned or authored by someone else. */
export async function deleteCaseNote(userId: string, noteId: string): Promise<boolean> {
  if (!ObjectId.isValid(noteId)) return false
  await ensureIndexes()
  const db = await getDb()
  const result = await db
    .collection<CaseNoteDoc>(COLLECTION)
    .deleteOne({
      _id: new ObjectId(noteId),
      userId,
      $or: [{ authorId: userId }, { authorId: { $exists: false } }],
    })
  return result.deletedCount === 1
}
