import { ObjectId, type WithId } from 'mongodb'
import { getDb } from '../auth/mongo'

/**
 * Private document uploads for the refinance existing-side import.
 *
 * Unlike shop photos, these files are sensitive personal data (payoff
 * statements and approvals), so they live in their own collection behind an
 * owner-scoped read: every lookup takes the caller's user id and filters by it,
 * so a guessed document id never reaches another user's file. The size cap and
 * magic-byte type check keep a mislabeled or oversized file out of storage.
 *
 * Deleting the document, or deleting the account, removes the bytes; there is
 * no public cache header on the download route.
 */

const COLLECTION = 'refinance_documents'
export const MAX_REFINANCE_DOCUMENT_BYTES = 10 * 1024 * 1024
export const MAX_REFINANCE_DOCUMENTS = 20

export type RefinanceDocumentContentType =
  | 'application/pdf'
  | 'image/png'
  | 'image/jpeg'
  | 'image/webp'

interface RefinanceDocumentDoc {
  userId: string
  filename: string
  contentType: RefinanceDocumentContentType
  size: number
  data: Buffer
  createdAt: Date
}

export interface RefinanceDocumentMeta {
  id: string
  filename: string
  contentType: RefinanceDocumentContentType
  size: number
  createdAt: Date
}

export type SaveRefinanceDocumentResult =
  | { ok: true; document: RefinanceDocumentMeta }
  | { ok: false; reason: 'empty' | 'too_large' | 'unsupported' | 'cap' }

export function sniffRefinanceDocumentType(buffer: Buffer): RefinanceDocumentContentType | null {
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf'
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png'
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp'
  }
  return null
}

function cleanFilename(name: string): string {
  const base = Array.from(name)
    .filter((ch) => ch.charCodeAt(0) >= 0x20 && ch !== '\\' && ch !== '/')
    .join('')
    .trim()
    .slice(0, 200)
  return base || 'document'
}

function toMeta(doc: WithId<RefinanceDocumentDoc>): RefinanceDocumentMeta {
  return {
    id: doc._id.toHexString(),
    filename: doc.filename,
    contentType: doc.contentType,
    size: doc.size,
    createdAt: doc.createdAt,
  }
}

export async function saveRefinanceDocument(
  userId: string,
  file: File,
): Promise<SaveRefinanceDocumentResult> {
  if (!(file instanceof File) || file.size === 0) return { ok: false, reason: 'empty' }
  if (file.size > MAX_REFINANCE_DOCUMENT_BYTES) return { ok: false, reason: 'too_large' }

  const data = Buffer.from(await file.arrayBuffer())
  const contentType = sniffRefinanceDocumentType(data)
  if (!contentType) return { ok: false, reason: 'unsupported' }

  const collection = (await getDb()).collection<RefinanceDocumentDoc>(COLLECTION)
  const count = await collection.countDocuments({ userId })
  if (count >= MAX_REFINANCE_DOCUMENTS) return { ok: false, reason: 'cap' }

  const doc: RefinanceDocumentDoc = {
    userId,
    filename: cleanFilename(file.name),
    contentType,
    size: data.length,
    data,
    createdAt: new Date(),
  }
  const result = await collection.insertOne(doc as WithId<RefinanceDocumentDoc>)
  return { ok: true, document: toMeta({ ...doc, _id: result.insertedId }) }
}

/** Owner-scoped read for the download route. Null when missing or not owned. */
export async function getRefinanceDocument(
  userId: string,
  id: string,
): Promise<(RefinanceDocumentMeta & { data: Buffer }) | null> {
  if (!ObjectId.isValid(id)) return null
  const doc = await (await getDb())
    .collection<RefinanceDocumentDoc>(COLLECTION)
    .findOne({ _id: new ObjectId(id), userId })
  if (!doc) return null
  const stored = doc.data as unknown as Buffer | { buffer: Uint8Array }
  const data = Buffer.isBuffer(stored) ? stored : Buffer.from(stored.buffer)
  return { ...toMeta(doc), data }
}

/** Owner-scoped delete. True when a row was removed. */
export async function deleteRefinanceDocument(userId: string, id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  const result = await (await getDb())
    .collection<RefinanceDocumentDoc>(COLLECTION)
    .deleteOne({ _id: new ObjectId(id), userId })
  return result.deletedCount === 1
}
