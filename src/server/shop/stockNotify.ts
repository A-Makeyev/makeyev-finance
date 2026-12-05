import { findShopDesign } from '@/features/shop/product'
import { getStorefrontDesign } from './products'
import { siteOrigin } from '@/config/siteUrl'
import { canSendMail } from '../mail/config'
import { sendMail, type MailTransport } from '../mail/client'
import { buildStockBackEmail } from '../mail/shopStock'
import { getStockSnapshot } from './stock'
import { shopPath } from './origin'
import {
  claimStockNotifications,
  listWaitingStockNotificationSizes,
  markStockNotificationSent,
  releaseStockNotificationClaim,
  retireStockNotification,
} from './stockNotifications'
import type { ShopSize } from '@/features/shop/product'

/**
 * Sends the back-in-stock mail to confirmed watchers of one size.
 *
 * Called after a restock. Mail is optional: with no API key this is a no-op,
 * so an admin restock never depends on the mailer. Each claimed row is sent
 * once and then marked notified; a failed send returns to the waiting pool for
 * the next restock. Rows whose design no longer exists are retired.
 */

export interface StockNotifyOptions {
  transport?: MailTransport
  now?: number
  /** Test override; defaults to the configured public origin. */
  origin?: string
  limit?: number
}

export interface StockNotifySummary {
  claimed: number
  sent: number
  failed: number
}

export async function notifyStockWatchers(
  size: ShopSize,
  options: StockNotifyOptions = {},
): Promise<StockNotifySummary> {
  const summary: StockNotifySummary = { claimed: 0, sent: 0, failed: 0 }
  if (!canSendMail()) return summary

  const now = options.now ?? Date.now()
  const origin = (options.origin ?? siteOrigin()).replace(/\/+$/, '')
  const claimed = await claimStockNotifications(size, now, options.limit ?? 50)
  summary.claimed = claimed.length

  for (const watcher of claimed) {
    const design =
      findShopDesign(watcher.productId) ?? (await getStorefrontDesign(watcher.productId))
    if (!design) {
      await retireStockNotification(watcher._id, now)
      continue
    }

    const content = buildStockBackEmail({
      locale: watcher.locale,
      designName: design.name,
      size: watcher.size,
      productUrl: `${origin}${shopPath(watcher.locale, `/shop/products/${design.slug}`)}`,
      unsubscribeUrl: `${origin}/api/shop/stock-notifications/unsubscribe?token=${encodeURIComponent(watcher.unsubscribeToken)}`,
    })

    try {
      await sendMail(
        {
          to: watcher.email,
          subject: content.subject,
          html: content.html,
          text: content.text,
        },
        options.transport,
      )
      await markStockNotificationSent(watcher._id, now)
      summary.sent += 1
    } catch {
      await releaseStockNotificationClaim(watcher._id, now)
      summary.failed += 1
    }
  }

  return summary
}

export interface StockSweepSummary extends StockNotifySummary {
  sizes: number
}

/**
 * Sends alerts for any confirmed watcher whose size has stock again.
 *
 * Admin restocks notify immediately. This sweep is the safety net for stock
 * returned by a cancelled or expired hold, and it retries a failed send. It is
 * called from the hourly cron rather than from a page read, so browsing the
 * shop never sends mail. Sizes with no stock are skipped; the snapshot also
 * runs the existing expired-hold release before stock is checked.
 */
export async function notifyWaitingStockWatchers(
  options: StockNotifyOptions = {},
): Promise<StockSweepSummary> {
  const summary: StockSweepSummary = { sizes: 0, claimed: 0, sent: 0, failed: 0 }
  if (!canSendMail()) return summary

  const stock = await getStockSnapshot().catch(() => null)
  if (!stock) return summary

  const sizes = await listWaitingStockNotificationSizes(options.now ?? Date.now())
  summary.sizes = sizes.length
  // Bound the whole cron run, not each size: a busy size must not make the
  // hourly job exceed its request timeout. The rest waits for the next run.
  const budget = Math.min(50, Math.max(1, options.limit ?? 50))
  for (const size of sizes) {
    if (stock[size] <= 0 || summary.claimed >= budget) continue
    const result = await notifyStockWatchers(size, {
      ...options,
      limit: budget - summary.claimed,
    })
    summary.claimed += result.claimed
    summary.sent += result.sent
    summary.failed += result.failed
  }
  return summary
}
