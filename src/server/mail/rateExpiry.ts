import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { formatDateOnly } from '@/lib/rateValidity'
import { escapeHtml, headerSafe } from './html'
import {
  MAIL_THEME,
  mailDirection,
  mailHeading,
  mailLink,
  mailRule,
  renderMailShell,
} from './theme'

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
  const dir = mailDirection(params.locale)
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
    const toneBg = isExpired ? MAIL_THEME.dangerBg : MAIL_THEME.warningBg
    const toneInk = isExpired ? MAIL_THEME.dangerInk : MAIL_THEME.warningInk

    const html = [
      `<div style="margin:0 0 12px;padding:16px 18px;background-color:${MAIL_THEME.soft};border:1px solid ${MAIL_THEME.line};border-radius:12px;">`,
      `<p style="margin:0 0 10px;font-size:16px;line-height:1.4;font-weight:700;color:${MAIL_THEME.ink};">${escapeHtml(alert.label)}</p>`,
      `<p style="margin:0 0 4px;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};"><strong style="color:${MAIL_THEME.ink};">${escapeHtml(copy.issueDate)}:</strong> ${escapeHtml(issue)}</p>`,
      `<p style="margin:0 0 4px;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};"><strong style="color:${MAIL_THEME.ink};">${escapeHtml(copy.expiryDate)}:</strong> ${escapeHtml(expiry)}</p>`,
      `<p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};"><strong style="color:${MAIL_THEME.ink};">${escapeHtml(daysLabel)}:</strong> ${escapeHtml(days)}</p>`,
      `<p style="margin:0 0 12px;padding:10px 12px;background-color:${toneBg};border-radius:8px;font-size:13px;line-height:1.5;font-weight:700;color:${toneInk};">${escapeHtml(warning)}</p>`,
      `<p style="margin:0;font-size:13px;line-height:1.6;">${mailLink(alert.link, copy.openLabel)}</p>`,
      '</div>',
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

  const html = renderMailShell({
    lang: params.locale,
    dir,
    title: copy.heading,
    maxWidth: 620,
    content: [
      mailHeading(copy.heading),
      `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;">${escapeHtml(copy.intro)}</p>`,
      ...blocks.map((block) => block.html),
      mailRule(),
      `<p style="margin:0 0 12px;font-size:13px;">${mailLink(params.unsubscribeUrl, copy.unsubscribeLink, { muted: true })}</p>`,
      `<p style="margin:0;font-size:12px;line-height:1.5;color:${MAIL_THEME.subtle};">${escapeHtml(copy.footer)}</p>`,
    ].join(''),
  })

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

  return { subject, html, text }
}
