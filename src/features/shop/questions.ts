/**
 * Shared product-question shapes and pure rules.
 *
 * Kept in the feature layer so both the server repository and the client
 * components can import it without pulling a server module into the browser.
 */

export const SHOP_QUESTION_MAX_BODY = 600
export const SHOP_QUESTION_MAX_ANSWER = 1000
/** Longest free-text search the admin questions list accepts. */
export const MAX_ADMIN_QUESTION_QUERY_LENGTH = 100

export const SHOP_QUESTION_STATUSES = ['published', 'hidden', 'deleted'] as const

export type ShopQuestionStatus = (typeof SHOP_QUESTION_STATUSES)[number]

export function isShopQuestionStatus(value: unknown): value is ShopQuestionStatus {
  return (
    typeof value === 'string' &&
    (SHOP_QUESTION_STATUSES as readonly string[]).includes(value)
  )
}

/** The store's single reply. Admin-only fields stay in the admin list. */
export interface ShopQuestionAnswerView {
  body: string
  answeredAt: string
  editedAt: string | null
}

/** The public question shape. No email, order reference, address or IP. */
export interface ShopQuestionView {
  id: string
  userName: string
  userImage: string | null
  /** The author's account is gone; the name is the one they posted under. */
  authorDeleted: boolean
  body: string
  /** ISO dates, because this object crosses the route boundary. */
  createdAt: string
  editedAt: string | null
  /** Hidden from the storefront by a moderator. Only the owner/admin sees it. */
  hidden: boolean
  /** The caller asked this question. */
  mine: boolean
  answer: ShopQuestionAnswerView | null
}

export interface ShopQuestionsPayload {
  questions: ShopQuestionView[]
  signedIn: boolean
}

/**
 * Pure: a question counts toward the one-open rule only while it is published
 * and has no store reply.
 */
export function canQuestionOpen(status: ShopQuestionStatus, hasAnswer: boolean): boolean {
  return status === 'published' && !hasAnswer
}

/** Counts for the admin inbox. No state is stored for the inbox itself. */
export interface ShopInboxCounts {
  unansweredQuestions: number
  stalePaidOrders: number
  cancellationNotices: number
  missingReceipts: number
}

export const EMPTY_SHOP_INBOX_COUNTS: ShopInboxCounts = {
  unansweredQuestions: 0,
  stalePaidOrders: 0,
  cancellationNotices: 0,
  missingReceipts: 0,
}
