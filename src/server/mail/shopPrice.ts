import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { formatCurrency } from '@/lib/format'
import { ilsFromAgorot } from '@/features/shop/pricing'
import { escapeHtml, headerSafe } from './html'

/**
 * The two design price-drop mails.
 *
 * Confirmation proves the address belongs to the person who submitted it; the
 * price-drop mail is sent only after that confirmation, and only when the price
 * is lower than the one that watcher was last told about. Both carry an
 * unsubscribe link. Copy lives in the normal translation files, and every
 * dynamic value, including the URLs and the prices, is escaped for its context.
 */

export interface PriceEmailBase {
  locale: 'he' | 'en'
  unsubscribeUrl: string
}

export interface PriceConfirmEmailParams extends PriceEmailBase {
  confirmUrl: string
}

export interface PriceDropEmailParams extends PriceEmailBase {
  /** The design that got cheaper. */
  designName: string
  /** The price before the drop, in agorot. */
  oldPriceAgorot: number
  /** The new, lower price, in agorot. */
  newPriceAgorot: number
  productUrl: string
}

export interface PriceEmailContent {
  subject: string
  html: string
  text: string
}

function interpolate(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{{${key}}}`, value),
    template,
  )
}

function price(agorot: number): string {
  return formatCurrency(ilsFromAgorot(agorot))
}

function shell(params: PriceEmailBase, action: { label: string; url: string }, copy: {
  heading: string
  hint: string
  unsubscribeLabel: string
  unsubscribeHint: string
}, introText: { html: string; text: string }): { html: string; text: string } {
  const unsubscribe = escapeHtml(params.unsubscribeUrl)
  const actionUrl = escapeHtml(action.url)

  const html = [
    `<div dir="${params.locale === 'en' ? 'ltr' : 'rtl'}" style="font-family: Arial, sans-serif; color: #18293C;">`,
    `<h1 style="font-size: 22px; margin: 0 0 12px;">${escapeHtml(copy.heading)}</h1>`,
    `<p style="margin: 0 0 16px;">${introText.html}</p>`,
    `<p style="margin: 0 0 8px;"><a href="${actionUrl}">${escapeHtml(action.label)}</a></p>`,
    `<p style="margin: 0 0 24px; font-size: 13px; color: #555555;">${escapeHtml(copy.hint)}</p>`,
    '<hr style="border: 0; border-top: 1px solid #cccccc; margin: 24px 0;" />',
    `<p style="margin: 0 0 4px; font-size: 13px;"><a href="${unsubscribe}">${escapeHtml(copy.unsubscribeLabel)}</a></p>`,
    `<p style="margin: 0; font-size: 12px; color: #777777;">${escapeHtml(copy.unsubscribeHint)}</p>`,
    '</div>',
  ].join('')

  const text = [
    copy.heading,
    '',
    introText.text,
    '',
    `${action.label}: ${action.url}`,
    copy.hint,
    '',
    `${copy.unsubscribeLabel}: ${params.unsubscribeUrl}`,
    copy.unsubscribeHint,
  ].join('\n')

  return { html, text }
}

export function buildPriceConfirmEmail(
  params: PriceConfirmEmailParams,
): PriceEmailContent {
  const shop = params.locale === 'en' ? en.translation.shop : he.translation.shop
  const copy = shop.email.priceConfirm

  const body = shell(
    params,
    { label: copy.confirmLabel, url: params.confirmUrl },
    {
      heading: copy.heading,
      hint: copy.confirmHint,
      unsubscribeLabel: copy.unsubscribeLabel,
      unsubscribeHint: copy.unsubscribeHint,
    },
    { html: escapeHtml(copy.intro), text: copy.intro },
  )

  return { subject: headerSafe(copy.subject), html: body.html, text: body.text }
}

export interface BroadcastEmailParams extends PriceEmailBase {
  /** Written by the admin; used as the subject and the heading. */
  subject: string
  /** Written by the admin; blank lines separate paragraphs. */
  message: string
  shopUrl: string
}

/**
 * A manual message from the admin to every confirmed subscriber.
 *
 * The subject and the message are admin input, so both are escaped. Blank
 * lines split the message into paragraphs; a single newline is a line break.
 * Each mail carries the recipient's own unsubscribe link.
 */
export function buildBroadcastEmail(params: BroadcastEmailParams): PriceEmailContent {
  const shop = params.locale === 'en' ? en.translation.shop : he.translation.shop
  const copy = shop.email.broadcast
  const subject = headerSafe(params.subject)
  const paragraphs = params.message
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0)

  const htmlParagraphs = paragraphs
    .map(
      (paragraph) =>
        `<p style="margin: 0 0 16px;">${escapeHtml(paragraph).replace(/\n/g, '<br />')}</p>`,
    )
    .join('')
  const unsubscribe = escapeHtml(params.unsubscribeUrl)
  const shopUrl = escapeHtml(params.shopUrl)

  const html = [
    `<div dir="${params.locale === 'en' ? 'ltr' : 'rtl'}" style="font-family: Arial, sans-serif; color: #18293C;">`,
    `<h1 style="font-size: 22px; margin: 0 0 12px;">${escapeHtml(subject)}</h1>`,
    htmlParagraphs,
    `<p style="margin: 0 0 8px;"><a href="${shopUrl}">${escapeHtml(copy.shopLabel)}</a></p>`,
    `<p style="margin: 0 0 24px; font-size: 13px; color: #555555;">${escapeHtml(copy.hint)}</p>`,
    '<hr style="border: 0; border-top: 1px solid #cccccc; margin: 24px 0;" />',
    `<p style="margin: 0 0 4px; font-size: 13px;"><a href="${unsubscribe}">${escapeHtml(copy.unsubscribeLabel)}</a></p>`,
    `<p style="margin: 0; font-size: 12px; color: #777777;">${escapeHtml(copy.unsubscribeHint)}</p>`,
    '</div>',
  ].join('')

  const text = [
    subject,
    '',
    params.message.trim(),
    '',
    `${copy.shopLabel}: ${params.shopUrl}`,
    copy.hint,
    '',
    `${copy.unsubscribeLabel}: ${params.unsubscribeUrl}`,
    copy.unsubscribeHint,
  ].join('\n')

  return { subject, html, text }
}

export function buildPriceDropEmail(params: PriceDropEmailParams): PriceEmailContent {
  const shop = params.locale === 'en' ? en.translation.shop : he.translation.shop
  const copy = shop.email.priceDrop
  const design = escapeHtml(params.designName)
  const newPrice = escapeHtml(price(params.newPriceAgorot))
  const oldPrice = escapeHtml(price(params.oldPriceAgorot))

  const introHtml = interpolate(escapeHtml(copy.intro), {
    design,
    price: newPrice,
    oldPrice,
  })
  const introText = interpolate(copy.intro, {
    design: params.designName,
    price: price(params.newPriceAgorot),
    oldPrice: price(params.oldPriceAgorot),
  })

  const body = shell(
    params,
    { label: copy.productLabel, url: params.productUrl },
    {
      heading: copy.heading,
      hint: copy.productHint,
      unsubscribeLabel: copy.unsubscribeLabel,
      unsubscribeHint: copy.unsubscribeHint,
    },
    { html: introHtml, text: introText },
  )
  const subject = interpolate(copy.subject, {
    design: headerSafe(params.designName),
    price: price(params.newPriceAgorot),
  })

  return { subject, html: body.html, text: body.text }
}
