import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { escapeHtml } from './html'
import {
  MAIL_THEME,
  mailAlign,
  mailDirection,
  mailHeading,
  renderMailShell,
} from './theme'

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
  const direction = mailDirection(params.locale)
  const reference = escapeHtml(params.referenceId)
  const date = escapeHtml(formatReceivedAt(params.locale, params.receivedAt))

  const html = renderMailShell({
    lang: params.locale,
    dir: direction,
    title: copy.heading,
    content: [
      mailHeading(copy.heading),
      `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;">${interpolate(copy.intro, { reference, date })}</p>`,
      `<div style="margin:0 0 20px;padding:16px 18px;background-color:${MAIL_THEME.soft};border:1px solid ${MAIL_THEME.line};border-radius:12px;text-align:${mailAlign(direction)};">`,
      `<p style="margin:0;font-size:14px;line-height:1.65;color:${MAIL_THEME.ink};">${escapeHtml(copy.body)}</p>`,
      '</div>',
      `<p style="margin:0;font-size:14px;line-height:1.6;color:${MAIL_THEME.muted};">${escapeHtml(copy.closing)}</p>`,
    ].join(''),
  })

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
