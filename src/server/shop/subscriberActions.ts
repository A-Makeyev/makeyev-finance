'use server'

import { revalidatePath } from 'next/cache'
import {
  EMPTY_SUBSCRIBER_ACTION_STATE,
  SUBSCRIBER_MESSAGE_MAX,
  SUBSCRIBER_SUBJECT_MAX,
  type SubscriberActionState,
} from '@/features/shop/subscriberForm'
import { requireAdminSession } from '../auth/admin'
import { canSendMail } from '../mail/config'
import { getPriceSubscriberCounts } from './priceAlerts'
import { sendPriceBroadcast } from './priceBroadcast'

/**
 * Emails one manual message to every confirmed price-alert subscriber.
 *
 * Reachable by anyone on the internet, so it authorizes the session itself and
 * validates both fields. Only confirmed rows are read by the sender, so a
 * pending or unsubscribed address is never mailed, and every mail carries that
 * address's own unsubscribe link. The message is plain text written by the
 * admin; no HTML is accepted.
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
  if (!canSendMail()) return { ...EMPTY_SUBSCRIBER_ACTION_STATE, message: 'unconfigured' }

  const counts = await getPriceSubscriberCounts().catch(() => null)
  if (!counts || counts.active === 0) {
    return { ...EMPTY_SUBSCRIBER_ACTION_STATE, message: 'empty' }
  }

  try {
    const result = await sendPriceBroadcast(subject, message)
    revalidatePath('/admin/subscribers')
    revalidatePath('/en/admin/subscribers')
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
