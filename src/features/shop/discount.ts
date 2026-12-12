/**
 * Pure discount-code validation and totals.
 *
 * One code per order. A code applies to the subtotal after sale prices, never
 * to shipping, except a free-shipping code which waives shipping only. Money is
 * handled in integer agorot and converted back to ILS once, so no percent
 * calculation leaves floating-point residue in a total.
 *
 * The browser uses these helpers for display only. The order endpoint reads the
 * code document itself and recomputes the same figures before charging.
 */

export const SHOP_DISCOUNT_KINDS = ['percent', 'fixed', 'free_shipping'] as const

export type ShopDiscountKind = (typeof SHOP_DISCOUNT_KINDS)[number]

export interface ShopDiscountRule {
  kind: ShopDiscountKind
  /** Percent points (1-100) or an amount in agorot; unused for free shipping. */
  value: number
  /** The subtotal the code requires, in agorot. 0 means no minimum. */
  minSubtotalAgorot: number
  /**
   * Product slugs the code applies to. Absent means every product; an empty
   * list means no product at all, which the admin sees as a code that applies
   * to nothing. The discount and the minimum-spend check only count eligible
   * lines.
   */
  productIds?: readonly string[]
}

/** True when the code may be used on this product. */
export function shopDiscountCoversProduct(
  rule: Pick<ShopDiscountRule, 'productIds'>,
  productId: string,
): boolean {
  const ids = rule.productIds
  return ids === undefined || ids.includes(productId)
}

/**
 * The subtotal the code may discount: only the lines for assigned products,
 * or every line when the code is not scoped. Money stays in ILS here because
 * the caller already prices its lines in ILS.
 */
export function shopDiscountEligibleSubtotal(
  rule: Pick<ShopDiscountRule, 'productIds'>,
  lines: ReadonlyArray<{ productId: string; unitPrice: number; quantity: number }>,
): number {
  return lines.reduce(
    (sum, line) =>
      shopDiscountCoversProduct(rule, line.productId)
        ? sum + line.unitPrice * line.quantity
        : sum,
    0,
  )
}

export interface ShopDiscountTotals {
  /** The priced lines, after sale prices, in ILS. */
  subtotal: number
  /** The amount the code took off, in ILS. Zero for free shipping. */
  discount: number
  /** What the buyer pays for shipping after the code, in ILS. */
  shipping: number
  /** The amount sent to PayPal, in ILS. */
  total: number
}

export type ShopDiscountFailure =
  | 'not_found'
  | 'inactive'
  | 'not_started'
  | 'expired'
  | 'min_subtotal'
  | 'not_applicable'
  | 'invalid'

export function isShopDiscountKind(value: unknown): value is ShopDiscountKind {
  return typeof value === 'string' && (SHOP_DISCOUNT_KINDS as readonly string[]).includes(value)
}

/**
 * A code is stored and compared uppercase, with no spaces. Two to 32 characters
 * of A-Z, digits and hyphens: the same alphabet the bag input shows, kept
 * narrow so a code can never double as a URL or a query fragment.
 */
export function normalizeShopDiscountCode(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const code = value.trim().toUpperCase()
  return /^[A-Z0-9-]{2,32}$/.test(code) ? code : null
}

/** Percent entered in the admin form: a whole number from 1 to 100. */
export function parseDiscountPercentInput(raw: string): number | null {
  const text = raw.trim()
  if (!/^\d{1,3}$/.test(text)) return null
  const value = Number(text)
  return Number.isInteger(value) && value >= 1 && value <= 100 ? value : null
}

/**
 * A whole positive count for max redemptions / per-user limit, or null for no
 * limit. The cap is low enough that a typo cannot overflow the counter.
 */
export function parseDiscountLimitInput(raw: string): { ok: true; value: number | null } | { ok: false } {
  const text = raw.trim()
  if (text === '') return { ok: true, value: null }
  if (!/^\d{1,6}$/.test(text)) return { ok: false }
  const value = Number(text)
  if (!Number.isInteger(value) || value < 1 || value > 100_000) return { ok: false }
  return { ok: true, value }
}

/** A date-only admin field, at the start or the end of that UTC day. */
export function parseDiscountDateInput(
  raw: string,
  boundary: 'start' | 'end',
): { ok: true; date: Date | null } | { ok: false } {
  const text = raw.trim()
  if (text === '') return { ok: true, date: null }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return { ok: false }
  const clock = boundary === 'start' ? 'T00:00:00.000Z' : 'T23:59:59.999Z'
  const date = new Date(`${text}${clock}`)
  if (Number.isNaN(date.getTime())) return { ok: false }
  // Reject a rolled-over date such as 2026-02-31.
  if (date.toISOString().slice(0, 10) !== text) return { ok: false }
  return { ok: true, date }
}

/** Why the rule cannot be used with this subtotal right now, or null if it can. */
export function shopDiscountFailure(
  rule: ShopDiscountRule & {
    active: boolean
    startsAt: Date | null
    endsAt: Date | null
  },
  subtotal: number,
  now: Date = new Date(),
  eligibleSubtotal: number = subtotal,
): ShopDiscountFailure | null {
  if (!rule.active) return 'inactive'
  if (rule.startsAt && rule.startsAt.getTime() > now.getTime()) return 'not_started'
  if (rule.endsAt && rule.endsAt.getTime() <= now.getTime()) return 'expired'

  if (!isShopDiscountKind(rule.kind)) return 'invalid'
  if (rule.kind === 'percent' && !(Number.isInteger(rule.value) && rule.value >= 1 && rule.value <= 100)) {
    return 'invalid'
  }
  if (rule.kind === 'fixed' && !(Number.isInteger(rule.value) && rule.value > 0)) return 'invalid'
  if (rule.kind === 'free_shipping' && rule.value !== 0) return 'invalid'

  if (!Number.isFinite(rule.minSubtotalAgorot) || rule.minSubtotalAgorot < 0) return 'invalid'

  // A scoped code needs at least one eligible line. Without this a cart of
  // unrelated products would pass the minimum check and get a discount on
  // nothing. An absent list means every product; an empty list means none.
  const scoped = rule.productIds !== undefined
  const eligibleAgorot = Math.round(eligibleSubtotal * 100)
  if (scoped && (!Number.isFinite(eligibleAgorot) || eligibleAgorot <= 0)) {
    return 'not_applicable'
  }
  if (rule.minSubtotalAgorot > 0) {
    const subtotalAgorot = scoped ? eligibleAgorot : Math.round(subtotal * 100)
    if (!Number.isFinite(subtotalAgorot) || subtotalAgorot < rule.minSubtotalAgorot) {
      return 'min_subtotal'
    }
  }
  return null
}

/**
 * Applies a valid rule to a priced cart. Returns null for an invalid amount or
 * rule, so a caller cannot display or charge a nonsense total. The discount is
 * capped at the eligible subtotal (and so at the cart subtotal), which keeps
 * every result non-negative. A scoped code only discounts the lines for the
 * products it is assigned to; the rest of the cart still pays full price.
 */
export function applyShopDiscount(
  subtotal: number,
  shipping: number,
  rule: ShopDiscountRule,
  eligibleSubtotal: number = subtotal,
): ShopDiscountTotals | null {
  const subtotalAgorot = Math.round(subtotal * 100)
  const eligibleAgorot = Math.round(eligibleSubtotal * 100)
  const shippingAgorot = Math.round(shipping * 100)
  if (
    !Number.isFinite(subtotal) ||
    !Number.isFinite(eligibleSubtotal) ||
    !Number.isFinite(shipping) ||
    subtotal < 0 ||
    eligibleSubtotal < 0 ||
    shipping < 0 ||
    !Number.isInteger(subtotalAgorot) ||
    !Number.isInteger(eligibleAgorot) ||
    !Number.isInteger(shippingAgorot)
  ) {
    return null
  }
  if (!isShopDiscountKind(rule.kind)) return null

  let discountAgorot = 0
  let chargedShippingAgorot = shippingAgorot

  if (rule.kind === 'percent') {
    if (!Number.isInteger(rule.value) || rule.value < 1 || rule.value > 100) return null
    discountAgorot = Math.round((Math.min(eligibleAgorot, subtotalAgorot) * rule.value) / 100)
  } else if (rule.kind === 'fixed') {
    if (!Number.isInteger(rule.value) || rule.value <= 0) return null
    discountAgorot = Math.min(rule.value, eligibleAgorot)
  } else {
    if (rule.value !== 0) return null
    chargedShippingAgorot = 0
  }

  discountAgorot = Math.min(discountAgorot, eligibleAgorot, subtotalAgorot)
  const totalAgorot = subtotalAgorot - discountAgorot + chargedShippingAgorot
  if (totalAgorot < 0) return null

  return {
    subtotal: subtotalAgorot / 100,
    discount: discountAgorot / 100,
    shipping: chargedShippingAgorot / 100,
    total: totalAgorot / 100,
  }
}
