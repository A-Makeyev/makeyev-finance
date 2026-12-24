import { siteOrigin } from '@/config/siteUrl'
import type { MailTransport } from '../mail/client'
import { sendMail } from '../mail/client'
import { canSendMail } from '../mail/config'
import { buildCancellationEmail } from '../mail/shopCancellation'
import { buildReceiptEmail } from '../mail/shopReceipt'
import { buildShippedEmail } from '../mail/shopOrder'
import { getProductDoc } from './products'
import {
  findShopOrderByReference,
  markShopOrderReceiptNotified,
  markShopOrderShippedNotified,
} from './repo'

/**
 * Buyer emails, sent from the order document rather than from a browser action.
 *
 * The order document is the gate: only a paid order with an address-like buyer
 * email is notified, and the `shippedNotifiedAt` / `receiptNotifiedAt` stamps
 * make a retried save, a repeated action or a webhook racing the browser return
 * a no-op. A mail failure never undoes the payment or the status change; it is
 * logged by the mail client and reported as skipped, leaving the stamp unset so
 * a later attempt can retry it.
 */

export type ShippedNotificationResult = 'sent' | 'skipped' | 'not_found'
export type PaidNotificationResult = 'sent' | 'skipped' | 'not_found'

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
    items: await Promise.all(
      order.items.map(async (item) => ({
        name: item.name ?? (await getProductDoc(item.productId))?.name ?? item.productId,
        size: item.size,
        quantity: item.quantity,
      })),
    ),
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

/**
 * Emails the buyer once when the order is paid.
 *
 * Called from settlement, so it must never turn a paid order back into an
 * unpaid one: every failure is reported, not thrown. The stamp is written only
 * after the provider accepted the message, so the webhook and the browser
 * return cannot both email the same order.
 */
export async function notifyPaidOrder(
  referenceId: string,
  transport?: MailTransport,
): Promise<PaidNotificationResult> {
  const order = await findShopOrderByReference(referenceId)
  if (!order || order.status !== 'paid') return 'not_found'
  if (order.receiptNotifiedAt) return 'skipped'

  const to = order.buyerEmail?.trim()
  if (!to || !EMAIL_PATTERN.test(to)) return 'skipped'
  if (!canSendMail()) {
    console.warn('[shop] payment receipt skipped: mail is not configured')
    return 'skipped'
  }

  const locale = order.locale === 'en' ? 'en' : 'he'
  const content = buildReceiptEmail({
    locale,
    referenceId: order.referenceId,
    items: await Promise.all(
      order.items.map(async (item) => ({
        name: item.name ?? (await getProductDoc(item.productId))?.name ?? item.productId,
        size: item.size,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
    ),
    shipping: order.shipping,
    discount: order.discount?.amount ?? 0,
    discountCode: order.discount?.code ?? null,
    total: order.total,
    cancelUrl: `${siteOrigin()}/${locale === 'en' ? 'en/' : ''}shop/cancellation`,
  })

  try {
    await sendMail({ to, ...content }, transport)
  } catch {
    // sendMail already logged a short, secret-free code.
    return 'skipped'
  }

  await markShopOrderReceiptNotified(order.referenceId)
  return 'sent'
}

/**
 * Emails the buyer a confirmation that an online cancellation notice was
 * received. Called after the notice is stored on the order; a missing mail
 * setup or provider failure is reported, never thrown, and the notice stays
 * recorded. The buyer address comes from the paid order, never the form.
 */
export async function notifyCancellationReceived(
  referenceId: string,
  receivedAt: Date,
  transport?: MailTransport,
): Promise<PaidNotificationResult> {
  const order = await findShopOrderByReference(referenceId)
  if (!order || order.status !== 'paid') return 'not_found'

  const to = order.buyerEmail?.trim()
  if (!to || !EMAIL_PATTERN.test(to)) return 'skipped'
  if (!canSendMail()) {
    console.warn('[shop] cancellation confirmation skipped: mail is not configured')
    return 'skipped'
  }

  const content = buildCancellationEmail({
    locale: order.locale === 'en' ? 'en' : 'he',
    referenceId: order.referenceId,
    receivedAt,
  })

  try {
    await sendMail({ to, ...content }, transport)
  } catch {
    // sendMail already logged a short, secret-free code.
    return 'skipped'
  }

  return 'sent'
}
