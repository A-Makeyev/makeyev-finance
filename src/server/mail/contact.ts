import { escapeHtml } from './html'
import { MAIL_THEME, mailDirection, mailHeading, renderMailShell } from './theme'

/**
 * The contact-form notification mail.
 *
 * This is a server-side port of the EmailJS template that used to live in a
 * comment at the bottom of `emailjsClient.ts` and in the EmailJS dashboard.
 * The layout is reproduced row for row, with one addition the dashboard could
 * not do locally: `dir="auto"` on the value cells, so a Hebrew message renders
 * right-to-left while the (always English) labels stay put.
 *
 * Pure: no config, no network, no i18n. The labels are English by design; only
 * the values follow the visitor's language.
 */

export interface ContactEmailParams {
  name: string
  phone: string
  /** Either the visitor's address, or the localized "not provided" string. */
  email: string
  message: string
  /** Preferred callback windows, already joined for display. */
  callback?: string
  /** The calculator scenario lines. */
  calculator?: string
  /** Saved discussion topics, one row each, in order. */
  topics?: string[]
}

export interface ContactEmailContent {
  subject: string
  html: string
  text: string
}

/** Fixed subject, matching the old EmailJS template. */
export const CONTACT_SUBJECT = 'New Client 🤑'

const LABEL_CELL = (label: string) =>
  `<td style="width:26%;padding:10px 12px 10px 0;vertical-align:top;font-size:12px;line-height:1.5;color:${MAIL_THEME.muted};border-bottom:1px solid ${MAIL_THEME.line};"><strong>${label}</strong></td>`

const VALUE_STYLE =
  `padding:10px 0;vertical-align:top;font-size:14px;line-height:1.6;color:${MAIL_THEME.ink};border-bottom:1px solid ${MAIL_THEME.line};`

const PRE_VALUE = (value: string) =>
  `<td dir="auto" style="${VALUE_STYLE}"><pre style="margin:0;white-space:pre-wrap;font-family:inherit;">${value}</pre></td>`

function row(label: string, valueCell: string): string {
  return `<tr>${LABEL_CELL(label)}${valueCell}</tr>`
}

function headerRow(label: string): string {
  return (
    `<tr><td colspan="2" style="padding:16px 0 6px;font-size:11px;letter-spacing:0.05em;text-transform:uppercase;color:${MAIL_THEME.subtle};">` +
    `<strong>${label}</strong></td></tr>`
  )
}

/**
 * A `tel:` href must never carry anything but dialable characters, or it can
 * smuggle a second scheme. Keeps digits, `+` and spaces only.
 */
export function safeTelHref(phone: string): string | null {
  const digits = phone.replace(/[^\d+\s]/g, '').trim()
  return digits === '' ? null : `tel:${digits}`
}

/** A conservative "looks like an address" test, for choosing mailto vs plain text. */
export function isEmailLike(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

export function buildContactEmail(params: ContactEmailParams): ContactEmailContent {
  const name = escapeHtml(params.name)
  const phone = escapeHtml(params.phone)
  const email = escapeHtml(params.email)
  const message = escapeHtml(params.message)
  const callback = params.callback?.trim() ? escapeHtml(params.callback) : null
  const calculator = params.calculator?.trim() ? escapeHtml(params.calculator) : null
  const rawTopics = (params.topics ?? []).filter((topic) => topic.trim() !== '')
  const topics = rawTopics.map(escapeHtml)

  const tel = safeTelHref(params.phone)
  const phoneCell = tel
    ? `<td dir="auto" style="${VALUE_STYLE}"><a href="${escapeHtml(tel)}" style="margin:0;white-space:pre-wrap;color:${MAIL_THEME.ink};text-decoration:underline;">${phone}</a></td>`
    : PRE_VALUE(phone)

  const emailCell = isEmailLike(params.email)
    ? `<td dir="auto" style="${VALUE_STYLE}"><a href="${escapeHtml(`mailto:${params.email.trim()}`)}" style="margin:0;white-space:pre-wrap;color:${MAIL_THEME.ink};text-decoration:underline;">${email}</a></td>`
    : PRE_VALUE(email)

  const rows: string[] = [
    headerRow('Details'),
    row('Name', PRE_VALUE(name)),
    row('Phone', phoneCell),
    row('Email', emailCell),
    row('Message', PRE_VALUE(message)),
  ]

  if (callback) rows.push(row('Preferred Time', PRE_VALUE(callback)))
  if (calculator) rows.push(row('Calculator Details', PRE_VALUE(calculator)))

  if (topics.length > 0) {
    rows.push(headerRow('Discussion Topics'))
    topics.forEach((topic, index) => rows.push(row(`Topic ${index + 1}`, PRE_VALUE(topic))))
  }

  const html = renderMailShell({
    lang: 'en',
    dir: mailDirection('en'),
    title: 'Contact form',
    content: [
      mailHeading('Contact form'),
      `<div style="padding:2px 16px 4px;background-color:${MAIL_THEME.soft};border:1px solid ${MAIL_THEME.line};border-radius:12px;">`,
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">',
      '<tbody>',
      ...rows,
      '</tbody>',
      '</table>',
      '</div>',
    ].join(''),
  })

  const textLines = [
    'Details',
    `Name: ${params.name}`,
    `Phone: ${params.phone}`,
    `Email: ${params.email}`,
    'Message:',
    params.message,
  ]
  if (callback) textLines.push(`Preferred Time: ${params.callback}`)
  if (calculator) textLines.push('Calculator Details:', params.calculator ?? '')
  if (rawTopics.length > 0) {
    textLines.push('Discussion Topics')
    rawTopics.forEach((topic, index) => textLines.push(`Topic ${index + 1}: ${topic}`))
  }

  return { subject: CONTACT_SUBJECT, html, text: textLines.join('\n') }
}
