/**
 * Shared, client-safe pieces of the admin product forms.
 *
 * The server action lives in `src/server/shop/productActions.ts`; this module
 * only holds the state shape and small helpers so the client component can use
 * them without importing a server-only module.
 */

import type {
  ShopBadge,
  ShopColour,
  ShopTheme,
} from './product'

export interface ProductActionState {
  ok: boolean
  message: string
}

/** A product row as the admin list renders it, with no Mongo-only fields. */
export interface AdminProductView {
  slug: string
  name: string
  colour: ShopColour
  /** The admin's exact swatch, or null when the preset applies. */
  colourHex: string | null
  theme: ShopTheme
  badge: ShopBadge | null
  featured: boolean
  active: boolean
  gallery: string[]
  /** ISO creation time, so the admin can show the automatic "new" badge. */
  createdAt: string | null
  /** Curated position, used as the tie-break when creation times match. */
  position: number
  description: { he: string; en: string }
  /** Per-product base price in ILS, or null when the env price applies. */
  price: number | null
  /** Sale price in ILS, or null when there is no sale. */
  salePrice: number | null
  /** The sale end as YYYY-MM-DD for the date input, or null. */
  saleEndsAt: string | null
  /** The price actually charged today, resolved with the env fallback. */
  displayPrice: number | null
  /** The struck-through base price while a sale is active, or null. */
  compareAtPrice: number | null
  /** Whole percent off while a sale is active, or null. */
  percentOff: number | null
  /** ISO time the design went to the trash, or null when it is live/archived. */
  deletedAt: string | null
  /** Whole days until the trash purges it, or null when it is not trashed. */
  trashDaysLeft: number | null
}

/** One coupon as the product form's assignment list renders it. */
export interface AdminCouponOption {
  id: string
  code: string
  active: boolean
  /** Assigned product slugs, or null when the coupon covers every product. */
  productIds: string[] | null
}

export const EMPTY_PRODUCT_ACTION_STATE: ProductActionState = { ok: false, message: '' }

/** A readable slug from an English name; Hebrew names fall back to a timestamp. */
export function slugifyProductName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72)
  return slug.length >= 2 ? slug : `design-${Date.now().toString(36)}`
}

/** True when a product matches the admin list's name or slug search. */
export function productMatchesAdminSearch(
  product: Pick<AdminProductView, 'name' | 'slug'>,
  query: string,
): boolean {
  const needle = query.trim().toLocaleLowerCase()
  if (needle === '') return true
  return (
    product.name.toLocaleLowerCase().includes(needle) ||
    product.slug.toLocaleLowerCase().includes(needle)
  )
}

export type AdminProductDateSort = 'newest' | 'oldest'

/** Sorts products by creation date, then by catalogue position when dates match. */
export function sortAdminProductsByCreated<
  T extends Pick<AdminProductView, 'createdAt' | 'position'>,
>(products: readonly T[], order: AdminProductDateSort): T[] {
  return products
    .map((product, index) => {
      const time = product.createdAt ? Date.parse(product.createdAt) : Number.NaN
      return { product, index, time: Number.isFinite(time) ? time : null }
    })
    .sort((a, b) => {
      if (a.time !== null && b.time !== null && a.time !== b.time) {
        return order === 'newest' ? b.time - a.time : a.time - b.time
      }
      if (a.time === null && b.time !== null) return 1
      if (a.time !== null && b.time === null) return -1
      return order === 'newest'
        ? b.product.position - a.product.position || a.index - b.index
        : a.product.position - b.product.position || a.index - b.index
    })
    .map((entry) => entry.product)
}
