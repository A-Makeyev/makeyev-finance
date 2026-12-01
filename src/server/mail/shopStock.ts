import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { escapeHtml, headerSafe } from './html'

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
  const unsubscribe = escapeHtml(params.unsubscribeUrl)
  const actionUrl = escapeHtml(action.url)
  const intro = interpolate(escapeHtml(copy.intro), { design, size })
  const textIntro = interpolate(copy.intro, {
    design: params.designName,
    size: params.size,
  })

  const html = [
    `<div dir="${params.locale === 'en' ? 'ltr' : 'rtl'}" style="font-family: Arial, sans-serif; color: #18293C;">`,
    `<h1 style="font-size: 22px; margin: 0 0 12px;">${escapeHtml(copy.heading)}</h1>`,
    `<p style="margin: 0 0 16px;">${intro}</p>`,
    `<p style="margin: 0 0 8px;"><a href="${actionUrl}">${escapeHtml(action.label)}</a></p>`,
    `<p style="margin: 0 0 24px; font-size: 13px; color: #555555;">${escapeHtml(copy.hint)}</p>`,
    '<hr style="border: 0; border-top: 1px solid #cccccc; margin: 24px 0;" />',
    `<p style="margin: 0 0 4px; font-size: 13px;"><a href="${unsubscribe}">${escapeHtml(copy.unsubscribeLabel)}</a></p>`,
    `<p style="margin: 0; font-size: 12px; color: #777777;">${escapeHtml(copy.unsubscribeHint)}</p>`,
    '</div>',
  ].join('')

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
