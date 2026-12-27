import { SITE } from '@/config/siteConfig'
import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { marketingSubject } from '@/features/shop/marketingConsent'
import { escapeHtml, headerSafe } from './html'

/**
 * The two marketing consent mails: the confirmation mail and the broadcast.
 *
 * Only confirmed addresses receive the broadcast. Under section 30A of the
 * Communications Law (Telecommunications and Broadcasting), 5742-1982, every
 * advertising mail carries the word "advertisement" in the subject line and at
 * the start of the message, names the advertiser with contact details, and
 * offers a simple and free way to refuse. Copy lives in the normal language
 * files; every dynamic value, including the URLs, is escaped for its context.
 * The draft copy still requires a lawyer review before real sends.
 */

export interface MarketingEmailContent {
  subject: string
  html: string
  text: string
}

export interface MarketingConfirmEmailParams {
  locale: 'he' | 'en'
  confirmUrl: string
  unsubscribeUrl: string
}

export interface MarketingBroadcastEmailParams {
  locale: 'he' | 'en'
  /** Written by the admin; the advertisement label is added to it. */
  subject: string
  /** Written by the admin; blank lines separate paragraphs. */
  message: string
  shopUrl: string
  unsubscribeUrl: string
  /** When set, the body shows the inline image the admin attached. */
  hasImage?: boolean
}

function interpolate(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{{${key}}}`, value),
    template,
  )
}

export function buildMarketingConfirmEmail(
  params: MarketingConfirmEmailParams,
): MarketingEmailContent {
  const shop = params.locale === 'en' ? en.translation.shop : he.translation.shop
  const copy = shop.email.marketingConfirm
  const confirmUrl = escapeHtml(params.confirmUrl)
  const unsubscribe = escapeHtml(params.unsubscribeUrl)
  const direction = params.locale === 'en' ? 'ltr' : 'rtl'

  const html = [
    `<div dir="${direction}" style="margin: 0; padding: 24px 12px; background-color: #F5F2EC;">`,
    '<div style="max-width: 560px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #E4DED3; border-radius: 14px; padding: 28px 24px; font-family: Arial, sans-serif; color: #18293C;">',
    `<h1 style="font-size: 22px; line-height: 1.35; margin: 0 0 16px;">${escapeHtml(copy.heading)}</h1>`,
    `<p style="margin: 0 0 20px; line-height: 1.6;">${escapeHtml(copy.intro)}</p>`,
    `<p style="margin: 0 0 8px;"><a href="${confirmUrl}" style="display: inline-block; background-color: #18293C; color: #FFFFFF; text-decoration: none; padding: 11px 22px; border-radius: 999px; font-weight: 600;">${escapeHtml(copy.confirmLabel)}</a></p>`,
    `<p style="margin: 0 0 24px; font-size: 13px; color: #555555;">${escapeHtml(copy.confirmHint)}</p>`,
    '<hr style="border: 0; border-top: 1px solid #E4DED3; margin: 24px 0;" />',
    `<p style="margin: 0 0 4px; font-size: 13px;"><a href="${unsubscribe}" style="color: #555555;">${escapeHtml(copy.unsubscribeLabel)}</a></p>`,
    `<p style="margin: 0; font-size: 12px; color: #777777;">${escapeHtml(copy.unsubscribeHint)}</p>`,
    '</div>',
    '</div>',
  ].join('')

  const text = [
    copy.heading,
    '',
    copy.intro,
    '',
    `${copy.confirmLabel}: ${params.confirmUrl}`,
    copy.confirmHint,
    '',
    `${copy.unsubscribeLabel}: ${params.unsubscribeUrl}`,
    copy.unsubscribeHint,
  ].join('\n')

  return { subject: headerSafe(copy.subject), html, text }
}

export function buildMarketingBroadcastEmail(
  params: MarketingBroadcastEmailParams,
): MarketingEmailContent {
  const shop = params.locale === 'en' ? en.translation.shop : he.translation.shop
  const copy = shop.email.marketingBroadcast
  const direction = params.locale === 'en' ? 'ltr' : 'rtl'
  const label = copy.advertisementLabel
  const subject = headerSafe(marketingSubject(params.subject, label))
  const paragraphs = params.message
    .trim()
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0)
  const shopUrl = escapeHtml(params.shopUrl)
  const unsubscribe = escapeHtml(params.unsubscribeUrl)
  const senderLine = interpolate(copy.senderLine, {
    name: SITE.name,
    email: SITE.emailMain,
    phone: SITE.phoneDisplay,
    address: SITE.address,
  })

  const htmlParagraphs = paragraphs
    .map(
      (paragraph) =>
        `<p style="margin: 0 0 16px;">${escapeHtml(paragraph).replace(/\n/g, '<br />')}</p>`,
    )
    .join('')
  const image = params.hasImage
    ? '<img src="cid:broadcast-image" alt="" width="560" style="display: block; width: 100%; max-width: 560px; height: auto; border-radius: 10px; margin: 0 0 20px;" />'
    : ''

  const html = [
    `<div dir="${direction}" style="margin: 0; padding: 24px 12px; background-color: #F5F2EC;">`,
    '<div style="max-width: 560px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #E4DED3; border-radius: 14px; padding: 28px 24px; font-family: Arial, sans-serif; color: #18293C;">',
    image,
    `<p style="margin: 0 0 12px; font-size: 13px; font-weight: 700; letter-spacing: 0.04em; color: #555555;">${escapeHtml(label)}</p>`,
    `<h1 style="font-size: 22px; line-height: 1.35; margin: 0 0 16px;">${escapeHtml(params.subject.trim())}</h1>`,
    htmlParagraphs,
    `<p style="margin: 4px 0 8px;"><a href="${shopUrl}" style="color: #18293C; font-weight: 600;">${escapeHtml(copy.shopLabel)}</a></p>`,
    `<p style="margin: 0 0 16px; font-size: 13px; color: #555555;">${escapeHtml(copy.hint)}</p>`,
    `<p style="margin: 0 0 24px; font-size: 12px; color: #777777;">${escapeHtml(senderLine)}</p>`,
    '<hr style="border: 0; border-top: 1px solid #E4DED3; margin: 24px 0;" />',
    `<p style="margin: 0 0 4px; font-size: 13px;"><a href="${unsubscribe}" style="color: #555555;">${escapeHtml(copy.unsubscribeLabel)}</a></p>`,
    `<p style="margin: 0; font-size: 12px; color: #777777;">${escapeHtml(copy.unsubscribeHint)}</p>`,
    '</div>',
    '</div>',
  ].join('')

  const text = [
    label,
    '',
    params.subject.trim(),
    '',
    params.message.trim(),
    '',
    `${copy.shopLabel}: ${params.shopUrl}`,
    copy.hint,
    senderLine,
    '',
    `${copy.unsubscribeLabel}: ${params.unsubscribeUrl}`,
    copy.unsubscribeHint,
  ].join('\n')

  return { subject, html, text }
}
