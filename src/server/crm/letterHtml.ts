import { en } from '@/i18n/en'
import { he } from '@/i18n/he'
import { CRM_QUICK_LINKS } from '@/config/crmQuickLinks'
import { formatCurrency, formatRatePercent } from '@/lib/format'
import { formatDateOnly } from '@/lib/rateValidity'
import type {
  BankLetterLocale,
  BankLetterOfficialLink,
  BankLetterSnapshot,
  MissingFieldToken,
} from './lettersSchema'

/**
 * Default draft text and printable HTML for Step 39 bank letters and packages.
 *
 * Everything here is a pure function of its inputs: the template version, the
 * locale, the stored letter fields and the frozen snapshot. Labels come from
 * the normal en/he translation files (`bankLetters.*`), every dynamic value is
 * escaped, and direction follows the locale. Missing snapshot values render
 * as an explicit localized marker, never as a guessed number.
 */

type Translation = typeof he.translation

function dictionary(locale: BankLetterLocale): Translation {
  return locale === 'en' ? en.translation : he.translation
}

function lookup(source: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((value, part) => {
    if (value && typeof value === 'object' && part in (value as Record<string, unknown>)) {
      return (value as Record<string, unknown>)[part]
    }
    return undefined
  }, source)
}

function interpolate(template: string, params: Record<string, string | number> = {}): string {
  return Object.entries(params).reduce(
    (result, [key, value]) => result.replaceAll(`{{${key}}}`, () => String(value)),
    template,
  )
}

export function letterText(
  locale: BankLetterLocale,
  key: string,
  params?: Record<string, string | number>,
): string {
  const value = lookup(dictionary(locale), `bankLetters.${key}`)
  if (typeof value !== 'string') {
    const fallback = lookup(dictionary(locale), key)
    return typeof fallback === 'string' ? interpolate(fallback, params) : key
  }
  return interpolate(value, params)
}

export function escapeLetterHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function intlLocale(locale: BankLetterLocale): string {
  return locale === 'en' ? 'en-US' : 'he-IL'
}

function moneyOrMissing(value: number | null, locale: BankLetterLocale): string {
  return value === null ? letterText(locale, 'template.missing') : formatCurrency(value)
}

function rateOrMissing(value: number | null, locale: BankLetterLocale): string {
  return value === null
    ? letterText(locale, 'template.missing')
    : `${formatRatePercent(value)}%`
}

function yearsOrMissing(value: number | null, locale: BankLetterLocale): string {
  return value === null ? letterText(locale, 'template.missing') : String(value)
}

function purposeLabel(locale: BankLetterLocale, purpose: BankLetterSnapshot['purpose']): string {
  if (purpose === null) return letterText(locale, 'template.missing')
  const key = `reports.purposes.${purpose}`
  return lookup(dictionary(locale), key) as string
}

function trackTypeLabel(locale: BankLetterLocale, type: string): string {
  const key = `calculator.trackTypes.${type}`
  const value = lookup(dictionary(locale), key)
  return typeof value === 'string' ? value : type
}

function dateOrMissing(value: string | null, locale: BankLetterLocale): string {
  if (value === null) return letterText(locale, 'template.missing')
  return formatDateOnly(value, intlLocale(locale))
}

/** Human labels for missing field tokens, used by the UI list and package. */
export function missingFieldLabel(locale: BankLetterLocale, token: MissingFieldToken): string {
  return letterText(locale, `missing.labels.${token}`)
}

/**
 * Builds the default editable subject and body from a snapshot, template
 * version v1. The advisor edits both before approval.
 */
export function buildDefaultLetterContent(
  snapshot: BankLetterSnapshot,
  locale: BankLetterLocale,
): { subject: string; body: string } {
  const missing = letterText(locale, 'template.missing')
  const subject =
    snapshot.mixLabel === null
      ? letterText(locale, 'template.subjectFallback')
      : letterText(locale, 'template.subject', { mix: snapshot.mixLabel })

  const client = snapshot.clientName ?? missing
  const lines: string[] = [
    letterText(locale, 'template.greeting'),
    letterText(locale, 'template.intro', { client }),
    letterText(locale, 'template.propertyValue', {
      value: moneyOrMissing(snapshot.propertyValue, locale),
    }),
    letterText(locale, 'template.requestedLoan', {
      value: moneyOrMissing(snapshot.requestedLoan, locale),
    }),
    letterText(locale, 'template.monthlyPayment', {
      value: moneyOrMissing(snapshot.monthlyPayment, locale),
    }),
    letterText(locale, 'template.purpose', {
      value: purposeLabel(locale, snapshot.purpose),
    }),
    letterText(locale, 'template.approvalDate', {
      value: dateOrMissing(snapshot.approvalDate, locale),
    }),
  ]

  if (snapshot.tracks.length === 0) {
    lines.push(letterText(locale, 'template.tracksEmpty'))
  } else {
    snapshot.tracks.forEach((track, index) => {
      lines.push(
        letterText(locale, 'template.trackLine', {
          index: index + 1,
          type: trackTypeLabel(locale, track.type),
          amount: moneyOrMissing(track.amount, locale),
          rate: rateOrMissing(track.annualRatePercent, locale),
          years: yearsOrMissing(track.years, locale),
        }),
      )
    })
  }

  lines.push(
    letterText(locale, 'template.checklistLine', {
      verified: snapshot.checklist.verified,
      requiredMissing: snapshot.checklist.requiredMissing,
    }),
  )
  lines.push(letterText(locale, 'template.closing'))

  return { subject, body: lines.join('\n\n') }
}

function documentShell(locale: BankLetterLocale, title: string, bodyHtml: string): string {
  const dir = locale === 'he' ? 'rtl' : 'ltr'
  return `<!doctype html>
<html lang="${locale}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeLetterHtml(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; font-family: Arial, "Segoe UI", sans-serif; color: #1b1f23; background: #ffffff; line-height: 1.55; }
  main { max-width: 820px; margin: 0 auto; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 17px; margin: 24px 0 8px; }
  p { margin: 0 0 10px; white-space: pre-wrap; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0 16px; }
  th, td { border: 1px solid #c9cfd6; padding: 6px 8px; text-align: start; vertical-align: top; }
  th { background: #f2f4f6; font-weight: 600; }
  .meta { font-size: 12px; color: #5a636d; margin: 0 0 16px; }
  .notice { border: 1px solid #c9cfd6; background: #f8f9fa; padding: 10px 12px; font-size: 13px; margin: 16px 0; }
  .letter { border: 1px solid #c9cfd6; padding: 18px; margin: 12px 0 20px; }
  .letter p { white-space: pre-wrap; }
  ul { padding-inline-start: 20px; margin: 6px 0 12px; }
</style>
</head>
<body>
<main>
${bodyHtml}
</main>
</body>
</html>
`
}

export interface LetterRenderInput {
  recipient: string
  subject: string
  body: string
  locale: BankLetterLocale
  snapshot: BankLetterSnapshot
  templateVersion: string
  approvedAt: string | null
}

/** Renders the letter itself as an HTML fragment, used by the letter and package. */
function letterSectionHtml(input: LetterRenderInput): string {
  const dateText = formatDateOnly(input.snapshot.capturedAt.slice(0, 10), intlLocale(input.locale))
  const metaParts = [letterText(input.locale, 'document.dateLabel', { date: dateText })]
  if (input.recipient.trim()) {
    metaParts.push(
      letterText(input.locale, 'document.recipientLine', { recipient: input.recipient.trim() }),
    )
  }
  metaParts.push(
    letterText(input.locale, 'document.templateLine', { version: input.templateVersion }),
  )
  if (input.approvedAt) {
    metaParts.push(
      letterText(input.locale, 'document.approvedLine', {
        date: formatDateOnly(input.approvedAt.slice(0, 10), intlLocale(input.locale)),
      }),
    )
  }
  const body = escapeLetterHtml(input.body).replace(/\n/g, '<br>')
  return `<article class="letter">
<h1>${escapeLetterHtml(input.subject)}</h1>
<p class="meta">${escapeLetterHtml(metaParts.join(' ~ '))}</p>
<p>${body}</p>
</article>`
}

/** Standalone printable HTML for one letter (preview and hash input). */
export function renderBankLetterHtml(input: LetterRenderInput): string {
  return documentShell(
    input.locale,
    input.subject,
    `<p class="meta">${escapeLetterHtml(input.subject)}</p>\n${letterSectionHtml(input)}`,
  )
}

export interface PackageRenderInput extends LetterRenderInput {
  snapshotHash: string | null
  contentHash: string | null
  officialLink: BankLetterOfficialLink | null
}

function snapshotTableHtml(input: PackageRenderInput): string {
  const { locale, snapshot } = input
  const rows: Array<[string, string]> = [
    [letterText(locale, 'document.rows.clientName'), snapshot.clientName ?? letterText(locale, 'template.missing')],
    [letterText(locale, 'document.rows.mixLabel'), snapshot.mixLabel ?? letterText(locale, 'template.missing')],
    [letterText(locale, 'document.rows.propertyValue'), moneyOrMissing(snapshot.propertyValue, locale)],
    [letterText(locale, 'document.rows.equity'), moneyOrMissing(snapshot.equity, locale)],
    [letterText(locale, 'document.rows.income'), moneyOrMissing(snapshot.income, locale)],
    [letterText(locale, 'document.rows.requestedLoan'), moneyOrMissing(snapshot.requestedLoan, locale)],
    [letterText(locale, 'document.rows.monthlyPayment'), moneyOrMissing(snapshot.monthlyPayment, locale)],
    [letterText(locale, 'document.rows.purpose'), purposeLabel(locale, snapshot.purpose)],
    [letterText(locale, 'document.rows.approvalDate'), dateOrMissing(snapshot.approvalDate, locale)],
  ]
  const rowHtml = rows
    .map(
      ([label, value]) =>
        `<tr><th scope="row">${escapeLetterHtml(label)}</th><td>${escapeLetterHtml(value)}</td></tr>`,
    )
    .join('\n')
  return `<table>\n${rowHtml}\n</table>`
}

function tracksTableHtml(input: PackageRenderInput): string {
  const { locale, snapshot } = input
  const header = `<tr><th>${escapeLetterHtml(letterText(locale, 'document.tracks.index'))}</th><th>${escapeLetterHtml(letterText(locale, 'document.tracks.type'))}</th><th>${escapeLetterHtml(letterText(locale, 'document.tracks.amount'))}</th><th>${escapeLetterHtml(letterText(locale, 'document.tracks.rate'))}</th><th>${escapeLetterHtml(letterText(locale, 'document.tracks.years'))}</th></tr>`
  const rows = snapshot.tracks
    .map(
      (track, index) =>
        `<tr><td>${index + 1}</td><td>${escapeLetterHtml(trackTypeLabel(locale, track.type))}</td><td>${escapeLetterHtml(moneyOrMissing(track.amount, locale))}</td><td>${escapeLetterHtml(rateOrMissing(track.annualRatePercent, locale))}</td><td>${escapeLetterHtml(yearsOrMissing(track.years, locale))}</td></tr>`,
    )
    .join('\n')
  return `<table>\n${header}\n${rows}\n</table>`
}

function checklistTableHtml(input: PackageRenderInput): string {
  const { locale, snapshot } = input
  const rows: Array<[string, number]> = [
    [letterText(locale, 'document.checklist.requested'), snapshot.checklist.requested],
    [letterText(locale, 'document.checklist.received'), snapshot.checklist.received],
    [letterText(locale, 'document.checklist.needsCorrection'), snapshot.checklist.needsCorrection],
    [letterText(locale, 'document.checklist.verified'), snapshot.checklist.verified],
    [letterText(locale, 'document.checklist.cancelled'), snapshot.checklist.cancelled],
    [letterText(locale, 'document.checklist.requiredMissing'), snapshot.checklist.requiredMissing],
  ]
  const rowHtml = rows
    .map(
      ([label, value]) =>
        `<tr><th scope="row">${escapeLetterHtml(label)}</th><td>${value}</td></tr>`,
    )
    .join('\n')
  return `<table>\n${rowHtml}\n</table>`
}

function channelsHtml(input: PackageRenderInput): string {
  const { locale, officialLink } = input
  const items: string[] = []
  if (officialLink) {
    items.push(
      `<li><a href="${escapeLetterHtml(officialLink.url)}">${escapeLetterHtml(officialLink.title)}</a></li>`,
    )
  }
  for (const link of CRM_QUICK_LINKS) {
    const label = letterText(locale, link.labelKey)
    items.push(`<li><a href="${escapeLetterHtml(link.url)}">${escapeLetterHtml(label)}</a></li>`)
  }
  return `<ul>\n${items.join('\n')}\n</ul>`
}

/**
 * Self-contained printable package: approved letter, deal summary, document
 * checklist summary, approval metadata and official channel links. No uploaded
 * file bytes are embedded.
 */
export function renderBankPackageHtml(input: PackageRenderInput): string {
  const { locale, snapshot } = input
  const parts: string[] = [
    `<h1>${escapeLetterHtml(letterText(locale, 'document.packageTitle'))}</h1>`,
    `<p class="meta">${escapeLetterHtml(
      [
        letterText(locale, 'document.templateLine', { version: input.templateVersion }),
        letterText(locale, 'document.capturedLine', {
          date: formatDateOnly(snapshot.capturedAt.slice(0, 10), intlLocale(locale)),
        }),
        input.approvedAt
          ? letterText(locale, 'document.approvedLine', {
              date: formatDateOnly(input.approvedAt.slice(0, 10), intlLocale(locale)),
            })
          : '',
      ]
        .filter(Boolean)
        .join(' ~ '),
    )}</p>`,
    letterSectionHtml(input),
    `<h2>${escapeLetterHtml(letterText(locale, 'document.summaryHeading'))}</h2>`,
    snapshotTableHtml(input),
    `<h2>${escapeLetterHtml(letterText(locale, 'document.tracksHeading'))}</h2>`,
    tracksTableHtml(input),
    `<h2>${escapeLetterHtml(letterText(locale, 'document.checklistHeading'))}</h2>`,
    checklistTableHtml(input),
    `<h2>${escapeLetterHtml(letterText(locale, 'document.channelsHeading'))}</h2>`,
    `<p>${escapeLetterHtml(letterText(locale, 'document.channelsHint'))}</p>`,
    channelsHtml(input),
    `<div class="notice">${escapeLetterHtml(letterText(locale, 'document.notice'))}</div>`,
  ]
  if (input.snapshotHash) {
    parts.push(
      `<p class="meta">${escapeLetterHtml(
        letterText(locale, 'document.hashesLine', {
          snapshot: input.snapshotHash.slice(0, 16),
          content: (input.contentHash ?? '').slice(0, 16),
        }),
      )}</p>`,
    )
  }
  return documentShell(locale, letterText(locale, 'document.packageTitle'), parts.join('\n'))
}

export function letterFilename(id: string): string {
  return `bank-letter-${id}.html`
}

export function packageFilename(id: string): string {
  return `bank-package-${id}.html`
}
