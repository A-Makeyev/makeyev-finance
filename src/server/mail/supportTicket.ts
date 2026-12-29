import type { SharedCaseSnapshot } from '@/features/advisor/dealOverview'
import { escapeHtml, headerSafe } from './html'
import { MAIL_THEME, mailDirection, mailHeading, renderMailShell } from './theme'

/**
 * Support-ticket notification mail. Sent to the site's own inbox (the same
 * destination as the contact form), with the account's valid address as
 * reply-to.
 *
 * Pure: no config, no network, no i18n. Labels are English like the contact
 * mail; values follow their own direction and every dynamic value is escaped.
 */

export interface SupportTicketEmailParams {
  accountName: string
  accountEmail: string
  subject: string
  body: string
  sharedCase: SharedCaseSnapshot | null
}

export interface SupportTicketEmailContent {
  subject: string
  html: string
  text: string
}

function formatIls(value: number | null): string {
  if (value === null) return 'not provided'
  if (!Number.isFinite(value)) return 'not provided'
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value)} ILS`
}

const VALUE_STYLE =
  `padding:10px 0;vertical-align:top;font-size:14px;line-height:1.6;color:${MAIL_THEME.ink};border-bottom:1px solid ${MAIL_THEME.line};`

function cellValue(value: string): string {
  return `<td dir="auto" style="${VALUE_STYLE}"><pre style="margin:0;white-space:pre-wrap;font-family:inherit;">${value}</pre></td>`
}

function row(label: string, value: string): string {
  return (
    `<tr><td style="width:26%;padding:10px 12px 10px 0;vertical-align:top;font-size:12px;line-height:1.5;color:${MAIL_THEME.muted};border-bottom:1px solid ${MAIL_THEME.line};"><strong>${label}</strong></td>` +
    `${cellValue(value)}</tr>`
  )
}

function headerRow(label: string): string {
  return (
    `<tr><td colspan="2" style="padding:16px 0 6px;font-size:11px;letter-spacing:0.05em;text-transform:uppercase;color:${MAIL_THEME.subtle};">` +
    `<strong>${label}</strong></td></tr>`
  )
}

export function buildSupportTicketEmail(
  params: SupportTicketEmailParams,
): SupportTicketEmailContent {
  const subject = headerSafe(`[Support] ${params.subject}`)
  const name = escapeHtml(params.accountName || 'not provided')
  const email = escapeHtml(params.accountEmail)
  const message = escapeHtml(params.body)

  const rows: string[] = [
    headerRow('Ticket'),
    row('Account Name', name),
    row('Account Email', email),
    row('Message', message),
  ]

  const textLines = [
    'Ticket',
    `Account Name: ${params.accountName || 'not provided'}`,
    `Account Email: ${params.accountEmail}`,
    'Message:',
    params.body,
  ]

  if (params.sharedCase) {
    const shared = params.sharedCase
    rows.push(headerRow('Shared Case Data'))
    rows.push(row('Case Label', escapeHtml(shared.label)))
    rows.push(row('Property Value', formatIls(shared.propertyValue)))
    rows.push(
      row(
        'Equity',
        shared.equity === null
          ? 'not provided'
          : `${formatIls(shared.equity)}${
              shared.equitySource === 'derived' ? ' (derived from property value minus loan)' : ''
            }`,
      ),
    )
    rows.push(row('Net Monthly Income', formatIls(shared.income)))
    rows.push(row('Mortgage Amount', formatIls(shared.requestedLoan)))
    rows.push(row('First Monthly Payment', formatIls(shared.monthlyPayment)))
    rows.push(row('Purpose', escapeHtml(shared.purpose ?? 'not provided')))
    shared.tracks.forEach((track, index) => {
      rows.push(
        row(
          `Track ${index + 1}`,
          escapeHtml(
            `${track.type} | ${formatIls(track.amount)} | rate ${track.annualRatePercent}% | ${track.years} years`,
          ),
        ),
      )
    })

    textLines.push(
      'Shared Case Data',
      `Case Label: ${shared.label}`,
      `Property Value: ${formatIls(shared.propertyValue)}`,
      `Equity: ${
        shared.equity === null
          ? 'not provided'
          : `${formatIls(shared.equity)}${
              shared.equitySource === 'derived' ? ' (derived from property value minus loan)' : ''
            }`
      }`,
      `Net Monthly Income: ${formatIls(shared.income)}`,
      `Mortgage Amount: ${formatIls(shared.requestedLoan)}`,
      `First Monthly Payment: ${formatIls(shared.monthlyPayment)}`,
      `Purpose: ${shared.purpose ?? 'not provided'}`,
      ...shared.tracks.map(
        (track, index) =>
          `Track ${index + 1}: ${track.type} | ${formatIls(track.amount)} | rate ${track.annualRatePercent}% | ${track.years} years`,
      ),
    )
  }

  const html = renderMailShell({
    lang: 'en',
    dir: mailDirection('en'),
    title: subject,
    content: [
      mailHeading('Support ticket'),
      `<div style="padding:2px 16px 4px;background-color:${MAIL_THEME.soft};border:1px solid ${MAIL_THEME.line};border-radius:12px;">`,
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">',
      '<tbody>',
      ...rows,
      '</tbody>',
      '</table>',
      '</div>',
    ].join(''),
  })

  return { subject, html, text: textLines.join('\n') }
}
