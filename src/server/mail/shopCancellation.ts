import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { escapeHtml } from './html'

/**
 * The buyer's confirmation that an online cancellation notice was received.
 *
 * Pure: the caller supplies the order's language, the reference and the time
 * the notice was stored. The copy lives in the same Hebrew/English translation
 * files as the rest of the shop. Every dynamic value is escaped.
 */

export interface CancellationEmailParams {
  locale: 'he' | 'en'
  referenceId: string
  receivedAt: Date
}

export interface CancellationEmailContent {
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

/** Formats the notice time in Israel time, the zone the shop runs on. */
function formatReceivedAt(locale: 'he' | 'en', date: Date): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'he-IL', {
    dateStyle: locale === 'en' ? 'medium' : 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Jerusalem',
  }).format(date)
}

export function buildCancellationEmail(
  params: CancellationEmailParams,
): CancellationEmailContent {
  const shop = params.locale === 'en' ? en.translation.shop : he.translation.shop
  const copy = shop.email.cancellation
  const direction = params.locale === 'en' ? 'ltr' : 'rtl'
  const reference = escapeHtml(params.referenceId)
  const date = escapeHtml(formatReceivedAt(params.locale, params.receivedAt))

  const html = [
    `<div dir="${direction}" style="font-family: Arial, sans-serif; color: #18293C;">`,
    `<h1 style="font-size: 22px; margin: 0 0 12px;">${escapeHtml(copy.heading)}</h1>`,
    `<p style="margin: 0 0 12px;">${interpolate(copy.intro, { reference, date })}</p>`,
    `<p style="margin: 0 0 12px;">${escapeHtml(copy.body)}</p>`,
    `<p style="margin: 0;">${escapeHtml(copy.closing)}</p>`,
    '</div>',
  ].join('')

  const text = [
    copy.heading,
    '',
    interpolate(copy.intro, {
      reference: params.referenceId,
      date: formatReceivedAt(params.locale, params.receivedAt),
    }),
    '',
    copy.body,
    '',
    copy.closing,
  ].join('\n')

  return {
    subject: interpolate(copy.subject, { reference: params.referenceId }),
    html,
    text,
  }
}
