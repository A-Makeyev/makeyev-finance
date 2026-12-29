import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { escapeHtml } from './html'
import {
  MAIL_THEME,
  mailDirection,
  mailHeading,
  renderMailShell,
} from './theme'

/**
 * The buyer's "your order shipped" mail.
 *
 * Pure: the caller supplies the order's language and the resolved item names.
 * The copy lives in the same Hebrew/English translation files as the rest of
 * the shop, so a future locale is a translation-file change, not a template
 * rewrite. Every dynamic value is escaped, including the tracking number,
 * which an admin typed.
 */

export interface ShippedEmailItem {
  name: string
  size: string
  quantity: number
}

export interface ShippedEmailParams {
  locale: 'he' | 'en'
  referenceId: string
  items: readonly ShippedEmailItem[]
  carrier: string | null
  trackingNumber: string | null
}

export interface ShippedEmailContent {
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

export function buildShippedEmail(params: ShippedEmailParams): ShippedEmailContent {
  const shop = params.locale === 'en' ? en.translation.shop : he.translation.shop
  const copy = shop.email.shipped
  const direction = mailDirection(params.locale)
  const start = direction === 'rtl' ? 'right' : 'left'

  const reference = escapeHtml(params.referenceId)
  const carrier = params.carrier ? escapeHtml(params.carrier) : null
  const tracking = params.trackingNumber ? escapeHtml(params.trackingNumber) : null

  const headCell = (align: string) =>
    `padding:0 0 10px;border-bottom:1px solid ${MAIL_THEME.line};font-size:11px;font-weight:700;letter-spacing:0.04em;color:${MAIL_THEME.subtle};text-align:${align};`
  const bodyCell = (align: string, extra = '') =>
    `padding:12px 0;border-bottom:1px solid ${MAIL_THEME.line};font-size:14px;line-height:1.45;color:${MAIL_THEME.ink};text-align:${align};${extra}`
  const rows = params.items.map(
    (item) =>
      `<tr><td style="${bodyCell(start, 'font-weight:600;')}">${escapeHtml(item.name)}</td>` +
      `<td style="${bodyCell(start)}">${escapeHtml(item.size)}</td>` +
      `<td style="${bodyCell('center')}">${item.quantity}</td></tr>`,
  )

  const trackingRows = [
    carrier
      ? `<tr><td style="padding:0 0 8px 0;font-size:12px;line-height:1.5;color:${MAIL_THEME.muted};text-align:${start};">${escapeHtml(copy.carrierLabel)}</td></tr>` +
        `<tr><td style="padding:0 0 12px 0;font-size:15px;line-height:1.5;font-weight:600;color:${MAIL_THEME.ink};text-align:${start};">${carrier}</td></tr>`
      : '',
    tracking
      ? `<tr><td style="padding:0 0 8px 0;font-size:12px;line-height:1.5;color:${MAIL_THEME.muted};text-align:${start};">${escapeHtml(copy.trackingLabel)}</td></tr>` +
        `<tr><td style="padding:0;font-size:15px;line-height:1.5;font-weight:600;color:${MAIL_THEME.ink};text-align:${start};">${tracking}</td></tr>`
      : '',
  ].join('')
  const trackingPanel = trackingRows
    ? `<div style="margin:20px 0 0;padding:16px 18px;background-color:${MAIL_THEME.soft};border:1px solid ${MAIL_THEME.line};border-radius:12px;"><table role="presentation" width="100%" dir="${direction}" cellpadding="0" cellspacing="0" border="0">${trackingRows}</table></div>`
    : ''

  const html = renderMailShell({
    lang: params.locale,
    dir: direction,
    title: copy.heading,
    content: [
      mailHeading(copy.heading),
      `<p style="margin:0 0 20px;font-size:15px;line-height:1.65;">${interpolate(copy.intro, { reference })}</p>`,
      `<table role="presentation" width="100%" dir="${direction}" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">`,
      '<thead><tr>' +
        `<th style="${headCell(start)}">${escapeHtml(copy.itemLabel)}</th>` +
        `<th style="${headCell(start)}">${escapeHtml(copy.sizeLabel)}</th>` +
        `<th style="${headCell('center')}">${escapeHtml(copy.quantityLabel)}</th>` +
        '</tr></thead>',
      `<tbody>${rows.join('')}</tbody>`,
      '</table>',
      trackingPanel,
      `<p style="margin:20px 0 0;font-size:14px;line-height:1.6;color:${MAIL_THEME.muted};">${escapeHtml(copy.closing)}</p>`,
    ].join(''),
  })

  const textLines = [
    copy.heading,
    '',
    interpolate(copy.intro, { reference: params.referenceId }),
    '',
    `${copy.itemLabel} | ${copy.sizeLabel} | ${copy.quantityLabel}`,
    ...params.items.map((item) => `${item.name} | ${item.size} | ${item.quantity}`),
  ]
  if (params.carrier) textLines.push(`${copy.carrierLabel}: ${params.carrier}`)
  if (params.trackingNumber) textLines.push(`${copy.trackingLabel}: ${params.trackingNumber}`)
  textLines.push('', copy.closing)

  return {
    subject: copy.subject,
    html,
    text: textLines.join('\n'),
  }
}
