import { SITE } from '@/config/siteConfig'
import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { marketingSubject } from '@/features/shop/marketingConsent'
import { escapeHtml, headerSafe } from './html'
import {
  MAIL_THEME,
  mailButton,
  mailDirection,
  mailHeading,
  mailLink,
  mailRule,
  renderMailShell,
} from './theme'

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

  const html = renderMailShell({
    lang: params.locale,
    dir: mailDirection(params.locale),
    title: copy.heading,
    content: [
      mailHeading(copy.heading),
      `<p style="margin:0 0 20px;font-size:15px;line-height:1.65;">${escapeHtml(copy.intro)}</p>`,
      `<p style="margin:0 0 8px;">${mailButton(params.confirmUrl, copy.confirmLabel)}</p>`,
      `<p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};">${escapeHtml(copy.confirmHint)}</p>`,
      mailRule(),
      `<p style="margin:0 0 4px;font-size:13px;">${mailLink(params.unsubscribeUrl, copy.unsubscribeLabel, { muted: true })}</p>`,
      `<p style="margin:0;font-size:12px;line-height:1.5;color:${MAIL_THEME.subtle};">${escapeHtml(copy.unsubscribeHint)}</p>`,
    ].join(''),
  })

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
  const label = copy.advertisementLabel
  const subject = headerSafe(marketingSubject(params.subject, label))
  const paragraphs = params.message
    .trim()
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0)
  const senderLine = interpolate(copy.senderLine, {
    name: SITE.name,
    email: SITE.emailMain,
    phone: SITE.phoneDisplay,
    address: SITE.address,
  })

  const htmlParagraphs = paragraphs
    .map(
      (paragraph) =>
        `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;">${escapeHtml(paragraph).replace(/\n/g, '<br />')}</p>`,
    )
    .join('')
  const image = params.hasImage
    ? '<img src="cid:broadcast-image" alt="" width="510" style="display:block;width:100%;max-width:510px;height:auto;border-radius:12px;margin:0 0 20px;" />'
    : ''

  const html = renderMailShell({
    lang: params.locale,
    dir: mailDirection(params.locale),
    title: params.subject.trim(),
    content: [
      image,
      `<p style="margin:0 0 12px;font-size:13px;font-weight:700;letter-spacing:0.04em;color:${MAIL_THEME.muted};">${escapeHtml(label)}</p>`,
      mailHeading(params.subject.trim()),
      htmlParagraphs,
      `<p style="margin:4px 0 8px;">${mailButton(params.shopUrl, copy.shopLabel)}</p>`,
      `<p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};">${escapeHtml(copy.hint)}</p>`,
      `<p style="margin:0 0 24px;font-size:12px;line-height:1.6;color:${MAIL_THEME.muted};">${escapeHtml(senderLine)}</p>`,
      mailRule(),
      `<p style="margin:0 0 4px;font-size:13px;">${mailLink(params.unsubscribeUrl, copy.unsubscribeLabel, { muted: true })}</p>`,
      `<p style="margin:0;font-size:12px;line-height:1.5;color:${MAIL_THEME.subtle};">${escapeHtml(copy.unsubscribeHint)}</p>`,
    ].join(''),
  })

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
