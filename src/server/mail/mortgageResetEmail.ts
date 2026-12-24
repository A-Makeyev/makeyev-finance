import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { formatDateOnly } from '@/lib/rateValidity'
import { escapeHtml, headerSafe } from './html'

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
  const dir = params.locale === 'en' ? 'ltr' : 'rtl'
  const intlLocale = params.locale === 'en' ? 'en-US' : 'he-IL'
  const date = formatDateOnly(params.resetDate, intlLocale)
  const subject = headerSafe(interpolate(copy.subject, { label: params.label }))

  const rows: Array<[string, string]> = [
    [copy.labelLabel, params.label],
    [copy.resetDateLabel, date],
  ]

  const html = [
    `<!doctype html><html lang="${params.locale}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(copy.heading)}</title></head>`,
    '<body style="margin:0;padding:24px;background:#f5f6f8;font-family:system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#1b1f24;">',
    '<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e3e6ea;border-radius:14px;padding:24px;">',
    `<h1 style="margin:0 0 12px;font-size:20px;">${escapeHtml(copy.heading)}</h1>`,
    `<p style="margin:0 0 16px;font-size:15px;line-height:1.5;">${escapeHtml(copy.intro)}</p>`,
    ...rows.map(
      ([label, value]) =>
        `<p style="margin:0 0 8px;font-size:14px;line-height:1.6;"><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</p>`,
    ),
    `<p style="margin:0 0 16px;padding:12px;border:1px solid #e3e6ea;border-radius:8px;font-size:14px;line-height:1.6;">${escapeHtml(copy.disclaimer)}</p>`,
    `<p style="margin:0 0 4px;"><a href="${escapeHtml(params.link)}" rel="noopener noreferrer" style="font-size:14px;">${escapeHtml(copy.openProfile)}</a></p>`,
    `<p style="margin:0 0 4px;"><a href="${escapeHtml(params.preferencesUrl)}" rel="noopener noreferrer" style="font-size:14px;">${escapeHtml(copy.preferencesLink)}</a></p>`,
    `<p style="margin:0 0 14px;"><a href="${escapeHtml(params.unsubscribeUrl)}" rel="noopener noreferrer" style="font-size:14px;">${escapeHtml(copy.unsubscribeLink)}</a></p>`,
    `<p style="margin:0;font-size:12px;line-height:1.5;color:#5b6470;">${escapeHtml(copy.footer)}</p>`,
    '</div></body></html>',
  ].join('')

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
