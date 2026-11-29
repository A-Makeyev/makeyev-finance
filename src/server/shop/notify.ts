import type { MailTransport } from '../mail/client'
import { sendMail } from '../mail/client'
import { canSendMail } from '../mail/config'
import { buildShippedEmail } from '../mail/shopOrder'
import { findShopDesign } from '@/features/shop/product'
import { findShopOrderByReference, markShopOrderShippedNotified } from './repo'

/**
 * Emails the buyer once when a paid order is marked shipped.
 *
 * The order document is the gate: only a paid, currently-shipped order with an
 * address-like buyer email is notified, and `shippedNotifiedAt` makes a retried
 * save or a repeated action a no-op. A mail failure never undoes the status
 * change the admin made; it is logged by the mail client and reported as
 * skipped, leaving the notification unmarked so a later save can retry it.
 */

export type ShippedNotificationResult = 'sent' | 'skipped' | 'not_found'

/** Conservative, matching the app's other "looks like an address" checks. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function notifyShippedOrder(
  referenceId: string,
  transport?: MailTransport,
): Promise<ShippedNotificationResult> {
  const order = await findShopOrderByReference(referenceId)
  if (!order || order.status !== 'paid') return 'not_found'
  if (order.shippedNotifiedAt) return 'skipped'
  if (order.fulfillmentStatus !== 'shipped') return 'skipped'

  const to = order.buyerEmail?.trim()
  if (!to || !EMAIL_PATTERN.test(to)) return 'skipped'
  if (!canSendMail()) {
    console.warn('[shop] shipping notification skipped: mail is not configured')
    return 'skipped'
  }

  const content = buildShippedEmail({
    locale: order.locale === 'en' ? 'en' : 'he',
    referenceId: order.referenceId,
    items: order.items.map((item) => ({
      name: findShopDesign(item.productId)?.name ?? item.productId,
      size: item.size,
      quantity: item.quantity,
    })),
    carrier: order.carrier ?? null,
    trackingNumber: order.trackingNumber ?? null,
  })

  try {
    await sendMail({ to, ...content }, transport)
  } catch {
    // sendMail already logged a short, secret-free code.
    return 'skipped'
  }

  await markShopOrderShippedNotified(order.referenceId)
  return 'sent'
}
