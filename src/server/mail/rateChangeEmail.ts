import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import type { AverageRateBucketId } from '@/lib/averageRates'
import type { RateChangeClassification, RateWatchSource } from '@/lib/rateSubscriptions'
import { formatDateOnly } from '@/lib/rateValidity'
import { escapeHtml, headerSafe } from './html'
import {
  MAIL_THEME,
  mailDirection,
  mailHeading,
  mailLink,
  renderMailShell,
} from './theme'

/**
 * Verified public rate-change digest email (Step 41).
 *
 * One message per subscription digest. Every change shows the watched source
 * and term bucket, old and new percentages, the percentage-point move, the
 * official as-of date, its classification (official published data), and the
 * source link. Copy states explicitly that a published benchmark does not
 * automatically change a bank offer or a borrower's contractual rate. The
 * footer links to alert preferences and a one-click token unsubscribe.
 */

export interface RateChangeEmailChange {
  source: RateWatchSource
  bucket: AverageRateBucketId | null
  oldValue: number
  newValue: number
  changePp: number
  asOf: string
  classification: RateChangeClassification
  sourceUrl: string
}

export interface RateChangeEmailParams {
  locale: 'he' | 'en'
  changes: RateChangeEmailChange[]
  preferencesUrl: string
  unsubscribeUrl: string
}

export interface RateChangeEmailContent {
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

function formatRate(value: number, locale: string): string {
  const number = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(value)
  return `${number}%`
}

function formatChange(value: number, locale: string): string {
  const sign = value > 0 ? '+' : ''
  const number = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(Math.abs(value))
  return `${value < 0 ? '-' : sign}${number} pp`
}

export function buildRateChangeEmail(params: RateChangeEmailParams): RateChangeEmailContent {
  const copy =
    params.locale === 'en'
      ? en.translation.alerts.rateEmail
      : he.translation.alerts.rateEmail
  const sources =
    params.locale === 'en' ? en.translation.alerts.sources : he.translation.alerts.sources
  const buckets =
    params.locale === 'en'
      ? en.translation.rates.buckets
      : he.translation.rates.buckets
  const intlLocale = params.locale === 'en' ? 'en-US' : 'he-IL'

  const subjectBase =
    params.changes.length === 1
      ? interpolate(copy.subjectSingle, {
          source: params.changes[0]?.bucket
            ? buckets[params.changes[0].bucket]
            : sources.prime,
        })
      : interpolate(copy.subjectDigest, { count: params.changes.length })
  const subject = headerSafe(subjectBase)

  const blocks = params.changes.map((change) => {
    const sourceLabel = sources[change.source]
    const trackLabel = change.bucket ? buckets[change.bucket] : copy.primeTrack
    const oldValue = formatRate(change.oldValue, intlLocale)
    const newValue = formatRate(change.newValue, intlLocale)
    const changeValue = formatChange(change.changePp, intlLocale)
    const asOf = formatDateOnly(change.asOf, intlLocale)
    const classification =
      change.classification === 'official' ? copy.officialLabel : copy.indicativeLabel
    const rows: Array<[string, string]> = [
      [copy.sourceLabel, sourceLabel],
      [copy.trackLabel, trackLabel],
      [copy.oldValueLabel, oldValue],
      [copy.newValueLabel, newValue],
      [copy.changeLabel, changeValue],
      [copy.asOfLabel, asOf],
      [copy.classificationLabel, classification],
    ]

    const html = [
      `<div style="margin:0 0 14px;padding:16px 18px;background-color:${MAIL_THEME.soft};border:1px solid ${MAIL_THEME.line};border-radius:12px;">`,
      `<p style="margin:0 0 10px;font-size:16px;line-height:1.4;font-weight:700;color:${MAIL_THEME.ink};">${escapeHtml(sourceLabel)} - ${escapeHtml(trackLabel)}</p>`,
      ...rows.map(
        ([label, value]) =>
          `<p style="margin:0 0 4px;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};"><strong style="color:${MAIL_THEME.ink};">${escapeHtml(label)}:</strong> ${escapeHtml(value)}</p>`,
      ),
      `<p style="margin:10px 0 0;font-size:13px;line-height:1.6;">${mailLink(change.sourceUrl, copy.sourceLinkLabel)}</p>`,
      '</div>',
    ].join('')

    const text = [
      `${sourceLabel} - ${trackLabel}`,
      ...rows.map(([label, value]) => `${label}: ${value}`),
      `${copy.sourceLinkLabel}: ${change.sourceUrl}`,
    ].join('\n')

    return { html, text }
  })

  const html = renderMailShell({
    lang: params.locale,
    dir: mailDirection(params.locale),
    title: copy.heading,
    maxWidth: 620,
    content: [
      mailHeading(copy.heading),
      `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;">${escapeHtml(copy.intro)}</p>`,
      ...blocks.map((block) => block.html),
      `<div style="margin:0 0 20px;padding:14px 16px;background-color:${MAIL_THEME.soft};border:1px solid ${MAIL_THEME.line};border-radius:12px;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};">${escapeHtml(copy.disclaimer)}</div>`,
      `<p style="margin:0 0 8px;font-size:13px;line-height:1.6;">${mailLink(params.preferencesUrl, copy.preferencesLink)}</p>`,
      `<p style="margin:0 0 20px;font-size:13px;line-height:1.6;">${mailLink(params.unsubscribeUrl, copy.unsubscribeLink, { muted: true })}</p>`,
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
    copy.disclaimer,
    '',
    `${copy.preferencesLink}: ${params.preferencesUrl}`,
    `${copy.unsubscribeLink}: ${params.unsubscribeUrl}`,
    '',
    copy.footer,
  ].join('\n')

  return { subject, html, text }
}
