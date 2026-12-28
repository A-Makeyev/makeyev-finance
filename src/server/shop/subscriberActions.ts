'use server'

import { revalidatePath } from 'next/cache'
import {
  EMPTY_SUBSCRIBER_ACTION_STATE,
  SUBSCRIBER_MESSAGE_MAX,
  SUBSCRIBER_SUBJECT_MAX,
  type SubscriberActionState,
} from '@/features/shop/subscriberForm'
import { requireAdminSession } from '../auth/admin'
import { auditActor, recordAuditEvent } from '../audit/log'
import { canSendMail } from '../mail/config'
import { getMarketingConsentCounts } from './marketing'
import { sendMarketingBroadcast } from './marketingBroadcast'

/**
 * Emails one manual marketing message to every address with active marketing
 * consent.
 *
 * Reachable by anyone on the internet, so it authorizes the session itself and
 * validates both fields. Only active marketing consent rows are read by the
 * sender; price-alert rows are never used, and every mail carries that
 * address's own withdrawal link plus the advertisement label required by
 * section 30A. The message is plain text written by the admin; no HTML is
 * accepted. An optional PNG/JPEG image is attached and shown inline, with its
 * type and size checked here rather than in the browser.
 */
export async function sendSubscribersEmailAction(
  _previous: SubscriberActionState,
  formData: FormData,
): Promise<SubscriberActionState> {
  const access = await requireAdminSession()
  if (!access.ok) return { ...EMPTY_SUBSCRIBER_ACTION_STATE, message: 'forbidden' }

  const subject = text(formData.get('subject')).trim()
  const message = text(formData.get('message')).trim()
  if (subject.length < 2 || subject.length > SUBSCRIBER_SUBJECT_MAX) {
    return { ...EMPTY_SUBSCRIBER_ACTION_STATE, message: 'invalid_subject' }
  }
  if (message.length < 5 || message.length > SUBSCRIBER_MESSAGE_MAX) {
    return { ...EMPTY_SUBSCRIBER_ACTION_STATE, message: 'invalid_message' }
  }
  if (formData.get('confirm') !== 'yes') {
    return { ...EMPTY_SUBSCRIBER_ACTION_STATE, message: 'invalid_message' }
  }
  const image = await readImage(formData.get('image'))
  if (image === 'invalid') {
    return { ...EMPTY_SUBSCRIBER_ACTION_STATE, message: 'invalid_image' }
  }
  if (!canSendMail()) return { ...EMPTY_SUBSCRIBER_ACTION_STATE, message: 'unconfigured' }

  const counts = await getMarketingConsentCounts().catch(() => null)
  if (!counts || counts.active === 0) {
    return { ...EMPTY_SUBSCRIBER_ACTION_STATE, message: 'empty' }
  }

  try {
    const result =
      image === null
        ? await sendMarketingBroadcast(subject, message)
        : await sendMarketingBroadcast(subject, message, { image })
    await recordAuditEvent({
      ...auditActor(access.session.user),
      action: 'shop.marketing.broadcast',
      targetType: 'shop_marketing_consents',
      targetId: 'marketing-list',
      metadata: { claimed: result.claimed, sent: result.sent, failed: result.failed },
    })
    revalidatePath('/admin/subscribers')
    revalidatePath('/en/admin/subscribers')
    // Nothing was claimed: either a concurrent send holds every active row or
    // the list changed after the counts were read. That is not a delivery
    // failure, so it gets its own neutral message and no failed counts.
    if (result.claimed === 0) {
      return { ok: true, message: 'busy', sent: 0, failed: 0 }
    }
    if (result.sent === 0) {
      return { ok: false, message: 'failed', sent: 0, failed: result.failed }
    }
    return {
      ok: result.failed === 0,
      message: result.failed === 0 ? 'sent' : 'failed',
      sent: result.sent,
      failed: result.failed,
    }
  } catch {
    return { ...EMPTY_SUBSCRIBER_ACTION_STATE, message: 'failed' }
  }
}

function text(value: FormDataEntryValue | null): string {
  return typeof value === 'string' ? value : ''
}

const IMAGE_TYPES = new Set(['image/png', 'image/jpeg'])
const IMAGE_MAX_BYTES = 5 * 1024 * 1024

/**
 * Reads the optional inline image. Anything that is not a PNG/JPEG within the
 * size cap is rejected rather than silently dropped, so the admin knows the
 * mail did not include the picture they picked.
 */
async function readImage(
  value: FormDataEntryValue | null,
): Promise<{ filename: string; contentType: string; content: string } | null | 'invalid'> {
  if (value === null || typeof value === 'string') return null
  if (!('arrayBuffer' in value)) return null
  if (value.size === 0) return null
  if (!IMAGE_TYPES.has(value.type) || value.size > IMAGE_MAX_BYTES) return 'invalid'
  const bytes = Buffer.from(await value.arrayBuffer())
  return {
    filename: value.name || (value.type === 'image/png' ? 'image.png' : 'image.jpg'),
    contentType: value.type,
    content: bytes.toString('base64'),
  }
}
