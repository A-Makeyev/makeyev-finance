import { ObjectId, type Filter, type WithId } from 'mongodb'
import {
  canQuestionOpen,
  MAX_ADMIN_QUESTION_QUERY_LENGTH,
  type ShopQuestionStatus,
  type ShopQuestionView,
  type ShopQuestionsPayload,
} from '@/features/shop/questions'
import { getDb } from '../auth/mongo'
import { existingAuthorIds } from '../comments/repo'

/**
 * Mongo access for product questions.
 *
 * The public read excludes hidden and deleted rows, except that a signed-in
 * author still sees their own hidden question with a hidden marker. The unique
 * partial index on (userId, productId) where open is true is the final guard
 * for the one-open-question rule under a race. No email, order reference,
 * address or IP is stored on the row.
 */

const COLLECTION = 'shop_product_questions'

export interface ShopQuestionAnswerDoc {
  body: string
  answeredBy: string | null
  answeredAt: Date
  editedAt: Date | null
}

export interface ShopQuestionDoc {
  productId: string
  userId: string
  userName: string
  userImage: string | null
  body: string
  status: ShopQuestionStatus
  /** True only while published and unanswered, for the unique partial index. */
  open: boolean
  answer: ShopQuestionAnswerDoc | null
  createdAt: Date
  updatedAt: Date
  editedAt: Date | null
  hiddenAt: Date | null
  hiddenBy: string | null
  hiddenReason: string | null
  deletedAt: Date | null
}

export interface ShopQuestionAdminAnswer {
  body: string
  answeredBy: string | null
  answeredAt: string
  editedAt: string | null
}

export interface ShopQuestionAdminItem {
  id: string
  productId: string
  status: ShopQuestionStatus
  userName: string
  userImage: string | null
  body: string
  createdAt: string
  editedAt: string | null
  hiddenAt: string | null
  hiddenBy: string | null
  hiddenReason: string | null
  answer: ShopQuestionAdminAnswer | null
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then((db) =>
        db
          .collection<ShopQuestionDoc>(COLLECTION)
          .createIndexes([
            // The public list and the admin list read newest first.
            { key: { productId: 1, status: 1, createdAt: -1 } },
            { key: { status: 1, createdAt: -1 } },
            { key: { userId: 1, createdAt: -1 } },
            // One open question per account and product, settled by Mongo.
            {
              key: { userId: 1, productId: 1 },
              unique: true,
              partialFilterExpression: { open: true },
            },
          ])
          .then(() => undefined),
      )
      .catch((error: unknown) => {
        indexesEnsured = null
        throw error
      })
  }
  return indexesEnsured
}

function toView(
  doc: WithId<ShopQuestionDoc>,
  viewerId: string,
  deletedAuthors: ReadonlySet<string>,
): ShopQuestionView {
  const hidden = doc.status === 'hidden'
  const mine = doc.userId === viewerId
  const showText = !hidden || mine
  return {
    id: doc._id.toHexString(),
    userName: doc.userName,
    userImage: doc.userImage ?? null,
    authorDeleted: deletedAuthors.has(doc.userId),
    body: showText ? doc.body : '',
    createdAt: doc.createdAt.toISOString(),
    editedAt: doc.editedAt ? doc.editedAt.toISOString() : null,
    hidden,
    mine,
    answer:
      doc.answer && showText
        ? {
            body: doc.answer.body,
            answeredAt: doc.answer.answeredAt.toISOString(),
            editedAt: doc.answer.editedAt ? doc.answer.editedAt.toISOString() : null,
          }
        : null,
  }
}

async function deletedAuthorIds(userIds: string[]): Promise<Set<string>> {
  const unique = [...new Set(userIds.filter(Boolean))]
  if (unique.length === 0) return new Set()
  const known = new Set(
    [...(await existingAuthorIds(unique))].map((id) => String(id).toLowerCase()),
  )
  return new Set(unique.filter((id) => !known.has(String(id).toLowerCase())))
}

/**
 * Published questions, newest first, capped at 50, plus the caller's own
 * hidden question (marked hidden) so its author still sees it.
 */
export async function getShopQuestionPage(
  productId: string,
  viewerId: string | null,
): Promise<ShopQuestionsPayload> {
  await ensureIndexes()
  const collection = (await getDb()).collection<ShopQuestionDoc>(COLLECTION)
  const [published, hiddenOwn] = await Promise.all([
    collection
      .find({ productId, status: 'published' })
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray(),
    viewerId
      ? collection
          .find({ productId, userId: viewerId, status: 'hidden' })
          .sort({ createdAt: -1 })
          .limit(50)
          .toArray()
      : Promise.resolve([]),
  ])
  const docs = [...published, ...hiddenOwn].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  )
  const deletedAuthors = await deletedAuthorIds(docs.map((doc) => doc.userId))
  return {
    questions: docs.map((doc) =>
      toView(doc as WithId<ShopQuestionDoc>, viewerId ?? '', deletedAuthors),
    ),
    signedIn: Boolean(viewerId),
  }
}

export type CreateShopQuestionResult =
  | { ok: true; question: ShopQuestionView }
  | { ok: false; reason: 'already_open' }

/**
 * Creates a question with the one-open rule. The unique partial index settles
 * a concurrent race: the losing insert answers `already_open`.
 */
export async function createShopQuestion(
  productId: string,
  userId: string,
  author: { name: string; image: string | null },
  input: { body: string },
): Promise<CreateShopQuestionResult> {
  await ensureIndexes()
  const collection = (await getDb()).collection<ShopQuestionDoc>(COLLECTION)
  const existing = await collection.findOne(
    { productId, userId, open: true },
    { projection: { _id: 1 } },
  )
  if (existing) return { ok: false, reason: 'already_open' }

  const now = new Date()
  const doc: ShopQuestionDoc = {
    productId,
    userId,
    userName: author.name,
    userImage: author.image,
    body: input.body,
    status: 'published',
    open: true,
    answer: null,
    createdAt: now,
    updatedAt: now,
    editedAt: null,
    hiddenAt: null,
    hiddenBy: null,
    hiddenReason: null,
    deletedAt: null,
  }
  try {
    const result = await collection.insertOne(doc)
    return {
      ok: true,
      question: toView({ ...doc, _id: result.insertedId }, userId, new Set()),
    }
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      return { ok: false, reason: 'already_open' }
    }
    throw error
  }
}

/**
 * Edits the caller's published question. Editing re-moderates the text and
 * clears an existing answer, because the answer replied to the old text. The
 * question becomes open again unless the author already has another open one.
 */
export async function updateShopQuestion(
  id: string,
  userId: string,
  input: { body: string },
): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const collection = (await getDb()).collection<ShopQuestionDoc>(COLLECTION)
  const doc = await collection.findOne({
    _id: new ObjectId(id),
    userId,
    status: 'published',
  })
  if (!doc) return false

  const now = new Date()
  const otherOpen = await collection.findOne(
    { productId: doc.productId, userId, open: true, _id: { $ne: doc._id } },
    { projection: { _id: 1 } },
  )
  const base = {
    body: input.body,
    answer: null,
    editedAt: now,
    updatedAt: now,
  }
  const finish = (open: boolean) =>
    collection.updateOne(
      { _id: doc._id, userId, status: 'published' },
      { $set: { ...base, open } },
    )
  try {
    const result = await finish(!otherOpen)
    return result.modifiedCount === 1
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error
    // A concurrent ask took the open slot; the edit still succeeds closed.
    const result = await finish(false)
    return result.modifiedCount === 1
  }
}

/** Soft-deletes the caller's own question and clears its text and answer. */
export async function deleteShopQuestion(id: string, userId: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const now = new Date()
  const result = await (await getDb())
    .collection<ShopQuestionDoc>(COLLECTION)
    .updateOne(
      { _id: new ObjectId(id), userId, status: { $ne: 'deleted' } },
      {
        $set: {
          status: 'deleted',
          body: '',
          answer: null,
          open: false,
          deletedAt: now,
          updatedAt: now,
        },
      },
    )
  return result.modifiedCount === 1
}

export type AnswerShopQuestionResult = 'answered' | 'edited' | 'not_found'

/**
 * Stores the store's reply, or replaces an existing one with an edited stamp.
 * Answering closes the question so the account can ask again.
 */
export async function answerShopQuestion(
  id: string,
  answeredBy: string | null,
  body: string,
): Promise<AnswerShopQuestionResult> {
  if (!ObjectId.isValid(id)) return 'not_found'
  await ensureIndexes()
  const collection = (await getDb()).collection<ShopQuestionDoc>(COLLECTION)
  const doc = await collection.findOne({
    _id: new ObjectId(id),
    status: { $ne: 'deleted' },
  })
  if (!doc) return 'not_found'

  const now = new Date()
  const edited = Boolean(doc.answer)
  const answer: ShopQuestionAnswerDoc = edited
    ? {
        body,
        answeredBy: doc.answer?.answeredBy ?? answeredBy,
        answeredAt: doc.answer?.answeredAt ?? now,
        editedAt: now,
      }
    : { body, answeredBy, answeredAt: now, editedAt: null }
  const result = await collection.updateOne(
    { _id: doc._id, status: { $ne: 'deleted' } },
    { $set: { answer, open: false, updatedAt: now } },
  )
  if (result.modifiedCount !== 1) return 'not_found'
  return edited ? 'edited' : 'answered'
}

/** Hides a published question from the storefront. Admin-only. */
export async function hideShopQuestion(
  id: string,
  adminEmail: string | null,
  reason: string,
): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const now = new Date()
  const result = await (await getDb())
    .collection<ShopQuestionDoc>(COLLECTION)
    .updateOne(
      { _id: new ObjectId(id), status: 'published' },
      {
        $set: {
          status: 'hidden',
          open: false,
          hiddenAt: now,
          hiddenBy: adminEmail,
          hiddenReason: reason || null,
          updatedAt: now,
        },
      },
    )
  return result.modifiedCount === 1
}

/** Restores a hidden question to the storefront. Admin-only. */
export async function unhideShopQuestion(id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const collection = (await getDb()).collection<ShopQuestionDoc>(COLLECTION)
  const doc = await collection.findOne({ _id: new ObjectId(id), status: 'hidden' })
  if (!doc) return false

  const otherOpen = await collection.findOne(
    { productId: doc.productId, userId: doc.userId, open: true, _id: { $ne: doc._id } },
    { projection: { _id: 1 } },
  )
  const now = new Date()
  const base = {
    status: 'published' as const,
    hiddenAt: null,
    hiddenBy: null,
    hiddenReason: null,
    updatedAt: now,
  }
  const finish = (open: boolean) =>
    collection.updateOne(
      { _id: doc._id, status: 'hidden' },
      { $set: { ...base, open } },
    )
  const canOpen = canQuestionOpen('published', Boolean(doc.answer)) && !otherOpen
  try {
    const result = await finish(canOpen)
    return result.modifiedCount === 1
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error
    const result = await finish(false)
    return result.modifiedCount === 1
  }
}

/** Soft-deletes a question and clears its public text and answer. Admin-only. */
export async function softDeleteShopQuestion(id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  await ensureIndexes()
  const now = new Date()
  const result = await (await getDb())
    .collection<ShopQuestionDoc>(COLLECTION)
    .updateOne(
      { _id: new ObjectId(id), status: { $ne: 'deleted' } },
      {
        $set: {
          status: 'deleted',
          body: '',
          answer: null,
          open: false,
          deletedAt: now,
          updatedAt: now,
        },
      },
    )
  return result.modifiedCount === 1
}

/** Published questions without a store reply, for the admin inbox. */
export async function countUnansweredPublishedQuestions(): Promise<number> {
  await ensureIndexes()
  return (await getDb())
    .collection<ShopQuestionDoc>(COLLECTION)
    .countDocuments({ status: 'published', answer: null })
}

export const ADMIN_QUESTIONS_PAGE_SIZE = 20

/** Makes a user query a literal substring, never a regular expression. */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export interface ShopQuestionAdminPage {
  questions: ShopQuestionAdminItem[]
  total: number
  page: number
  pageSize: number
}

/** How many questions sit in each status, for the admin tabs. */
export async function getAdminShopQuestionStatusCounts(): Promise<
  Record<ShopQuestionStatus, number>
> {
  await ensureIndexes()
  const rows = await (await getDb())
    .collection<ShopQuestionDoc>(COLLECTION)
    .aggregate<{ _id: ShopQuestionStatus; count: number }>([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ])
    .toArray()
  const counts: Record<ShopQuestionStatus, number> = {
    published: 0,
    hidden: 0,
    deleted: 0,
  }
  for (const row of rows) counts[row._id] = row.count
  return counts
}

/**
 * Admin list, newest first, paginated and optionally scoped to one design.
 * Deleted rows are included so history stays visible.
 */
export async function listAdminShopQuestions(
  status: ShopQuestionStatus | null,
  options: {
    productId?: string | null
    page?: number
    pageSize?: number
    /** Matches the product name, asker name, question or answer, case-insensitively. */
    query?: string
    /** Designs whose name matched the query, resolved by the caller. */
    queryProductIds?: string[]
  } = {},
): Promise<ShopQuestionAdminPage> {
  await ensureIndexes()
  const pageSize = Math.min(
    100,
    Math.max(1, Math.trunc(options.pageSize ?? ADMIN_QUESTIONS_PAGE_SIZE)),
  )
  const page = Math.max(1, Math.trunc(options.page ?? 1))
  const filter: Filter<ShopQuestionDoc> = {}
  if (status) filter.status = status
  if (options.productId) filter.productId = options.productId
  const query = (options.query ?? '').trim().slice(0, MAX_ADMIN_QUESTION_QUERY_LENGTH)
  if (query !== '') {
    const pattern = new RegExp(escapeRegex(query), 'i')
    const conditions: Filter<ShopQuestionDoc>[] = [
      { body: pattern },
      { userName: pattern },
      { 'answer.body': pattern },
    ]
    const productIds = (options.queryProductIds ?? []).filter(Boolean)
    if (productIds.length > 0) conditions.push({ productId: { $in: productIds } })
    filter.$or = conditions
  }

  const collection = (await getDb()).collection<ShopQuestionDoc>(COLLECTION)
  const total = await collection.countDocuments(filter)
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const resolvedPage = Math.min(page, pages)
  const docs = await collection
    .find(filter)
    .sort({ createdAt: -1 })
    .skip((resolvedPage - 1) * pageSize)
    .limit(pageSize)
    .toArray()
  const questions = docs.map((doc) => ({
    id: doc._id.toHexString(),
    productId: doc.productId,
    status: doc.status,
    userName: doc.userName,
    userImage: doc.userImage ?? null,
    body: doc.body,
    createdAt: doc.createdAt.toISOString(),
    editedAt: doc.editedAt ? doc.editedAt.toISOString() : null,
    hiddenAt: doc.hiddenAt ? doc.hiddenAt.toISOString() : null,
    hiddenBy: doc.hiddenBy,
    hiddenReason: doc.hiddenReason,
    answer: doc.answer
      ? ({
          body: doc.answer.body,
          answeredBy: doc.answer.answeredBy ?? null,
          answeredAt: doc.answer.answeredAt.toISOString(),
          editedAt: doc.answer.editedAt ? doc.answer.editedAt.toISOString() : null,
        } satisfies ShopQuestionAdminAnswer)
      : null,
  }))
  return { questions, total, page: resolvedPage, pageSize }
}
