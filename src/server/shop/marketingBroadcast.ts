import { randomUUID } from 'node:crypto'
import type { ObjectId } from 'mongodb'
import { siteOrigin } from '@/config/siteUrl'
import { canSendMail } from '../mail/config'
import { sendMail, type MailTransport } from '../mail/client'
import { buildMarketingBroadcastEmail } from '../mail/shopMarketing'
import { shopPath } from './origin'
import {
  claimMarketingRecipients,
  markMarketingBroadcastSent,
  releaseMarketingClaim,
} from './marketing'
import type { BroadcastImage, BroadcastSummary } from './priceBroadcast'

/**
 * Sends one manual marketing message from the admin to every active marketing
 * consent row.
 *
 * Only rows with active marketing consent are claimed; price-alert rows are
 * never read here. The list is sent in batches, each mail carries that row's
 * own withdrawal link, and a run has a key, so a retried run cannot mail the
 * same address twice. A failed send is released and stays due. Mail is
 * optional: with no API key nothing is sent and the summary is empty.
 */

export interface MarketingBroadcastOptions {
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

export async function sendMarketingBroadcast(
  subject: string,
  message: string,
  options: MarketingBroadcastOptions = {},
): Promise<BroadcastSummary> {
  const summary: BroadcastSummary = { claimed: 0, sent: 0, failed: 0 }
  if (!canSendMail()) return summary
  if (subject.trim().length === 0 || message.trim().length === 0) return summary

  const now = options.now ?? Date.now()
  const origin = (options.origin ?? siteOrigin()).replace(/\/+$/, '')
  const broadcastKey = options.key ?? `marketing:${randomUUID()}`
  const batch = options.limit ?? 50
  const maxRecipients = options.maxRecipients ?? 500
  const tried: ObjectId[] = []

  while (tried.length < maxRecipients) {
    const claimed = await claimMarketingRecipients(broadcastKey, now, batch, [...tried])
    if (claimed.length === 0) break
    summary.claimed += claimed.length

    for (const consent of claimed) {
      tried.push(consent._id)
      const content = buildMarketingBroadcastEmail({
        locale: consent.locale,
        subject,
        message,
        shopUrl: `${origin}${shopPath(consent.locale, '/shop')}`,
        unsubscribeUrl: `${origin}/api/shop/marketing/unsubscribe?token=${encodeURIComponent(consent.unsubscribeToken)}`,
        hasImage: options.image !== undefined,
      })

      try {
        await sendMail(
          {
            to: consent.email,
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
        await markMarketingBroadcastSent(consent._id, broadcastKey, now)
        summary.sent += 1
      } catch {
        await releaseMarketingClaim(consent._id, now)
        summary.failed += 1
      }
    }
  }

  return summary
}
