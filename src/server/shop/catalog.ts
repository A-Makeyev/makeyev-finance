/**
 * The product master data.
 *
 * One record per design, holding the commercial fields a storefront needs:
 * sku, status, price, stock per size and a low-stock threshold. The design
 * itself (name, colour, theme, photos) stays in `src/features/shop/product.ts`,
 * so a record here never duplicates display copy.
 *
 * Prices live on the server on purpose: the browser shows what it is given, and
 * the order endpoint recomputes the total from here (through
 * `src/server/shop/config.ts`), so editing the page cannot change a charge.
 *
 * Stock is the one thing that changes at runtime. The numbers below are the
 * demo seed written once into `shop_inventory`; the live count is the shared
 * per-size inventory in Mongo (all designs are printed on the same blank), and
 * an admin restock is what changes it afterwards.
 *
 * The values are demo values so the shop can be browsed and paid for before the
 * real catalogue is signed off. Replacing this with a `shop_products`
 * collection (plus an admin editor) is a data-model change, not a config tweak.
 */

import {
  LOW_STOCK_THRESHOLD,
  SHOP_SIZES,
  type ShopSize,
} from '@/features/shop/product'
import { SHOP_SEED_DESIGNS } from './seedDesigns'

// Kept re-exported here because the catalogue record is where callers expect
// the commercial fields; the constant itself lives with the client-safe shop
// constants so the admin stock panel can read it without importing this module.
export { LOW_STOCK_THRESHOLD }

export type ShopProductStatus = 'active' | 'archived'

export const SHOP_CURRENCY = 'ILS' as const

/** Demo price for one shirt, in ILS, agorot precision. */
export const DEMO_UNIT_PRICE = 129
/** Demo flat shipping per order, in ILS. 0 would mean free shipping. */
export const DEMO_SHIPPING = 19
/** Demo stock written into a size that has no inventory document yet. */
export const DEMO_STOCK_BY_SIZE: Record<ShopSize, number> = {
  S: 12,
  M: 18,
  L: 18,
  XL: 12,
  XXL: 8,
}

export interface ShopProductRecord {
  /** Stable warehouse id; never changes when the design name does. */
  sku: string
  /** The design slug, the id orders and URLs already use. */
  slug: string
  /** Archived products stay in old orders but are not for sale. */
  status: ShopProductStatus
  /** One shirt, in ILS, before shipping. */
  price: number
  currency: typeof SHOP_CURRENCY
  /** A crossed-out "was" price, or null when the product is not discounted. */
  compareAtPrice: number | null
  /** Sizes this product is made in. */
  sizes: readonly ShopSize[]
  /** Seed count per size, written once into the live inventory. */
  stock: Record<ShopSize, number>
  lowStockThreshold: number
  /** Shirt weight in grams, for shipping estimates. */
  weightGrams: number
}

const TEE_WEIGHT_GRAMS = 200

function skuFor(slug: string): string {
  return `MKY-TEE-${slug.toUpperCase()}`
}

/**
 * The catalogue, in the same curated order as the shop grid. Derived from
 * SHOP_SEED_DESIGNS so the seed catalogue has a record for every design;
 * the live storefront reads products from the database.
 */
export const SHOP_PRODUCTS: readonly ShopProductRecord[] = SHOP_SEED_DESIGNS.map((design) => ({
  sku: skuFor(design.slug),
  slug: design.slug,
  status: 'active',
  price: DEMO_UNIT_PRICE,
  currency: SHOP_CURRENCY,
  compareAtPrice: null,
  sizes: SHOP_SIZES,
  stock: { ...DEMO_STOCK_BY_SIZE },
  lowStockThreshold: LOW_STOCK_THRESHOLD,
  weightGrams: TEE_WEIGHT_GRAMS,
}))

export function findShopProduct(slug: string): ShopProductRecord | null {
  return SHOP_PRODUCTS.find((product) => product.slug === slug) ?? null
}
