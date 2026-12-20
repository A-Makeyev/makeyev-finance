const currencyFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
})

/**
 * Market-norm fee percents (before VAT): realtor commission and the lawyer
 * fee. A fee typed above its norm gets a red ❌ warning in the summary notes.
 * These mirror DEFAULT_REALTOR_PERCENT / DEFAULT_LAWYER_PERCENT in
 * amortization.ts - kept local to avoid a lib cross-import.
 */
export type FeeKind = 'realtor' | 'lawyer'
export const FEE_NORM_PERCENT: Record<FeeKind, number> = { realtor: 2, lawyer: 0.5 }

/**
 * Whether a fee percent is strictly above its market norm. A blank field
 * falls back to the norm itself (the store prices it at the default), so it
 * is never above; an explicitly typed 0 ("no fee") is never above either.
 */
export function isFeeAboveNorm(kind: FeeKind, percentText: string): boolean {
  if (percentText.trim() === '') return false
  const value = Number(percentText.replace(',', '.'))
  return Number.isFinite(value) && value > FEE_NORM_PERCENT[kind]
}

/**
 * Shekel display in one fixed visual order in both locales: sign before the
 * digits and the currency symbol after them ("-10,915 ₪"). The whole amount is
 * wrapped in an LTR isolate so an RTL line cannot move the minus to the far
 * end or push the symbol in front of the number.
 *
 * Guards against NaN/Infinity so a bad value can never render literal
 * "NaN ₪" / "∞ ₪" - it degrades to 0, matching amortization.ts.
 */
export function formatCurrency(value: number): string {
  const safe = Number.isFinite(value) ? value : 0
  const amount = currencyFormatter.format(Math.abs(safe))
  const sign = safe < 0 && amount !== '0' ? '-' : ''
  return `\u2066${sign}${amount} ₪\u2069`
}

/**
 * Signed currency for a delta. The sign stays before the number and the
 * currency symbol after it, inside the same LTR isolate as formatCurrency, so
 * an RTL line cannot flip "-184,322 ₪" into "184,322 ₪-".
 */
export function formatSignedCurrency(value: number): string {
  if (!Number.isFinite(value) || value === 0) return formatCurrency(0)
  const amount = currencyFormatter.format(Math.abs(value))
  if (amount === '0') return formatCurrency(0)
  return `\u2066${value > 0 ? '+' : '-'}${amount} ₪\u2069`
}

/**
 * Legacy inputs displayed amounts with en-US grouping (comma separators),
 * deliberately different from the he-IL currency formatter.
 */
export function formatGroupedNumber(value: number): string {
  return (Number.isFinite(value) ? value : 0).toLocaleString('en-US')
}

/** Parses user-typed money text: strips ₪ signs, commas and whitespace. */
export function parseAmountText(raw: string): number {
  return Number(raw.replace(/[₪,\s]/g, '')) || 0
}

export interface AmountCaretResult {
  text: string
  caret: number | null
}

/**
 * Pure port of the legacy `formatAmountInput` (src/calculator.js:66-90):
 * - keeps digits and a single dot only,
 * - applies en-US thousands grouping to the integer part,
 * - restores the caret so the same count of digit/dot characters sits before
 *   it as before the reformat (cursor stability while typing).
 * `caret === null` skips caret computation (unfocused updates).
 */
export function formatAmountWithCaret(raw: string, caret: number | null): AmountCaretResult {
  if (caret !== null) {
    const digitsBeforeCursor = raw.slice(0, caret).replace(/[^0-9.]/g, '').length
    const text = sanitizeAmountText(raw)
    if (!text) return { text: '', caret: 0 }

    let counted = 0
    let position = text.length
    for (let index = 0; index < text.length; index++) {
      if (/[0-9.]/.test(text[index])) counted++
      if (counted >= digitsBeforeCursor) {
        position = index + 1
        break
      }
    }
    return { text, caret: position }
  }
  return { text: sanitizeAmountText(raw), caret: null }
}

/** Non-caret half of the legacy formatter: grouping + single-dot enforcement. */
function sanitizeAmountText(raw: string): string {
  let numericValue = raw.replace(/[^0-9.]/g, '')
  if (!numericValue) return ''
  const firstDot = numericValue.indexOf('.')
  if (firstDot !== -1) {
    numericValue =
      numericValue.slice(0, firstDot + 1) + numericValue.slice(firstDot + 1).replace(/\./g, '')
  }
  const [integerPart, decimalPart] = numericValue.split('.')
  const formattedInteger = integerPart ? Number(integerPart).toLocaleString('en-US') : '0'
  return decimalPart !== undefined ? `${formattedInteger}.${decimalPart}` : formattedInteger
}

/**
 * Percent display rounded to max 2 decimals, trailing zeros trimmed
 * (e.g. 1.21231 → "1.21", 8.271 → "8.27", 4.50 → "4.5", 5.75 → "5.75").
 * User decision: the 2-decimal cap applies everywhere, tiny rates included
 * (0.0372 → "0.04"), so no display ever shows three decimals.
 */
export function formatRatePercent(percent: number): string {
  if (!Number.isFinite(percent)) return '0'
  return percent.toFixed(2).replace(/\.?0+$/, '')
}

/**
 * Payback ratio display (total repaid ÷ principal), e.g. 1.0617 → "1.0617",
 * 1 → "1". Four decimals keep the guide's figures (1.0617, 1.1422) intact
 * while trimming trailing zeros.
 */
export function formatRatio(value: number): string {
  if (!Number.isFinite(value)) return '0'
  return value.toFixed(4).replace(/\.?0+$/, '')
}

/** Digits-only clamp for the track-years field (legacy constrainTrackYears). */
export function constrainYearsText(raw: string, maximumYears: number): string {
  const digits = raw.replace(/[^0-9]/g, '')
  if (!digits) return ''
  let years = Number(digits)
  if (years > maximumYears) years = maximumYears
  if (years < 1) years = 1
  return String(years)
}
