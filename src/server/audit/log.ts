import { getDb } from '../auth/mongo'
import { toRole } from '../auth/roles'

/**
 * Append-only audit records for sensitive changes.
 *
 * The collection stores the acting account id and role, a fixed action name,
 * the target's type and opaque id, and a small allowlisted metadata object.
 * It never stores email addresses, free text, documents, payment details or
 * credentials. Metadata keys that look sensitive are dropped before the insert,
 * so a future caller cannot leak a value by passing an extra field.
 *
 * Writes are best effort: the sensitive change has already happened by the
 * time an action records it, so a transient audit failure must not turn a
 * completed refund or stock change into an error. The failure is logged with
 * the action name and error name only.
 */

export const AUDIT_COLLECTION = 'audit_logs'

export const AUDIT_ACTIONS = [
  'account.delete',
  'account.password.set',
  'profile.update',
  'profile.delete',
  'support.ticket.create',
  'shop.order.fulfillment',
  'shop.order.refund',
  'shop.order.receipt',
  'shop.order.cancellation',
  'shop.review.hide',
  'shop.review.unhide',
  'shop.review.delete',
  'shop.question.answer',
  'shop.question.hide',
  'shop.question.unhide',
  'shop.question.delete',
  'shop.stock.add',
  'shop.stock.remove',
  'shop.discount.create',
  'shop.discount.delete',
  'shop.discount.set_active',
  'shop.shipping.create',
  'shop.shipping.update',
  'shop.shipping.set_active',
  'shop.shipping.delete',
  'shop.product.create',
  'shop.product.update',
  'shop.product.set_active',
  'shop.product.set_deleted',
  'shop.subscribers.broadcast',
  'shop.marketing.broadcast',
  'crm.case.create',
  'crm.case.accept',
  'crm.case.stage',
  'crm.case.next_action',
  'crm.case.assign',
  'crm.case.share',
  'crm.case.unshare',
  'crm.case.revoke',
  'crm.case.note',
  'crm.pipeline.update',
  'crm.task.create',
  'crm.task.update',
  'crm.task.complete',
  'crm.task.delete',
  'crm.task_template.update',
  'crm.task_template.apply',
  'crm.document.request',
  'crm.document.review',
  'crm.document.upload',
  'crm.document.file_delete',
  'crm.document.delete',
  'document_library.update',
  'crm.bank_letter.create',
  'crm.bank_letter.update',
  'crm.bank_letter.approve',
  'crm.bank_letter.delete',
  'crm.bank_letter.export',
  'crm.submission.record',
  'crm.submission.delete',
  'partner.create',
  'partner.update',
  'partner.delete',
  'partner.referral.create',
  'partner.referral.update',
  'partner.referral.withdraw',
  'alerts.subscription.subscribe',
  'alerts.subscription.unsubscribe',
  'alerts.preferences.update',
  'alerts.mortgage_reminder.unsubscribe',
  'crm.survey.create',
  'crm.survey.update',
  'crm.survey.delete',
  'crm.survey.response.submit',
  'crm.report.export',
  'api.credential.create',
  'api.credential.rotate',
  'api.credential.revoke',
] as const

export type AuditAction = (typeof AUDIT_ACTIONS)[number]

export type AuditMetadataValue = string | number | boolean | null
export type AuditMetadata = Record<string, AuditMetadataValue>

export interface AuditRecordInput {
  actorId: string | null
  actorRole: string | null
  action: AuditAction
  targetType: string
  targetId: string
  metadata?: AuditMetadata
}

export interface AuditRecordDoc {
  actorId: string | null
  actorRole: string | null
  action: AuditAction
  targetType: string
  targetId: string
  metadata: AuditMetadata
  createdAt: Date
}

const SENSITIVE_KEY = /(email|mail|password|passcode|token|secret|address|phone|body|note|message|filename|file|card|iban|account|subject|reason|text)/i
const MAX_METADATA_KEYS = 12
const MAX_VALUE_LENGTH = 120

/** Drops sensitive or non-scalar fields and caps string lengths. */
export function sanitizeAuditMetadata(input: unknown): AuditMetadata {
  if (typeof input !== 'object' || input === null) return {}
  const clean: AuditMetadata = {}
  let kept = 0
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (kept >= MAX_METADATA_KEYS) break
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(key)) continue
    if (SENSITIVE_KEY.test(key)) continue
    if (typeof value === 'string') {
      clean[key] = value.slice(0, MAX_VALUE_LENGTH)
      kept += 1
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      clean[key] = value
      kept += 1
    } else if (typeof value === 'boolean' || value === null) {
      clean[key] = value
      kept += 1
    }
  }
  return clean
}

/** Normalizes a session user into the actor fields kept on audit records. */
export function auditActor(
  user: { id?: string | null; role?: unknown } | null | undefined,
): { actorId: string | null; actorRole: string | null } {
  if (!user) return { actorId: null, actorRole: null }
  return {
    actorId: typeof user.id === 'string' && user.id.length > 0 ? user.id : null,
    actorRole: toRole(user.role),
  }
}

let indexesEnsured: Promise<void> | null = null

function ensureIndexes(): Promise<void> {
  if (!indexesEnsured) {
    indexesEnsured = getDb()
      .then((db) =>
        db.collection<AuditRecordDoc>(AUDIT_COLLECTION).createIndexes([
          { key: { createdAt: -1 } },
          { key: { actorId: 1, createdAt: -1 } },
          { key: { targetType: 1, targetId: 1, createdAt: -1 } },
        ]),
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
 * Stores one audit record. Never throws: a failure is logged as the action
 * name and error name only, then swallowed.
 */
export async function recordAuditEvent(input: AuditRecordInput): Promise<void> {
  try {
    await ensureIndexes()
    const db = await getDb()
    await db.collection<AuditRecordDoc>(AUDIT_COLLECTION).insertOne({
      actorId: input.actorId || null,
      actorRole: input.actorRole ? toRole(input.actorRole) : null,
      action: input.action,
      targetType: input.targetType.slice(0, 60),
      targetId: input.targetId.slice(0, 200),
      metadata: sanitizeAuditMetadata(input.metadata),
      createdAt: new Date(),
    })
  } catch (error) {
    console.error(
      `[audit] write failed for ${input.action}: ${error instanceof Error ? error.name : 'unknown error'}`,
    )
  }
}
