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

export interface StockReturnEmailParams extends PriceEmailBase {
  /** The size that came back into stock. */
  size: string
  shopUrl: string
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
}, introText: { html: string; text: string }, hintAtBottom = false): { html: string; text: string } {
  const unsubscribe = escapeHtml(params.unsubscribeUrl)
  const actionUrl = escapeHtml(action.url)
  const hintHtml = hintAtBottom
    ? `<p style="margin: 0; font-size: 13px; line-height: 1.6; color: #555555;">${escapeHtml(copy.hint)}</p>`
    : `<p style="margin: 0 0 24px; font-size: 13px; color: #555555;">${escapeHtml(copy.hint)}</p>`
  const unsubscribeHtml = [
    '<hr style="border: 0; border-top: 1px solid #E4DED3; margin: 24px 0;" />',
    `<p style="margin: 0 0 4px; font-size: 13px;"><a href="${unsubscribe}" style="color: #555555;">${escapeHtml(copy.unsubscribeLabel)}</a></p>`,
    `<p style="margin: 0${hintAtBottom ? ' 0 16px' : ''}; font-size: 12px; color: #777777;">${escapeHtml(copy.unsubscribeHint)}</p>`,
  ]

  const html = [
    `<div dir="${params.locale === 'en' ? 'ltr' : 'rtl'}" style="margin: 0; padding: 24px 12px; background-color: #F5F2EC;">`,
    '<div style="max-width: 560px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #E4DED3; border-radius: 14px; padding: 28px 24px; font-family: Arial, sans-serif; color: #18293C;">',
    `<h1 style="font-size: 22px; line-height: 1.35; margin: 0 0 16px;">${escapeHtml(copy.heading)}</h1>`,
    `<p style="margin: 0 0 20px; line-height: 1.6;">${introText.html}</p>`,
    `<p style="margin: 0 0 8px;"><a href="${actionUrl}" style="display: inline-block; background-color: #18293C; color: #FFFFFF; text-decoration: none; padding: 11px 22px; border-radius: 999px; font-weight: 600;">${escapeHtml(action.label)}</a></p>`,
    ...(hintAtBottom ? [] : [hintHtml]),
    ...unsubscribeHtml,
    ...(hintAtBottom ? [hintHtml] : []),
    '</div>',
    '</div>',
  ].join('')

  const text = [
    copy.heading,
    '',
    introText.text,
    '',
    `${action.label}: ${action.url}`,
    ...(hintAtBottom ? [] : [copy.hint]),
    '',
    `${copy.unsubscribeLabel}: ${params.unsubscribeUrl}`,
    copy.unsubscribeHint,
    ...(hintAtBottom ? ['', copy.hint] : []),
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
    true,
  )

  return { subject: headerSafe(copy.subject), html: body.html, text: body.text }
}

export interface BroadcastEmailParams extends PriceEmailBase {
  /** Written by the admin; used as the subject and the heading. */
  subject: string
  /** Written by the admin; blank lines separate paragraphs. */
  message: string
  shopUrl: string
  /** When set, the body shows the inline image the admin attached. */
  hasImage?: boolean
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

  const image = params.hasImage
    ? '<img src="cid:broadcast-image" alt="" width="560" style="display: block; width: 100%; max-width: 560px; height: auto; border-radius: 10px; margin: 0 0 20px;" />'
    : ''

  const html = [
    `<div dir="${params.locale === 'en' ? 'ltr' : 'rtl'}" style="margin: 0; padding: 24px 12px; background-color: #F5F2EC;">`,
    '<div style="max-width: 560px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #E4DED3; border-radius: 14px; padding: 28px 24px; font-family: Arial, sans-serif; color: #18293C;">',
    image,
    `<h1 style="font-size: 22px; line-height: 1.35; margin: 0 0 16px;">${escapeHtml(subject)}</h1>`,
    htmlParagraphs,
    `<p style="margin: 4px 0 8px;"><a href="${shopUrl}" style="color: #18293C; font-weight: 600;">${escapeHtml(copy.shopLabel)}</a></p>`,
    `<p style="margin: 0 0 24px; font-size: 13px; color: #555555;">${escapeHtml(copy.hint)}</p>`,
    '<hr style="border: 0; border-top: 1px solid #E4DED3; margin: 24px 0;" />',
    `<p style="margin: 0 0 4px; font-size: 13px;"><a href="${unsubscribe}" style="color: #555555;">${escapeHtml(copy.unsubscribeLabel)}</a></p>`,
    `<p style="margin: 0; font-size: 12px; color: #777777;">${escapeHtml(copy.unsubscribeHint)}</p>`,
    '</div>',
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

export function buildStockReturnEmail(params: StockReturnEmailParams): PriceEmailContent {
  const shop = params.locale === 'en' ? en.translation.shop : he.translation.shop
  const copy = shop.email.stockReturn
  const size = escapeHtml(params.size)
  const introHtml = interpolate(escapeHtml(copy.intro), { size })
  const introText = interpolate(copy.intro, { size: params.size })

  const body = shell(
    params,
    { label: copy.shopLabel, url: params.shopUrl },
    {
      heading: copy.heading,
      hint: copy.hint,
      unsubscribeLabel: copy.unsubscribeLabel,
      unsubscribeHint: copy.unsubscribeHint,
    },
    { html: introHtml, text: introText },
  )
  const subject = interpolate(copy.subject, { size: headerSafe(params.size) })

  return { subject, html: body.html, text: body.text }
}
