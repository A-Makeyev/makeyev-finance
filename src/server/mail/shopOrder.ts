import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { escapeHtml } from './html'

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
  const direction = params.locale === 'en' ? 'ltr' : 'rtl'

  const reference = escapeHtml(params.referenceId)
  const carrier = params.carrier ? escapeHtml(params.carrier) : null
  const tracking = params.trackingNumber ? escapeHtml(params.trackingNumber) : null

  const cell = 'padding: 8px; border: 1px solid #555555;'
  const rows = params.items.map(
    (item) =>
      `<tr><td style="${cell}">${escapeHtml(item.name)}</td>` +
      `<td style="${cell}">${escapeHtml(item.size)}</td>` +
      `<td style="${cell}">${item.quantity}</td></tr>`,
  )
  if (carrier) {
    rows.push(
      `<tr><td style="${cell}"><strong>${escapeHtml(
        copy.carrierLabel,
      )}</strong></td><td style="${cell}">${carrier}</td><td style="${cell}"></td></tr>`,
    )
  }
  if (tracking) {
    rows.push(
      `<tr><td style="${cell}"><strong>${escapeHtml(
        copy.trackingLabel,
      )}</strong></td><td style="${cell}" colspan="2">${tracking}</td></tr>`,
    )
  }

  const html = [
    `<div dir="${direction}" style="font-family: Arial, sans-serif; color: #18293C;">`,
    `<h1 style="font-size: 22px; margin: 0 0 12px;">${escapeHtml(copy.heading)}</h1>`,
    `<p style="margin: 0 0 16px;">${interpolate(copy.intro, { reference })}</p>`,
    `<table style="border-collapse: collapse; width: 100%; font-size: 15px; text-align: start;">`,
    '<thead><tr>' +
      `<th style="${cell}">${escapeHtml(copy.itemLabel)}</th>` +
      `<th style="${cell}">${escapeHtml(copy.sizeLabel)}</th>` +
      `<th style="${cell}">${escapeHtml(copy.quantityLabel)}</th>` +
      '</tr></thead>',
    `<tbody>${rows.join('')}</tbody>`,
    '</table>',
    `<p style="margin: 16px 0 0;">${escapeHtml(copy.closing)}</p>`,
    '</div>',
  ].join('')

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
