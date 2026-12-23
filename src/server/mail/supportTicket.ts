import type { SharedCaseSnapshot } from '@/features/advisor/dealOverview'
import { escapeHtml, headerSafe } from './html'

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

function cellValue(value: string): string {
  return `<td dir="auto" style="padding: 10px;"><pre style="margin: 0; white-space: pre-wrap;">${value}</pre></td>`
}

function row(label: string, value: string): string {
  return (
    `<tr style="border: 1px solid #555555;">` +
    `<td style="width: 20%; border-right: 1px solid #555555; padding: 10px;"><strong>${label}</strong></td>` +
    `${cellValue(value)}</tr>`
  )
}

function headerRow(label: string): string {
  return (
    `<tr style="border: 1px solid #2A85BE; background: #2A85BE; color: #F4FAFD;">` +
    `<td style="width: 20%; padding: 10px;"><strong>${label}</strong></td><td></td></tr>`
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

  const html = [
    '<div>',
    '<table style="border: 1px solid #555555; border-collapse: collapse; width: 100%;">',
    `<tbody style="font-family: 'Fira Code', sans-serif; font-size: 15px; text-align: center; color: #18293C">`,
    ...rows,
    '</tbody>',
    '</table>',
    '</div>',
  ].join('')

  return { subject, html, text: textLines.join('\n') }
}

