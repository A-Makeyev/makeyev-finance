import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { escapeHtml, headerSafe } from './html'
import {
  MAIL_THEME,
  mailButton,
  mailDirection,
  mailHeading,
  mailLink,
  mailRule,
  renderMailShell,
} from './theme'

/**
 * The two back-in-stock mails.
 *
 * Confirmation proves the address belongs to the person who submitted it;
 * the back-in-stock mail is sent only after that confirmation. Both carry an
 * unsubscribe link. Copy lives in the normal translation files, and every
 * dynamic value, including the URLs, is escaped for its context.
 */

export interface StockEmailBase {
  locale: 'he' | 'en'
  designName: string
  size: string
  unsubscribeUrl: string
}

export interface StockConfirmationEmailParams extends StockEmailBase {
  confirmUrl: string
}

export interface StockBackEmailParams extends StockEmailBase {
  productUrl: string
}

export interface StockEmailContent {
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

function details(params: StockEmailBase) {
  const shop = params.locale === 'en' ? en.translation.shop : he.translation.shop
  const copy = shop.email
  return {
    design: escapeHtml(params.designName),
    size: escapeHtml(params.size),
    copy,
  }
}

function shell(params: StockEmailBase, action: { label: string; url: string }, copy: {
  heading: string
  intro: string
  hint: string
  unsubscribeLabel: string
  unsubscribeHint: string
}, design: string, size: string): { html: string; text: string } {
  const intro = interpolate(escapeHtml(copy.intro), { design, size })
  const textIntro = interpolate(copy.intro, {
    design: params.designName,
    size: params.size,
  })

  const html = renderMailShell({
    lang: params.locale,
    dir: mailDirection(params.locale),
    title: copy.heading,
    content: [
      mailHeading(copy.heading),
      `<p style="margin:0 0 20px;font-size:15px;line-height:1.65;">${intro}</p>`,
      `<p style="margin:0 0 8px;">${mailButton(action.url, action.label)}</p>`,
      `<p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:${MAIL_THEME.muted};">${escapeHtml(copy.hint)}</p>`,
      mailRule(),
      `<p style="margin:0 0 4px;font-size:13px;">${mailLink(params.unsubscribeUrl, copy.unsubscribeLabel, { muted: true })}</p>`,
      `<p style="margin:0;font-size:12px;line-height:1.5;color:${MAIL_THEME.subtle};">${escapeHtml(copy.unsubscribeHint)}</p>`,
    ].join(''),
  })

  const text = [
    copy.heading,
    '',
    textIntro,
    '',
    `${action.label}: ${action.url}`,
    copy.hint,
    '',
    `${copy.unsubscribeLabel}: ${params.unsubscribeUrl}`,
    copy.unsubscribeHint,
  ].join('\n')

  return { html, text }
}

export function buildStockConfirmationEmail(
  params: StockConfirmationEmailParams,
): StockEmailContent {
  const { copy, design, size } = details(params)
  const stock = copy.stockConfirm
  const body = shell(
    params,
    { label: stock.confirmLabel, url: params.confirmUrl },
    {
      heading: stock.heading,
      intro: stock.intro,
      hint: stock.confirmHint,
      unsubscribeLabel: stock.unsubscribeLabel,
      unsubscribeHint: stock.unsubscribeHint,
    },
    design,
    size,
  )
  const subject = interpolate(stock.subject, {
    design: headerSafe(params.designName),
    size: headerSafe(params.size),
  })

  return { subject, html: body.html, text: body.text }
}

export function buildStockBackEmail(params: StockBackEmailParams): StockEmailContent {
  const { copy, design, size } = details(params)
  const stock = copy.stockBack
  const body = shell(
    params,
    { label: stock.productLabel, url: params.productUrl },
    {
      heading: stock.heading,
      intro: stock.intro,
      hint: stock.productHint,
      unsubscribeLabel: stock.unsubscribeLabel,
      unsubscribeHint: stock.unsubscribeHint,
    },
    design,
    size,
  )
  const subject = interpolate(stock.subject, {
    design: headerSafe(params.designName),
    size: headerSafe(params.size),
  })

  return { subject, html: body.html, text: body.text }
}
