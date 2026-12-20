import type { ObjectId } from 'mongodb'
import { findShopDesign } from '@/features/shop/product'
import { getStorefrontDesign } from './products'
import { siteOrigin } from '@/config/siteUrl'
import { canSendMail } from '../mail/config'
import { sendMail, type MailTransport } from '../mail/client'
import { buildPriceDropEmail, buildStockReturnEmail } from '../mail/shopPrice'
import { shopPath } from './origin'
import {
  claimPriceDropRecipients,
  claimStockReturnRecipients,
  markPriceAlertSent,
  markStockAlertSent,
  releasePriceAlertClaim,
} from './priceAlerts'
import type { ShopSize } from '@/features/shop/product'

/**
 * Sends the price-drop mail to every confirmed subscriber.
 *
 * Called after an admin price edit that lowered the effective price. One event
 * is one design and one exact drop, and a subscriber is mailed about that event
 * once, so a repeated save at the same price mails nobody. The list is read in
 * batches, so a long subscriber list does not hold one huge query. Mail is
 * optional: with no API key this is a no-op, so a price edit never depends on
 * the mailer.
 */

export interface PriceNotifyOptions {
  transport?: MailTransport
  now?: number
  /** Test override; defaults to the configured public origin. */
  origin?: string
  /** Rows per claim. */
  limit?: number
  /** Upper bound of recipients per event. */
  maxRecipients?: number
  /** The price before the drop; part of the event key. */
  previousPriceAgorot?: number
  /** Test override for the stock-return event key. */
  stockKey?: string
}

export interface PriceNotifySummary {
  claimed: number
  sent: number
  failed: number
}

export async function notifyPriceWatchers(
  productId: string,
  newPriceAgorot: number,
  options: PriceNotifyOptions = {},
): Promise<PriceNotifySummary> {
  const summary: PriceNotifySummary = { claimed: 0, sent: 0, failed: 0 }
  if (!canSendMail()) return summary
  if (!Number.isInteger(newPriceAgorot) || newPriceAgorot <= 0) return summary

  const design =
    findShopDesign(productId) ?? (await getStorefrontDesign(productId))
  if (!design) return summary

  const now = options.now ?? Date.now()
  const origin = (options.origin ?? siteOrigin()).replace(/\/+$/, '')
  // Without the price before the edit there is no drop to describe.
  if (options.previousPriceAgorot === undefined) return summary
  const previous = Math.round(options.previousPriceAgorot)
  if (previous <= newPriceAgorot) return summary
  const dropKey = `${productId}:${previous}:${newPriceAgorot}`
  const batch = options.limit ?? 50
  const maxRecipients = options.maxRecipients ?? 500
  const tried: ObjectId[] = []

  while (tried.length < maxRecipients) {
    const claimed = await claimPriceDropRecipients(dropKey, now, batch, [...tried])
    if (claimed.length === 0) break
    summary.claimed += claimed.length

    for (const subscriber of claimed) {
      tried.push(subscriber._id)
      const content = buildPriceDropEmail({
        locale: subscriber.locale,
        designName: design.name,
        oldPriceAgorot: previous,
        newPriceAgorot,
        productUrl: `${origin}${shopPath(subscriber.locale, `/shop/products/${design.slug}`)}`,
        unsubscribeUrl: `${origin}/api/shop/price-alerts/unsubscribe?token=${encodeURIComponent(subscriber.unsubscribeToken)}`,
      })

      try {
        await sendMail(
          {
            to: subscriber.email,
            subject: content.subject,
            html: content.html,
            text: content.text,
          },
          options.transport,
        )
        await markPriceAlertSent(subscriber._id, dropKey, now)
        summary.sent += 1
      } catch {
        await releasePriceAlertClaim(subscriber._id, now)
        summary.failed += 1
      }
    }
  }

  return summary
}

/**
 * Tells every confirmed price-alert subscriber that a size came back into
 * stock. Inventory is shared by every design, so one mail covers the shop and
 * links to the storefront. The event key dedupes a retried send; a failed send
 * is released for the next attempt. Mail is optional like every other alert.
 */
export async function notifyStockReturnWatchers(
  size: ShopSize,
  options: PriceNotifyOptions = {},
): Promise<PriceNotifySummary> {
  const summary: PriceNotifySummary = { claimed: 0, sent: 0, failed: 0 }
  if (!canSendMail()) return summary

  const now = options.now ?? Date.now()
  const origin = (options.origin ?? siteOrigin()).replace(/\/+$/, '')
  const stockKey = options.stockKey ?? `stock:${size}:${now}`
  const batch = options.limit ?? 50
  const maxRecipients = options.maxRecipients ?? 500
  const tried: ObjectId[] = []

  while (tried.length < maxRecipients) {
    const claimed = await claimStockReturnRecipients(stockKey, now, batch, [...tried])
    if (claimed.length === 0) break
    summary.claimed += claimed.length

    for (const subscriber of claimed) {
      tried.push(subscriber._id)
      const content = buildStockReturnEmail({
        locale: subscriber.locale,
        size,
        shopUrl: `${origin}${shopPath(subscriber.locale, '/shop')}`,
        unsubscribeUrl: `${origin}/api/shop/price-alerts/unsubscribe?token=${encodeURIComponent(subscriber.unsubscribeToken)}`,
      })

      try {
        await sendMail(
          {
            to: subscriber.email,
            subject: content.subject,
            html: content.html,
            text: content.text,
          },
          options.transport,
        )
        await markStockAlertSent(subscriber._id, stockKey, now)
        summary.sent += 1
      } catch {
        await releasePriceAlertClaim(subscriber._id, now)
        summary.failed += 1
      }
    }
  }

  return summary
}
