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
 * recomputed from the configured price and the validated lines.
 */

export interface ShopOrderLine {
  productId: string
  size: ShopSize
  quantity: number
}

export interface ShopOrderRequest {
  items: ShopOrderLine[]
  /** Which thank-you page PayPal returns the buyer to. */
  locale: 'he' | 'en'
}

export interface ShopPricingInput {
  unitPrice: number
  shipping: number
}

/** The cart total in ILS, rounded once at the end. Shipping is per order. */
export function shopOrderTotal(pricing: ShopPricingInput, items: readonly ShopOrderLine[]): number {
  let units = 0
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) return 0
    units += item.quantity
  }
  if (units === 0) return 0
  return Math.round((pricing.unitPrice * units + pricing.shipping) * 100) / 100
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
export function parseShopOrderRequest(body: unknown): ShopOrderRequest | null {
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

    if (!isShopDesign(productId)) return null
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

  // The locale only chooses the return page; an unknown one falls back to the
  // default Hebrew page rather than failing a valid purchase.
  return { items, locale: record.locale === 'en' ? 'en' : 'he' }
}
