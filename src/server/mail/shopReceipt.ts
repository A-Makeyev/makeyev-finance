import { SITE } from '@/config/siteConfig'
import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { formatCurrency, formatSignedCurrency } from '@/lib/format'
import { escapeHtml } from './html'

/**
 * The buyer's "we received your payment" mail, sent once when an order is paid.
 *
 * Pure: the caller supplies the order's language, the resolved item names and
 * the stored amounts. The copy lives in the same Hebrew/English translation
 * files as the rest of the shop, so a future locale is a translation-file
 * change, not a template rewrite. Every dynamic value is escaped; the amounts
 * come from the server's stored order, never from the browser.
 */

export interface ReceiptEmailItem {
  name: string
  size: string
  quantity: number
  unitPrice: number
}

export interface ReceiptEmailParams {
  locale: 'he' | 'en'
  referenceId: string
  items: readonly ReceiptEmailItem[]
  shipping: number
  /** The amount a discount code took off the subtotal, in ILS. */
  discount?: number
  /** The code, shown next to the discount row when one was used. */
  discountCode?: string | null
  total: number
  /** Absolute link to the dedicated online cancellation page in the order language. */
  cancelUrl: string
}

export interface ReceiptEmailContent {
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

/** Rounds to agora so a stored unit price cannot produce a 3-decimal subtotal. */
function roundMoney(value: number): number {
  return Math.round(value * 100) / 100
}

export function buildReceiptEmail(params: ReceiptEmailParams): ReceiptEmailContent {
  const shop = params.locale === 'en' ? en.translation.shop : he.translation.shop
  const copy = shop.email.receipt
  const direction = params.locale === 'en' ? 'ltr' : 'rtl'

  const reference = escapeHtml(params.referenceId)
  const subtotal = roundMoney(
    params.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
  )
  const shippingText =
    params.shipping === 0 ? copy.freeShipping : formatCurrency(params.shipping)

  const cell = 'padding: 8px; border: 1px solid #555555;'
  const itemRows = params.items.map(
    (item) =>
      `<tr><td style="${cell}">${escapeHtml(item.name)}</td>` +
      `<td style="${cell}">${escapeHtml(item.size)}</td>` +
      `<td style="${cell}">${item.quantity}</td>` +
      `<td style="${cell}">${escapeHtml(formatCurrency(item.unitPrice))}</td></tr>`,
  )
  const discount = params.discount !== undefined && params.discount > 0 ? params.discount : 0
  const summaryRows = [
    [copy.subtotalLabel, formatCurrency(subtotal)],
    ...(discount > 0
      ? [
          [
            params.discountCode
              ? `${copy.discountLabel} (${params.discountCode})`
              : copy.discountLabel,
            formatSignedCurrency(-discount),
          ],
        ]
      : []),
    [copy.shippingLabel, shippingText],
    [copy.totalLabel, formatCurrency(params.total)],
  ].map(
    ([label, value]) =>
      `<tr><td style="${cell}" colspan="3"><strong>${escapeHtml(label)}</strong></td>` +
      `<td style="${cell}">${escapeHtml(value)}</td></tr>`,
  )

  const cancelLink = escapeHtml(params.cancelUrl)
  const cancelChannels = interpolate(copy.cancellationChannels, {
    email: escapeHtml(SITE.emailMain),
    phone: escapeHtml(SITE.phoneDisplay),
    address: escapeHtml(SITE.address),
  })
  const cancellationHtml = [
    `<h2 style="font-size: 17px; margin: 20px 0 8px;">${escapeHtml(copy.cancellationTitle)}</h2>`,
    `<p style="margin: 0 0 8px;">${escapeHtml(copy.cancellationIntro)}</p>`,
    `<p style="margin: 0 0 8px;"><a href="${cancelLink}" rel="noopener noreferrer">${escapeHtml(copy.cancellationLinkLabel)}</a></p>`,
    `<p style="margin: 0 0 8px;">${cancelChannels}</p>`,
    `<p style="margin: 0 0 8px;">${escapeHtml(copy.cancellationDetails)}</p>`,
    `<p style="margin: 0;">${escapeHtml(copy.cancellationRefund)}</p>`,
  ].join('')

  const html = [
    `<div dir="${direction}" style="font-family: Arial, sans-serif; color: #18293C;">`,
    `<h1 style="font-size: 22px; margin: 0 0 12px;">${escapeHtml(copy.heading)}</h1>`,
    `<p style="margin: 0 0 16px;">${interpolate(copy.intro, { reference })}</p>`,
    `<table style="border-collapse: collapse; width: 100%; font-size: 15px; text-align: start;">`,
    '<thead><tr>' +
      `<th style="${cell}">${escapeHtml(copy.itemLabel)}</th>` +
      `<th style="${cell}">${escapeHtml(copy.sizeLabel)}</th>` +
      `<th style="${cell}">${escapeHtml(copy.quantityLabel)}</th>` +
      `<th style="${cell}">${escapeHtml(copy.priceLabel)}</th>` +
      '</tr></thead>',
    `<tbody>${[...itemRows, ...summaryRows].join('')}</tbody>`,
    '</table>',
    cancellationHtml,
    `<p style="margin: 16px 0 0;">${escapeHtml(copy.closing)}</p>`,
    '</div>',
  ].join('')

  const textLines = [
    copy.heading,
    '',
    interpolate(copy.intro, { reference: params.referenceId }),
    '',
    `${copy.itemLabel} | ${copy.sizeLabel} | ${copy.quantityLabel} | ${copy.priceLabel}`,
    ...params.items.map(
      (item) =>
        `${item.name} | ${item.size} | ${item.quantity} | ${formatCurrency(item.unitPrice)}`,
    ),
    '',
    `${copy.subtotalLabel}: ${formatCurrency(subtotal)}`,
    ...(discount > 0
      ? [
          `${copy.discountLabel}${params.discountCode ? ` (${params.discountCode})` : ''}: ${formatSignedCurrency(-discount)}`,
        ]
      : []),
    `${copy.shippingLabel}: ${shippingText}`,
    `${copy.totalLabel}: ${formatCurrency(params.total)}`,
    '',
    copy.cancellationTitle,
    copy.cancellationIntro,
    `${copy.cancellationLinkLabel}: ${params.cancelUrl}`,
    interpolate(copy.cancellationChannels, {
      email: SITE.emailMain,
      phone: SITE.phoneDisplay,
      address: SITE.address,
    }),
    copy.cancellationDetails,
    copy.cancellationRefund,
    '',
    copy.closing,
  ]

  return {
    subject: interpolate(copy.subject, { reference: params.referenceId }),
    html,
    text: textLines.join('\n'),
  }
}
