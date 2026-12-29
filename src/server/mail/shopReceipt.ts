import { SITE } from '@/config/siteConfig'
import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { formatCurrency, formatSignedCurrency } from '@/lib/format'
import { escapeHtml } from './html'
import {
  MAIL_THEME,
  mailDirection,
  mailHeading,
  mailLink,
  renderMailShell,
} from './theme'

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
  const direction = mailDirection(params.locale)
  const start = direction === 'rtl' ? 'right' : 'left'
  const end = direction === 'rtl' ? 'left' : 'right'

  const reference = escapeHtml(params.referenceId)
  const subtotal = roundMoney(
    params.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
  )
  const shippingText =
    params.shipping === 0 ? copy.freeShipping : formatCurrency(params.shipping)

  const headCell = (align: string) =>
    `padding:0 0 10px;border-bottom:1px solid ${MAIL_THEME.line};font-size:11px;font-weight:700;letter-spacing:0.04em;color:${MAIL_THEME.subtle};text-align:${align};`
  const bodyCell = (align: string, extra = '') =>
    `padding:12px 0;border-bottom:1px solid ${MAIL_THEME.line};font-size:14px;line-height:1.45;color:${MAIL_THEME.ink};text-align:${align};${extra}`
  const summaryCell = (align: string, border: string, extra = '') =>
    `padding:10px 0;${border}font-size:13px;line-height:1.45;text-align:${align};${extra}`

  const itemRows = params.items.map(
    (item) =>
      `<tr><td style="${bodyCell(start, 'font-weight:600;')}">${escapeHtml(item.name)}</td>` +
      `<td style="${bodyCell(start)}">${escapeHtml(item.size)}</td>` +
      `<td style="${bodyCell('center')}">${item.quantity}</td>` +
      `<td style="${bodyCell(end)}">${escapeHtml(formatCurrency(item.unitPrice))}</td></tr>`,
  )
  const discount = params.discount !== undefined && params.discount > 0 ? params.discount : 0
  const summaryEntries: Array<[string, string]> = [
    [copy.subtotalLabel, formatCurrency(subtotal)],
    ...(discount > 0
      ? [
          [
            params.discountCode
              ? `${copy.discountLabel} (${params.discountCode})`
              : copy.discountLabel,
            formatSignedCurrency(-discount),
          ] as [string, string],
        ]
      : []),
    [copy.shippingLabel, shippingText],
    [copy.totalLabel, formatCurrency(params.total)],
  ]
  const summaryRows = summaryEntries.map(([label, value], index) => {
    const isTotal = index === summaryEntries.length - 1
    const border = isTotal
      ? `border-top:2px solid ${MAIL_THEME.line};border-bottom:0;`
      : `border-bottom:1px solid ${MAIL_THEME.line};`
    return (
      `<tr><td colspan="3" style="${summaryCell(start, border, isTotal ? 'font-weight:700;' : `color:${MAIL_THEME.muted};`)}">${escapeHtml(label)}</td>` +
      `<td style="${summaryCell(end, border, `font-weight:${isTotal ? '700' : '500'};font-size:${isTotal ? '16px' : '14px'};`)}">${escapeHtml(value)}</td></tr>`
    )
  })

  const cancelChannels = interpolate(copy.cancellationChannels, {
    email: escapeHtml(SITE.emailMain),
    phone: escapeHtml(SITE.phoneDisplay),
    address: escapeHtml(SITE.address),
  })
  const cancellationHtml = [
    `<div style="margin:24px 0 0;padding:18px 20px;background-color:${MAIL_THEME.soft};border:1px solid ${MAIL_THEME.line};border-radius:12px;text-align:${start};">`,
    `<h2 style="margin:0 0 8px;font-size:16px;line-height:1.4;color:${MAIL_THEME.ink};">${escapeHtml(copy.cancellationTitle)}</h2>`,
    `<p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};">${escapeHtml(copy.cancellationIntro)}</p>`,
    `<p style="margin:0 0 8px;font-size:13px;line-height:1.6;">${mailLink(params.cancelUrl, copy.cancellationLinkLabel)}</p>`,
    `<p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};">${cancelChannels}</p>`,
    `<p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};">${escapeHtml(copy.cancellationDetails)}</p>`,
    `<p style="margin:0;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};">${escapeHtml(copy.cancellationRefund)}</p>`,
    '</div>',
  ].join('')

  const html = renderMailShell({
    lang: params.locale,
    dir: direction,
    title: copy.heading,
    content: [
      mailHeading(copy.heading),
      `<p style="margin:0 0 20px;font-size:15px;line-height:1.65;">${interpolate(copy.intro, { reference })}</p>`,
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;margin:0 0 4px;">',
      '<thead><tr>' +
        `<th style="${headCell(start)}">${escapeHtml(copy.itemLabel)}</th>` +
        `<th style="${headCell(start)}">${escapeHtml(copy.sizeLabel)}</th>` +
        `<th style="${headCell('center')}">${escapeHtml(copy.quantityLabel)}</th>` +
        `<th style="${headCell(end)}">${escapeHtml(copy.priceLabel)}</th>` +
        '</tr></thead>',
      `<tbody>${[...itemRows, ...summaryRows].join('')}</tbody>`,
      '</table>',
      cancellationHtml,
      `<p style="margin:20px 0 0;font-size:14px;line-height:1.6;color:${MAIL_THEME.muted};">${escapeHtml(copy.closing)}</p>`,
    ].join(''),
  })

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
