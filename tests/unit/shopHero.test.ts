import { describe, expect, it } from 'vitest'
import {
  SHOP_HERO_SLUG,
  pickPopularShopHero,
  pickShopHero,
  pickShopHeroPool,
  type ShopDesign,
} from '@/features/shop/product'
import { SHOP_SEED_DESIGNS as SHOP_DESIGNS } from '@/server/shop/seedDesigns'

function design(slug: string, featured = false): ShopDesign {
  return {
    slug,
    name: slug,
    gallery: [`/merch/shirt-collection/${slug}-back.png`],
    colour: 'black',
    theme: 'slogans',
    ...(featured ? { featured } : {}),
  }
}

describe('shop hero selection', () => {
  it('uses the featured design an admin chose', () => {
    const featured = design('bull-and-bear', true)
    expect(pickShopHero([design(SHOP_HERO_SLUG), featured])?.slug).toBe('bull-and-bear')
  })

  it('falls back to the seeded hero when nothing is featured', () => {
    expect(pickShopHero([design('first'), design(SHOP_HERO_SLUG)])?.slug).toBe(SHOP_HERO_SLUG)
  })

  it('falls back to the first design when the hero design is archived', () => {
    expect(pickShopHero([design('first'), design('second')])?.slug).toBe('first')
  })

  it('returns null for an empty catalogue', () => {
    expect(pickShopHero([])).toBeNull()
  })

  it('the static catalogue ships the intended hero', () => {
    const hero = SHOP_DESIGNS.find((item) => item.slug === SHOP_HERO_SLUG)
    expect(hero?.featured).toBe(true)
  })
})

describe('popular hero selection', () => {
  it('leads with the design that sold the most units', () => {
    const sold = { first: 2, second: 9, third: 4 }
    expect(pickPopularShopHero([design('first'), design('second'), design('third')], sold)?.slug).toBe(
      'second',
    )
  })

  it('breaks a sold-units tie with the better rating, then the larger count', () => {
    const designs: ShopDesign[] = [
      { ...design('a'), rating: { average: 4.1, count: 20, distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 } } },
      { ...design('b'), rating: { average: 4.1, count: 8, distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 } } },
      { ...design('c'), rating: { average: 4.8, count: 3, distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 } } },
    ]
    const sold = { a: 5, b: 5, c: 5 }
    expect(pickPopularShopHero(designs, sold)?.slug).toBe('c')
  })

  it('ignores designs that have not sold yet', () => {
    expect(pickPopularShopHero([design('first'), design('second')], {})).toBeNull()
    expect(pickPopularShopHero([design('first')], { first: 0 })).toBeNull()
  })
})

describe('shop hero pool', () => {
  const designs = [
    design('first'),
    design('featured', true),
    design('second'),
    design('third'),
    design('fourth'),
  ]

  it('keeps the featured design first and adds unique random slides', () => {
    const pool = pickShopHeroPool(designs, 5, () => 0)

    expect(pool[0].slug).toBe('featured')
    expect(pool).toHaveLength(5)
    expect(new Set(pool.map((item) => item.slug)).size).toBe(5)
  })

  it('puts the most bought design first, ahead of the stored featured flag', () => {
    const pool = pickShopHeroPool(designs, 5, () => 0, { second: 12, first: 3 })
    expect(pool[0].slug).toBe('second')
  })

  it('returns a shorter pool for a smaller catalogue or a smaller count', () => {
    expect(pickShopHeroPool(designs.slice(0, 2), 5, () => 0)).toHaveLength(2)
    expect(pickShopHeroPool(designs, 3, () => 0)).toHaveLength(3)
    expect(pickShopHeroPool(designs, 0, () => 0)).toEqual([])
    expect(pickShopHeroPool([], 5, () => 0)).toEqual([])
  })
})
