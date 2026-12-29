import { SITE } from '@/config/siteConfig'
import { escapeHtml } from './html'

/**
 * Shared look for every HTML email the site sends.
 *
 * The palette matches the warm cream, navy and muted stone treatment used by
 * the shop mails: a rounded white card on a soft page, a small brand wordmark,
 * one dark pill CTA and quiet muted supporting text. Keeping the shell here
 * means auth, shop, alerts and advisor reminders cannot drift apart again.
 * Every value is inline because mail clients strip <style> blocks; the layout
 * uses presentation tables so older desktop clients still center the card.
 */
export const MAIL_THEME = {
  page: '#F5F2EC',
  card: '#FFFFFF',
  ink: '#18293C',
  muted: '#5F6B7A',
  subtle: '#7A8492',
  line: '#E4DED3',
  soft: '#FAF8F4',
  accent: '#0f5c4b',
  warningBg: '#FFF7E6',
  warningInk: '#8A5A00',
  dangerBg: '#FFF1EF',
  dangerInk: '#B42318',
} as const

export type MailDirection = 'ltr' | 'rtl'

export function mailDirection(locale: 'he' | 'en' | 'hebrew' | 'english'): MailDirection {
  return locale === 'en' || locale === 'english' ? 'ltr' : 'rtl'
}

export function mailAlign(direction: MailDirection): 'left' | 'right' {
  return direction === 'rtl' ? 'right' : 'left'
}

export interface MailShellParams {
  lang: 'he' | 'en'
  dir: MailDirection
  title: string
  content: string
  maxWidth?: number
}

/** Wraps one template's inner HTML in the shared branded card. */
export function renderMailShell(params: MailShellParams): string {
  const align = mailAlign(params.dir)
  const maxWidth = params.maxWidth ?? 560
  const wordmark = escapeHtml(SITE.name)

  return [
    '<!doctype html>',
    `<html lang="${params.lang}" dir="${params.dir}">`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(params.title)}</title>`,
    '</head>',
    `<body dir="${params.dir}" style="margin:0;padding:0;background-color:${MAIL_THEME.page};">`,
    `<table role="presentation" width="100%" dir="${params.dir}" cellpadding="0" cellspacing="0" border="0" style="background-color:${MAIL_THEME.page};">`,
    '<tr>',
    `<td dir="${params.dir}" style="padding:24px 12px;text-align:${align};">`,
    `<table role="presentation" width="100%" dir="${params.dir}" cellpadding="0" cellspacing="0" border="0" style="max-width:${maxWidth}px;margin:0 auto;background-color:${MAIL_THEME.card};border:1px solid ${MAIL_THEME.line};border-radius:16px;">`,
    '<tr>',
    `<td dir="${params.dir}" style="padding:28px 24px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.65;color:${MAIL_THEME.ink};text-align:${align};">`,
    `<p style="margin:0 0 22px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${MAIL_THEME.subtle};"><span dir="ltr">${wordmark}</span></p>`,
    params.content,
    '</td>',
    '</tr>',
    '</table>',
    '</td>',
    '</tr>',
    '</table>',
    '</body>',
    '</html>',
  ].join('')
}

export function mailHeading(text: string): string {
  return `<h1 style="margin:0 0 16px;font-size:22px;line-height:1.35;font-weight:700;color:${MAIL_THEME.ink};">${escapeHtml(text)}</h1>`
}

/**
 * One dark pill button. Block buttons span the card for a single primary
 * action (auth mails); inline buttons sit in the copy like the shop mails.
 */
export function mailButton(href: string, label: string, options: { block?: boolean } = {}): string {
  const layout = options.block
    ? 'display:block;width:100%;box-sizing:border-box;padding:13px 20px;border-radius:10px;text-align:center;'
    : 'display:inline-block;padding:11px 22px;border-radius:999px;line-height:1.35;'
  return (
    `<a href="${escapeHtml(href)}" style="${layout}background-color:${MAIL_THEME.ink};color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:600;">${escapeHtml(label)}</a>`
  )
}

export function mailLink(href: string, label: string, options: { muted?: boolean } = {}): string {
  const color = options.muted ? MAIL_THEME.muted : MAIL_THEME.ink
  const weight = options.muted ? '400' : '600'
  return `<a href="${escapeHtml(href)}" rel="noopener noreferrer" style="color:${color};font-weight:${weight};text-decoration:underline;">${escapeHtml(label)}</a>`
}

export function mailRule(): string {
  return `<hr style="border:0;border-top:1px solid ${MAIL_THEME.line};margin:24px 0;">`
}
