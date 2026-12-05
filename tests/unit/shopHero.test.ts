import { describe, expect, it } from 'vitest'
import {
  SHOP_DESIGNS,
  SHOP_HERO_SLUG,
  pickShopHero,
  type ShopDesign,
} from '@/features/shop/product'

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
