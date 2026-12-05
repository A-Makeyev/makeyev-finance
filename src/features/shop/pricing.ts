/**
 * Pure shop price resolution.
 *
 * Money is stored and computed in integer agorot, then converted to ILS only
 * for display and for PayPal. A product may override the env base price and may
 * carry a temporary sale price with an end date. The sale only applies while it
 * is genuinely below the base price and not past its end date, so a bad edit
 * can never charge more than the normal price.
 *
 * This module is client-safe: the browser uses the same function on the price
 * fields the server already resolved, and the order endpoint recomputes every
 * figure from its own catalogue read. A displayed price is never trusted for
 * charging.
 */

export interface ShopPriceFields {
  /** Per-product base price in agorot; absent falls back to the env price. */
  priceAgorot?: number | null
  /** Temporary sale price in agorot; only used while below the base price. */
  salePriceAgorot?: number | null
  /** When the sale stops being valid. Absent means it does not expire. */
  saleEndsAt?: Date | string | null
}

export interface ShopDisplayPrice {
  /** The price actually charged, in ILS. */
  unitPrice: number
  /** The struck-through base price, or null when there is no active sale. */
  compareAtPrice: number | null
  /** Whole percent off, or null when there is no active sale. */
  percentOff: number | null
}

function positiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

export function agorotFromIls(value: number): number {
  return Math.round(value * 100)
}

export function ilsFromAgorot(value: number): number {
  return value / 100
}

function saleIsActive(
  saleAgorot: number | null | undefined,
  baseAgorot: number,
  endsAt: Date | null,
  now: Date,
): saleAgorot is number {
  if (!positiveInteger(saleAgorot) || saleAgorot >= baseAgorot) return false
  if (endsAt === null) return true
  return !Number.isNaN(endsAt.getTime()) && endsAt.getTime() > now.getTime()
}

/**
 * Resolves the price to display and charge for one product.
 *
 * `fallbackUnitPrice` is the env base price in ILS; a per-product agorot price
 * wins over it. Returns null when neither source has a usable price, so the UI
 * can say the price is not set rather than invent one.
 */
export function resolveShopPrice(
  fallbackUnitPrice: number | null,
  fields: ShopPriceFields = {},
  now: Date = new Date(),
): ShopDisplayPrice | null {
  const baseAgorot = positiveInteger(fields.priceAgorot)
    ? fields.priceAgorot
    : fallbackUnitPrice !== null && Number.isFinite(fallbackUnitPrice) && fallbackUnitPrice > 0
      ? agorotFromIls(fallbackUnitPrice)
      : null
  if (baseAgorot === null) return null

  const endsAt = fields.saleEndsAt ? new Date(fields.saleEndsAt) : null
  const saleAgorot = fields.salePriceAgorot ?? null
  if (!saleIsActive(saleAgorot, baseAgorot, endsAt, now)) {
    return { unitPrice: ilsFromAgorot(baseAgorot), compareAtPrice: null, percentOff: null }
  }

  return {
    unitPrice: ilsFromAgorot(saleAgorot),
    compareAtPrice: ilsFromAgorot(baseAgorot),
    percentOff: Math.round(((baseAgorot - saleAgorot) / baseAgorot) * 100),
  }
}

export type ParsedMoney = { ok: true; agorot: number | null } | { ok: false }

/**
 * Parses an admin price field. Empty means "not set" and returns null; a
 * value must be a positive amount with at most two decimals, capped so a typo
 * cannot create a million-shekel shirt.
 */
export function parseMoneyInput(raw: string): ParsedMoney {
  const text = raw.trim()
  if (text === '') return { ok: true, agorot: null }
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return { ok: false }
  const value = Number(text)
  if (!Number.isFinite(value) || value <= 0 || value > 1_000_000) return { ok: false }
  return { ok: true, agorot: agorotFromIls(value) }
}

/** A sale end date from `<input type="date">`, stored as end of that UTC day. */
export function parseSaleEndInput(raw: string): { ok: true; date: Date | null } | { ok: false } {
  const text = raw.trim()
  if (text === '') return { ok: true, date: null }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return { ok: false }
  const date = new Date(`${text}T23:59:59.999Z`)
  if (Number.isNaN(date.getTime())) return { ok: false }
  // Reject a rolled-over date such as 2026-02-31.
  if (date.toISOString().slice(0, 10) !== text) return { ok: false }
  return { ok: true, date }
}

/** The stored sale end as the date input's value, or an empty string. */
export function saleEndInputValue(value: Date | string | null | undefined): string {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}
