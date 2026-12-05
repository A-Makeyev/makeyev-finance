import { normalizeShopDiscountCode } from './discount'
import {
  MAX_CART_LINES,
  MAX_CART_QUANTITY,
  MAX_SHOP_QUANTITY,
  SHOP_SIZES,
  isShopDesign,
  isShopSize,
  type ShopSize,
} from './product'

/**
 * Pure cart validation and pricing. The server is the only caller that
 * matters: the browser may post any amount it likes, but every figure here is
 * recomputed from the catalogue's own per-line price and the validated lines.
 */

export interface ShopOrderLine {
  productId: string
  size: ShopSize
  quantity: number
}

/** A line with the unit price the catalogue resolved for it, in ILS. */
export interface ShopPricedLine {
  unitPrice: number
  quantity: number
}

export interface ShopOrderRequest {
  items: ShopOrderLine[]
  /** The normalized code to apply, or null. The server still looks it up. */
  discountCode: string | null
  /** Which thank-you page PayPal returns the buyer to. */
  locale: 'he' | 'en'
}

function isValidQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity >= 1
}

function agorotOf(value: number): number | null {
  if (!Number.isFinite(value) || value < 0) return null
  return Math.round(value * 100)
}

/** The integer-agorot subtotal, or null when a line is not a real line. */
function subtotalAgorotOf(lines: readonly ShopPricedLine[]): number | null {
  let subtotalAgorot = 0
  for (const line of lines) {
    const unitAgorot = agorotOf(line.unitPrice)
    if (unitAgorot === null || !isValidQuantity(line.quantity)) return null
    subtotalAgorot += unitAgorot * line.quantity
  }
  return subtotalAgorot
}

/** The sum of the lines, in ILS. Zero when any quantity is not a real line. */
export function shopSubtotal(lines: readonly ShopPricedLine[]): number {
  return (subtotalAgorotOf(lines) ?? 0) / 100
}

/**
 * The cart total in ILS: every line at its own resolved price plus shipping
 * once. Every value is converted to agorot first, so the total carries no
 * floating-point residue; it is rounded once at the end.
 */
export function shopOrderTotal(
  lines: readonly ShopPricedLine[],
  shipping: number,
): number {
  if (lines.length === 0) return 0
  const shippingAgorot = agorotOf(shipping)
  if (shippingAgorot === null) return 0
  const subtotalAgorot = subtotalAgorotOf(lines)
  if (subtotalAgorot === null) return 0
  return (subtotalAgorot + shippingAgorot) / 100
}

/** How many shirts to reserve or release per size, across every design. */
export function stockBySize(
  items: readonly { size: ShopSize; quantity: number }[],
): Record<ShopSize, number> {
  const totals = {} as Record<ShopSize, number>
  for (const size of SHOP_SIZES) totals[size] = 0
  for (const item of items) totals[item.size] += item.quantity
  return totals
}

/**
 * The sizes whose requested quantity is above what is left. An unknown count
 * is treated as zero, so a size is never assumed available. `stockBySize` and
 * this helper agree on order, which is what the 409 response sends back.
 */
export function soldOutSizes(
  quantities: Record<ShopSize, number>,
  stock: Record<ShopSize, number>,
): ShopSize[] {
  return SHOP_SIZES.filter((size) => quantities[size] > (stock[size] ?? 0))
}

/**
 * Parses an untrusted request body. Returns null instead of a partially valid
 * cart, so a bad design, size or quantity can never reach PayPal.
 *
 * Duplicate product/size pairs are refused rather than merged: the cart client
 * already merges them, so a duplicate is a sign of a hand-built request.
 */
export function parseShopOrderRequest(
  body: unknown,
  isKnownDesign: (slug: string) => boolean = isShopDesign,
): ShopOrderRequest | null {
  if (typeof body !== 'object' || body === null) return null
  const record = body as Record<string, unknown>
  const rawItems = record.items
  if (!Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > MAX_CART_LINES) {
    return null
  }

  const seen = new Set<string>()
  const items: ShopOrderLine[] = []
  let units = 0

  for (const raw of rawItems) {
    if (typeof raw !== 'object' || raw === null) return null
    const line = raw as Record<string, unknown>
    const productId = line.productId
    const size = line.size
    const quantity = line.quantity

    if (typeof productId !== 'string' || !isKnownDesign(productId)) return null
    if (!isShopSize(size)) return null
    if (
      typeof quantity !== 'number' ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > MAX_SHOP_QUANTITY
    ) {
      return null
    }

    const key = `${productId}:${size}`
    if (seen.has(key)) return null
    seen.add(key)
    units += quantity
    items.push({ productId, size, quantity })
  }

  if (units > MAX_CART_QUANTITY) return null

  // A code with an impossible shape is a bad request rather than a silently
  // ignored discount, so the buyer is told to check what they typed.
  let discountCode: string | null = null
  if (record.discountCode !== undefined && record.discountCode !== null) {
    discountCode = normalizeShopDiscountCode(record.discountCode)
    if (discountCode === null) return null
  }

  // The locale only chooses the return page; an unknown one falls back to the
  // default Hebrew page rather than failing a valid purchase.
  return { items, discountCode, locale: record.locale === 'en' ? 'en' : 'he' }
}
