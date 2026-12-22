import { ObjectId, type WithId } from 'mongodb'
import { getDb } from '../auth/mongo'
import type { SharedCaseSnapshot } from '@/features/advisor/dealOverview'
import { MAX_TICKETS_RETURNED } from './schema'

/**
 * Owner-scoped support tickets.
 *
 * The shared case is a snapshot captured at send time (the exact fields the
 * user reviewed and consented to share), not a live reference to the saved
 * mix. Later edits to the mix do not change what was sent.
 */

const COLLECTION = 'support_tickets'

export interface SupportTicketDoc {
  userId: string
  subject: string
  body: string
  sharedCase: SharedCaseSnapshot | null
  sourceMixId: string | null
  createdAt: Date
  deliveredAt: Date | null
}

export interface SupportTicket {
  id: string
  subject: string
  body: string
  sharedCase: SharedCaseSnapshot | null
  createdAt: Date
  deliveredAt: Date | null
}

function toSupportTicket(doc: WithId<SupportTicketDoc>): SupportTicket {
  return {
    id: doc._id.toHexString(),
    subject: doc.subject,
    body: doc.body,
    sharedCase: doc.sharedCase ?? null,
    createdAt: doc.createdAt,
    deliveredAt: doc.deliveredAt ?? null,
  }
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then((db) =>
        db
          .collection<SupportTicketDoc>(COLLECTION)
          .createIndex({ userId: 1, createdAt: -1 }),
      )
      .then(() => undefined)
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

export async function createSupportTicket(
  userId: string,
  input: {
    subject: string
    body: string
    sharedCase: SharedCaseSnapshot | null
    sourceMixId: string | null
  },
): Promise<SupportTicket> {
  await ensureIndexes()
  const doc: SupportTicketDoc = {
    userId,
    subject: input.subject,
    body: input.body,
    sharedCase: input.sharedCase,
    sourceMixId: input.sourceMixId,
    createdAt: new Date(),
    deliveredAt: null,
  }
  const db = await getDb()
  const result = await db.collection<SupportTicketDoc>(COLLECTION).insertOne(doc)
  return toSupportTicket({ ...doc, _id: result.insertedId })
}

/** The caller's own tickets, newest first, capped for the list view. */
export async function listSupportTickets(userId: string): Promise<SupportTicket[]> {
  await ensureIndexes()
  const db = await getDb()
  const docs = await db
    .collection<SupportTicketDoc>(COLLECTION)
    .find({ userId })
    .sort({ createdAt: -1 })
    .limit(MAX_TICKETS_RETURNED)
    .toArray()
  return docs.map(toSupportTicket)
}

/** Records that the support inbox accepted the mail for this ticket. */
export async function markSupportTicketDelivered(
  userId: string,
  ticketId: string,
  deliveredAt: Date = new Date(),
): Promise<boolean> {
  if (!ObjectId.isValid(ticketId)) return false
  await ensureIndexes()
  const db = await getDb()
  const result = await db
    .collection<SupportTicketDoc>(COLLECTION)
    .updateOne(
      { _id: new ObjectId(ticketId), userId, deliveredAt: null },
      { $set: { deliveredAt } },
    )
  return result.matchedCount === 1
}
