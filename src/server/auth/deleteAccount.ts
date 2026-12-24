import { getDb } from './mongo'
import { deleteDocumentsForCases, deleteDocumentsForClient } from '../crm/documentsRepo'
import { deleteBankLettersForCases, deleteBankLettersForClient } from '../crm/lettersRepo'
import { deleteSurveysForCases, deleteSurveysForClient } from '../crm/surveysRepo'
import { deleteApiIdempotencyForUser } from '../api/idempotencyRepo'

/**
 * What deleting an account removes beyond the user row itself.
 *
 * Better Auth's own delete already removes the user, their sessions and their
 * linked account rows (see `internalAdapter.deleteUser`), and it clears the
 * session cookie. Everything the rest of the app keys by user id is ours to
 * clean up, and this is the whole list of it:
 *
 *  - `saved_mixes`, `saved_comparisons`: private saved work.
 *  - `saved_refinances` and `refinance_documents`: saved refinance plans and
 *    their private uploaded documents.
 *  - `case_notes` and `support_tickets`: private case notes and the account's
 *    own support tickets (the ticket mail already sent is outside our reach).
 *  - `rate_expiry_alerts`: delivery records for the account's rate-expiry
 *    notifications.
 *  - `financial_profiles`: the account's private manual financial profile.
 *  - `shop_addresses` and `shop_wishlists`: saved delivery addresses and the
 *    account's wish list.
 *  - `shop_discount_user_counts`: per-account discount usage counters. The
 *    redemption ledger and orders stay for financial record keeping.
 *  - `shop_review_votes`: the account's signed-in review votes, keyed by
 *    `voterKey: user:<id>` rather than `userId`.
 *  - `advisor_pipelines`: the advisor's configured CRM pipeline stages.
 *  - `advisor_task_templates`: the advisor's own workflow task templates.
 *  - `partner_referrals`: the account's own partner referral requests
 *    (including withdrawn ones with their consent timestamp).
 *  - `insurance_renewal_reminders`: opt-in insurance renewal reminder rows.
 *  - `rate_subscriptions`, `rate_change_deliveries`: the account's opt-in
 *    public rate-change subscriptions and their delivery claims.
 *  - `alert_preferences`: the account's saved-offer expiry alert preference
 *    and unsubscribe token.
 *  - `mortgage_reset_reminders`: the account's opt-in mortgage reset rows.
 *  - `case_document_checklist` and `case_document_files`: private case
 *    checklists and uploaded files. Files for cases removed with the account
 *    and files where the account was the client are deleted; files uploaded by
 *    a deleted advisor on another user's active case stay on that case.
 *  - `case_surveys` and `case_survey_responses`: feedback surveys and answers.
 *    Surveys for cases removed with the account and surveys where the account
 *    was the client are deleted; a survey created by a deleted advisor on
 *    another user's active case stays with the opaque creator id.
 *  - `api_credentials` and `api_idempotency_keys`: scoped API credentials
 *    owned by the account and any cached idempotent API responses for them.
 *    Revoking or deleting the account invalidates its keys on the next request.
 *
 * Advisor CRM cases are removed separately below: a case is removed when the
 * account is the client, the assigned advisor or a collaborator, because each
 * of those roles carries access to the client's shared case. Case notes the
 * account wrote on other clients' cases are removed too.
 *
 * `article_comments` and `shop_reviews` are deliberately NOT on the list. A
 * comment or a verified product review is part of public history, so deleting
 * the account keeps it under the name it was posted with, and the UI shows it
 * as coming from a deleted account (see src/server/comments/repo.ts and
 * src/server/shop/reviews.ts). The comment carries a keyed hash
 * of the author's address, so registering again with that verified address
 * re-attaches those comments and replies to the new account. That is a product
 * decision rather than a technical one: say the word and the alternative
 * (delete the comments too, or blank the name) is a one-line change here plus
 * the marker in the thread.
 *
 * `shop_orders` and `shop_discount_redemptions` are deliberately retained for
 * financial record keeping; `shop_price_subscribers` and
 * `shop_stock_notifications` are email subscriptions with their own opt-in and
 * unsubscribe links, not account-owned rows.
 */
export const ACCOUNT_OWNED_COLLECTIONS = [
  'saved_mixes',
  'saved_comparisons',
  'saved_refinances',
  'refinance_documents',
  'case_notes',
  'support_tickets',
  'rate_expiry_alerts',
  'financial_profiles',
  'shop_addresses',
  'shop_wishlists',
  'shop_discount_user_counts',
  'advisor_pipelines',
  'advisor_task_templates',
  'partner_referrals',
  'insurance_renewal_reminders',
  'rate_subscriptions',
  'rate_change_deliveries',
  'alert_preferences',
  'mortgage_reset_reminders',
  'api_credentials',
] as const

/**
 * Removes every row owned by `userId` in the collections above and reports how
 * many were deleted. Each query is scoped by `userId` (or the user's exact
 * voter key for review votes), so it can never reach another user's data.
 */
export async function purgeUserData(userId: string): Promise<number> {
  if (!userId) return 0
  const db = await getDb()
  let removed = 0
  // Idempotency rows reference credential ids, so clear them first.
  removed += await deleteApiIdempotencyForUser(db, userId)
  for (const name of ACCOUNT_OWNED_COLLECTIONS) {
    const result = await db.collection(name).deleteMany({ userId })
    removed += result.deletedCount ?? 0
  }
  const votes = await db
    .collection('shop_review_votes')
    .deleteMany({ voterKey: `user:${userId}` })
  removed += votes.deletedCount ?? 0
  const caseFilter = {
    $or: [{ clientUserId: userId }, { assignedAdvisorId: userId }, { collaborators: userId }],
  }
  const casesToRemove = await db
    .collection<{ _id: unknown }>('advisor_cases')
    .find(caseFilter, { projection: { _id: 1 } })
    .toArray()
  const removedCaseIds = casesToRemove.map((doc) => String(doc._id))
  const crmCases = await db.collection('advisor_cases').deleteMany(caseFilter)
  removed += crmCases.deletedCount ?? 0
  // Tasks die with their case, and tasks where the deleted account was the client.
  const taskFilter =
    removedCaseIds.length > 0
      ? { $or: [{ caseId: { $in: removedCaseIds } }, { clientUserId: userId }] }
      : { clientUserId: userId }
  const crmTasks = await db.collection('advisor_tasks').deleteMany(taskFilter)
  removed += crmTasks.deletedCount ?? 0
  removed += await deleteDocumentsForCases(db, removedCaseIds)
  removed += await deleteDocumentsForClient(db, userId)
  removed += await deleteBankLettersForCases(db, removedCaseIds)
  removed += await deleteBankLettersForClient(db, userId)
  removed += await deleteSurveysForCases(db, removedCaseIds)
  removed += await deleteSurveysForClient(db, userId)
  // Tasks the deleted advisor owned on another user's active case stay on the
  // case, unassigned, with any pending reminder cancelled so no mail is queued.
  const ownedTasks = await db.collection('advisor_tasks').updateMany(
    { ownerId: userId },
    { $set: { ownerId: null, reminderState: 'cancelled', reminderClaimedAt: null } },
  )
  removed += ownedTasks.modifiedCount ?? 0
  const authoredNotes = await db.collection('case_notes').deleteMany({ authorId: userId })
  removed += authoredNotes.deletedCount ?? 0
  return removed
}
