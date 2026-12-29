import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { formatCurrency } from '@/lib/format'
import { ilsFromAgorot } from '@/features/shop/pricing'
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

function shell(
  params: PriceEmailBase,
  action: { label: string; url: string },
  copy: {
    heading: string
    hint: string
    unsubscribeLabel: string
    unsubscribeHint: string
  },
  introText: { html: string; text: string },
  hintAtBottom = false,
): { html: string; text: string } {
  const hintHtml = hintAtBottom
    ? `<p style="margin:0;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};">${escapeHtml(copy.hint)}</p>`
    : `<p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};">${escapeHtml(copy.hint)}</p>`
  const unsubscribeHtml = [
    mailRule(),
    `<p style="margin:0 0 4px;font-size:13px;">${mailLink(params.unsubscribeUrl, copy.unsubscribeLabel, { muted: true })}</p>`,
    `<p style="margin:0${hintAtBottom ? ' 0 16px' : ''};font-size:12px;line-height:1.5;color:${MAIL_THEME.subtle};">${escapeHtml(copy.unsubscribeHint)}</p>`,
  ]

  const html = renderMailShell({
    lang: params.locale,
    dir: mailDirection(params.locale),
    title: copy.heading,
    content: [
      mailHeading(copy.heading),
      `<p style="margin:0 0 20px;font-size:15px;line-height:1.65;">${introText.html}</p>`,
      `<p style="margin:0 0 8px;">${mailButton(action.url, action.label)}</p>`,
      ...(hintAtBottom ? [] : [hintHtml]),
      ...unsubscribeHtml,
      ...(hintAtBottom ? [hintHtml] : []),
    ].join(''),
  })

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
        `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;">${escapeHtml(paragraph).replace(/\n/g, '<br />')}</p>`,
    )
    .join('')
  const image = params.hasImage
    ? '<img src="cid:broadcast-image" alt="" width="510" style="display:block;width:100%;max-width:510px;height:auto;border-radius:12px;margin:0 0 20px;" />'
    : ''

  const html = renderMailShell({
    lang: params.locale,
    dir: mailDirection(params.locale),
    title: subject,
    content: [
      image,
      mailHeading(subject),
      htmlParagraphs,
      `<p style="margin:4px 0 8px;">${mailButton(params.shopUrl, copy.shopLabel)}</p>`,
      `<p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};">${escapeHtml(copy.hint)}</p>`,
      mailRule(),
      `<p style="margin:0 0 4px;font-size:13px;">${mailLink(params.unsubscribeUrl, copy.unsubscribeLabel, { muted: true })}</p>`,
      `<p style="margin:0;font-size:12px;line-height:1.5;color:${MAIL_THEME.subtle};">${escapeHtml(copy.unsubscribeHint)}</p>`,
    ].join(''),
  })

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
