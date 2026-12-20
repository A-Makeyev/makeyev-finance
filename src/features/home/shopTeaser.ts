import {
  SHOP_BADGES,
  SHOP_HERO_SLUG,
  type ShopDesign,
} from '@/features/shop/product'

/**
 * Picks the designs shown in the home-page shop teaser, most interesting
 * first: the best seller by units sold (rating breaks ties), the featured
 * design, the seeded hero design, designs carrying a shop badge, then the
 * catalogue order to fill the remaining slots. Every slug appears at most
 * once, and short or empty catalogues return only what exists.
 */
export function pickHomeShopDesigns(
  designs: readonly ShopDesign[],
  count: number = 4,
): ShopDesign[] {
  if (!Number.isFinite(count) || count <= 0 || designs.length === 0) return []

  const picked: ShopDesign[] = []
  const seen = new Set<string>()
  const add = (design: ShopDesign | undefined | null) => {
    if (!design || seen.has(design.slug) || picked.length >= count) return
    seen.add(design.slug)
    picked.push(design)
  }

  // Best seller: highest paid units, then strongest rating, then catalogue order.
  const rankedBySales = designs
    .map((design, index) => ({
      design,
      index,
      sales: design.salesCount ?? 0,
      rating: design.rating?.average ?? 0,
      reviews: design.rating?.count ?? 0,
    }))
    .filter((row) => Number.isFinite(row.sales) && row.sales > 0)
    .sort(
      (a, b) =>
        b.sales - a.sales ||
        b.rating - a.rating ||
        b.reviews - a.reviews ||
        a.index - b.index,
    )
  add(rankedBySales[0]?.design)

  add(designs.find((design) => design.featured))

  add(designs.find((design) => design.slug === SHOP_HERO_SLUG))

  for (const design of designs) {
    if (design.badge && (SHOP_BADGES as readonly string[]).includes(design.badge)) {
      add(design)
    }
  }

  for (const design of designs) add(design)

  return picked
}
