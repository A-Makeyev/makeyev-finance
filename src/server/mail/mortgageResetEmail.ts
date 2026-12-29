import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { formatDateOnly } from '@/lib/rateValidity'
import { escapeHtml, headerSafe } from './html'
import {
  MAIL_THEME,
  mailButton,
  mailDirection,
  mailHeading,
  mailLink,
  renderMailShell,
} from './theme'

/**
 * Personal mortgage reset reminder email (Step 41).
 *
 * Sent only for a mortgage entry whose owner opted into the reminder for its
 * entered reset date. The email carries the entry label, the date and the
 * links only. It deliberately omits balances, rates, payments, track details
 * and every other financial field on the profile.
 */

export interface MortgageResetEmailParams {
  locale: 'he' | 'en'
  label: string
  resetDate: string
  link: string
  preferencesUrl: string
  unsubscribeUrl: string
}

export interface MortgageResetEmailContent {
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

export function buildMortgageResetEmail(
  params: MortgageResetEmailParams,
): MortgageResetEmailContent {
  const copy =
    params.locale === 'en'
      ? en.translation.alerts.mortgageEmail
      : he.translation.alerts.mortgageEmail
  const intlLocale = params.locale === 'en' ? 'en-US' : 'he-IL'
  const date = formatDateOnly(params.resetDate, intlLocale)
  const subject = headerSafe(interpolate(copy.subject, { label: params.label }))

  const rows: Array<[string, string]> = [
    [copy.labelLabel, params.label],
    [copy.resetDateLabel, date],
  ]

  const html = renderMailShell({
    lang: params.locale,
    dir: mailDirection(params.locale),
    title: copy.heading,
    content: [
      mailHeading(copy.heading),
      `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;">${escapeHtml(copy.intro)}</p>`,
      `<div style="margin:0 0 16px;padding:16px 18px;background-color:${MAIL_THEME.soft};border:1px solid ${MAIL_THEME.line};border-radius:12px;">`,
      ...rows.map(
        ([label, value]) =>
          `<p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:${MAIL_THEME.muted};"><strong style="color:${MAIL_THEME.ink};">${escapeHtml(label)}:</strong> ${escapeHtml(value)}</p>`,
      ),
      '</div>',
      `<div style="margin:0 0 20px;padding:14px 16px;background-color:${MAIL_THEME.soft};border:1px solid ${MAIL_THEME.line};border-radius:12px;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};">${escapeHtml(copy.disclaimer)}</div>`,
      `<p style="margin:0 0 16px;">${mailButton(params.link, copy.openProfile)}</p>`,
      `<p style="margin:0 0 6px;font-size:13px;line-height:1.6;">${mailLink(params.preferencesUrl, copy.preferencesLink)}</p>`,
      `<p style="margin:0 0 20px;font-size:13px;line-height:1.6;">${mailLink(params.unsubscribeUrl, copy.unsubscribeLink, { muted: true })}</p>`,
      `<p style="margin:0;font-size:12px;line-height:1.5;color:${MAIL_THEME.subtle};">${escapeHtml(copy.footer)}</p>`,
    ].join(''),
  })

  const text = [
    copy.heading,
    '',
    copy.intro,
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
    '',
    copy.disclaimer,
    '',
    `${copy.openProfile}: ${params.link}`,
    `${copy.preferencesLink}: ${params.preferencesUrl}`,
    `${copy.unsubscribeLink}: ${params.unsubscribeUrl}`,
    '',
    copy.footer,
  ].join('\n')

  return { subject, html, text }
}
