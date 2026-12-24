import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { formatDateOnly } from '@/lib/rateValidity'
import { escapeHtml, headerSafe } from './html'

/**
 * Rate-expiry alert email.
 *
 * One digest per account lists every due saved offer with its explicit issue
 * date, last valid day and actionable next step. Copy lives in the normal
 * translation files in both enabled languages; every dynamic value, including
 * user labels and links, is escaped. The email is transactional: the account
 * owner saved the offer and the alert only fires near the 24-day expiry.
 */

export interface RateExpiryEmailAlert {
  label: string
  issueDate: string
  expiryDate: string
  stage: 'expiring' | 'expired'
  daysRemaining: number
  link: string
}

export interface RateExpiryEmailParams {
  locale: 'he' | 'en'
  alerts: RateExpiryEmailAlert[]
  unsubscribeUrl: string
}

export interface RateExpiryEmailContent {
  subject: string
  html: string
  text: string
}

function interpolate(template: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{{${key}}}`, String(value)),
    template,
  )
}

function intlLocale(locale: 'he' | 'en'): string {
  return locale === 'en' ? 'en-US' : 'he-IL'
}

export function buildRateExpiryEmail(params: RateExpiryEmailParams): RateExpiryEmailContent {
  const copy = params.locale === 'en' ? en.translation.rateAlerts.email : he.translation.rateAlerts.email
  const warnings =
    params.locale === 'en' ? en.translation.calculator.warnings : he.translation.calculator.warnings
  const dir = params.locale === 'en' ? 'ltr' : 'rtl'
  const lang = params.locale
  const locale = intlLocale(params.locale)
  const allExpiring = params.alerts.every((alert) => alert.stage === 'expiring')
  const allExpired = params.alerts.every((alert) => alert.stage === 'expired')
  const subject = headerSafe(
    allExpiring ? copy.subjectExpiring : allExpired ? copy.subjectExpired : copy.subjectMixed,
  )

  const blocks = params.alerts.map((alert) => {
    const issue = formatDateOnly(alert.issueDate, locale)
    const expiry = formatDateOnly(alert.expiryDate, locale)
    const isExpired = alert.stage === 'expired'
    const daysLabel = isExpired ? copy.daysOverdue : copy.daysRemaining
    const days = interpolate(copy.daysValue, { days: Math.abs(alert.daysRemaining) })
    const warningTemplate = isExpired ? warnings.rateExpired : warnings.rateExpiring
    const warning = interpolate(warningTemplate, { date: expiry })

    const html = [
      `<div style="border: 1px solid #d7dde3; border-radius: 6px; padding: 12px 14px; margin: 0 0 12px;">`,
      `<p style="margin: 0 0 8px; font-size: 16px; font-weight: 700;">${escapeHtml(alert.label)}</p>`,
      `<p style="margin: 0 0 4px; font-size: 14px;"><strong>${escapeHtml(copy.issueDate)}:</strong> ${escapeHtml(issue)}</p>`,
      `<p style="margin: 0 0 4px; font-size: 14px;"><strong>${escapeHtml(copy.expiryDate)}:</strong> ${escapeHtml(expiry)}</p>`,
      `<p style="margin: 0 0 8px; font-size: 14px;"><strong>${escapeHtml(daysLabel)}:</strong> ${escapeHtml(days)}</p>`,
      `<p style="margin: 0 0 10px; font-size: 14px; font-weight: 700; color: ${isExpired ? '#b42318' : '#8a5a00'};">${escapeHtml(warning)}</p>`,
      `<p style="margin: 0;"><a href="${escapeHtml(alert.link)}">${escapeHtml(copy.openLabel)}</a></p>`,
      `</div>`,
    ].join('')

    const text = [
      alert.label,
      `${copy.issueDate}: ${issue}`,
      `${copy.expiryDate}: ${expiry}`,
      `${daysLabel}: ${days}`,
      warning,
      `${copy.openLabel}: ${alert.link}`,
    ].join('\n')

    return { html, text }
  })

  const html = [
    `<div dir="${dir}" style="font-family: Arial, sans-serif; color: #18293C; max-width: 640px;">`,
    `<h1 style="font-size: 22px; margin: 0 0 12px;">${escapeHtml(copy.heading)}</h1>`,
    `<p style="margin: 0 0 16px; font-size: 14px;">${escapeHtml(copy.intro)}</p>`,
    ...blocks.map((block) => block.html),
    `<p style="margin: 16px 0 0; font-size: 13px;"><a href="${escapeHtml(params.unsubscribeUrl)}" rel="noopener noreferrer">${escapeHtml(copy.unsubscribeLink)}</a></p>`,
    `<p style="margin: 20px 0 0; font-size: 12px; color: #777777;">${escapeHtml(copy.footer)}</p>`,
    '</div>',
  ].join('')

  const text = [
    copy.heading,
    '',
    copy.intro,
    '',
    ...blocks.map((block) => block.text),
    '',
    `${copy.unsubscribeLink}: ${params.unsubscribeUrl}`,
    '',
    copy.footer,
  ].join('\n\n')

  return {
    subject,
    html: `<html lang="${lang}" dir="${dir}"><body style="margin: 0; padding: 16px; background: #ffffff;">${html}</body></html>`,
    text,
  }
}
