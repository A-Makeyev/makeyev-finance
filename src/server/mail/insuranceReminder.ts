import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { formatDateOnly } from '@/lib/rateValidity'
import type { InsurancePolicyType } from '@/server/profile/schema'
import { escapeHtml, headerSafe } from './html'
import {
  MAIL_THEME,
  mailButton,
  mailDirection,
  mailHeading,
  renderMailShell,
} from './theme'

/**
 * Insurance renewal reminder email (Step 40).
 *
 * Sent only for a policy the account owner opted into reminders for, to that
 * account's own address. The message carries the policy label, optional
 * provider and policy type, the renewal date and a link to the profile. It
 * deliberately omits coverage amounts, premiums and any other financial data.
 */

export interface InsuranceReminderEmailParams {
  locale: 'he' | 'en'
  label: string
  provider: string | null
  policyType: InsurancePolicyType | null
  renewalDate: string
  link: string
}

export interface InsuranceReminderEmailContent {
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

export function buildInsuranceReminderEmail(
  params: InsuranceReminderEmailParams,
): InsuranceReminderEmailContent {
  const copy =
    params.locale === 'en'
      ? en.translation.partners.insuranceEmail
      : he.translation.partners.insuranceEmail
  const policyTypes =
    params.locale === 'en'
      ? en.translation.financialProfile.policyTypes
      : he.translation.financialProfile.policyTypes
  const intlLocale = params.locale === 'en' ? 'en-US' : 'he-IL'
  const date = formatDateOnly(params.renewalDate, intlLocale)
  const policyTypeLabel = params.policyType ? policyTypes[params.policyType] : null

  const subject = headerSafe(interpolate(copy.subject, { label: params.label }))
  const rows: Array<[string, string]> = [
    [copy.labelLabel, params.label],
    ...(params.provider ? [[copy.providerLabel, params.provider] as [string, string]] : []),
    ...(policyTypeLabel ? [[copy.policyTypeLabel, policyTypeLabel] as [string, string]] : []),
    [copy.renewalDateLabel, date],
  ]

  const html = renderMailShell({
    lang: params.locale,
    dir: mailDirection(params.locale),
    title: copy.heading,
    content: [
      mailHeading(copy.heading),
      `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;">${escapeHtml(copy.intro)}</p>`,
      `<div style="margin:0 0 20px;padding:16px 18px;background-color:${MAIL_THEME.soft};border:1px solid ${MAIL_THEME.line};border-radius:12px;">`,
      ...rows.map(
        ([label, value]) =>
          `<p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:${MAIL_THEME.muted};"><strong style="color:${MAIL_THEME.ink};">${escapeHtml(label)}:</strong> ${escapeHtml(value)}</p>`,
      ),
      '</div>',
      `<p style="margin:0 0 20px;">${mailButton(params.link, copy.openProfile)}</p>`,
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
    `${copy.openProfile}: ${params.link}`,
    '',
    copy.footer,
  ].join('\n')

  return { subject, html, text }
}
