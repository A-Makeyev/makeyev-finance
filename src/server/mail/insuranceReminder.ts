import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { formatDateOnly } from '@/lib/rateValidity'
import type { InsurancePolicyType } from '@/server/profile/schema'
import { escapeHtml, headerSafe } from './html'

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
  const dir = params.locale === 'en' ? 'ltr' : 'rtl'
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
    `<p style="margin:16px 0 4px;"><a href="${escapeHtml(params.link)}" rel="noopener noreferrer" style="color:#1b4b8f;font-size:14px;">${escapeHtml(copy.openProfile)}</a></p>`,
    `<p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:#5b6470;">${escapeHtml(copy.footer)}</p>`,
    '</div></body></html>',
  ].join('')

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
