import { randomUUID } from 'node:crypto'
import type { ObjectId } from 'mongodb'
import { siteOrigin } from '@/config/siteUrl'
import { canSendMail } from '../mail/config'
import { sendMail, type MailTransport } from '../mail/client'
import { buildBroadcastEmail } from '../mail/shopPrice'
import { shopPath } from './origin'
import {
  claimBroadcastRecipients,
  markBroadcastSent,
  releasePriceAlertClaim,
} from './priceAlerts'

/**
 * Sends one manual message from the admin to every confirmed subscriber.
 *
 * Only confirmed rows are read, the list is sent in batches, and each mail
 * carries that subscriber's own unsubscribe link. A run has a key, so a retried
 * run cannot mail the same address twice; a failed send is released and stays
 * due. Mail is optional: with no API key nothing is sent and the summary is
 * empty.
 */

export interface BroadcastImage {
  filename: string
  contentType: string
  /** Base64, without a data: prefix. */
  content: string
}

export interface BroadcastOptions {
  transport?: MailTransport
  now?: number
  origin?: string
  limit?: number
  maxRecipients?: number
  /** Optional image shown inline and attached to every message. */
  image?: BroadcastImage
  /** Test override; one random key per send otherwise. */
  key?: string
}

export interface BroadcastSummary {
  claimed: number
  sent: number
  failed: number
}

export async function sendPriceBroadcast(
  subject: string,
  message: string,
  options: BroadcastOptions = {},
): Promise<BroadcastSummary> {
  const summary: BroadcastSummary = { claimed: 0, sent: 0, failed: 0 }
  if (!canSendMail()) return summary
  if (subject.trim().length === 0 || message.trim().length === 0) return summary

  const now = options.now ?? Date.now()
  const origin = (options.origin ?? siteOrigin()).replace(/\/+$/, '')
  const broadcastKey = options.key ?? `broadcast:${randomUUID()}`
  const batch = options.limit ?? 50
  const maxRecipients = options.maxRecipients ?? 500
  const tried: ObjectId[] = []

  while (tried.length < maxRecipients) {
    const claimed = await claimBroadcastRecipients(broadcastKey, now, batch, [...tried])
    if (claimed.length === 0) break
    summary.claimed += claimed.length

    for (const subscriber of claimed) {
      tried.push(subscriber._id)
      const content = buildBroadcastEmail({
        locale: subscriber.locale,
        subject,
        message,
        shopUrl: `${origin}${shopPath(subscriber.locale, '/shop')}`,
        unsubscribeUrl: `${origin}/api/shop/price-alerts/unsubscribe?token=${encodeURIComponent(subscriber.unsubscribeToken)}`,
        hasImage: options.image !== undefined,
      })

      try {
        await sendMail(
          {
            to: subscriber.email,
            subject: content.subject,
            html: content.html,
            text: content.text,
            ...(options.image
              ? {
                  attachments: [
                    {
                      filename: options.image.filename,
                      content: options.image.content,
                      contentType: options.image.contentType,
                      contentId: 'broadcast-image',
                    },
                  ],
                }
              : {}),
          },
          options.transport,
        )
        await markBroadcastSent(subscriber._id, broadcastKey, now)
        summary.sent += 1
      } catch {
        await releasePriceAlertClaim(subscriber._id, now)
        summary.failed += 1
      }
    }
  }

  return summary
}
