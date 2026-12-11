import { describe, expect, it } from 'vitest'
import {
  MAX_NEW_BADGES,
  NEW_PRODUCT_BADGE_DAYS,
  pickShopBadges,
  type ShopBadgeCandidate,
} from '@/features/shop/product'

const NOW = new Date('2026-12-11T12:00:00.000Z')

function rating(average: number, count: number): NonNullable<ShopBadgeCandidate['rating']> {
  return {
    average,
    count,
    distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
  }
}

function daysAgo(days: number): string {
  return new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000).toISOString()
}

describe('automatic shop badges', () => {
  it('gives bestseller to the design with the most paid units', () => {
    const badges = pickShopBadges(
      [{ slug: 'a' }, { slug: 'b' }, { slug: 'c' }],
      { a: 2, b: 7, c: 5 },
      NOW,
    )
    expect(badges).toEqual({ b: 'bestseller' })
  })

  it('awards no bestseller when nothing has sold yet', () => {
    expect(pickShopBadges([{ slug: 'a' }, { slug: 'b' }], {}, NOW)).toEqual({})
  })

  it('keeps the earlier design on a tie and ignores unknown sold slugs', () => {
    const badges = pickShopBadges(
      [{ slug: 'a' }, { slug: 'b' }],
      { a: 4, b: 4, missing: 99 },
      NOW,
    )
    expect(badges).toEqual({ a: 'bestseller' })
  })

  it('gives most-loved to the highest rated design with at least one review', () => {
    const badges = pickShopBadges(
      [
        { slug: 'a', rating: rating(4.2, 10) },
        { slug: 'b', rating: rating(4.9, 3) },
        { slug: 'c', rating: rating(5, 0) },
      ],
      {},
      NOW,
    )
    expect(badges).toEqual({ b: 'most-loved' })
  })

  it('breaks a rating tie by review count, then by catalogue order', () => {
    expect(
      pickShopBadges(
        [
          { slug: 'a', rating: rating(4.8, 2) },
          { slug: 'b', rating: rating(4.8, 6) },
        ],
        {},
        NOW,
      ),
    ).toEqual({ b: 'most-loved' })

    expect(
      pickShopBadges(
        [
          { slug: 'a', rating: rating(4.8, 2) },
          { slug: 'b', rating: rating(4.8, 2) },
        ],
        {},
        NOW,
      ),
    ).toEqual({ a: 'most-loved' })
  })

  it('tags up to three newest designs created in the last 30 days', () => {
    const designs = [
      { slug: 'old', createdAt: daysAgo(NEW_PRODUCT_BADGE_DAYS + 1) },
      { slug: 'one', createdAt: daysAgo(1) },
      { slug: 'two', createdAt: daysAgo(2) },
      { slug: 'three', createdAt: daysAgo(3) },
      { slug: 'four', createdAt: daysAgo(4) },
      { slug: 'no-date' },
    ]
    const badges = pickShopBadges(designs, {}, NOW)
    expect(Object.keys(badges)).toHaveLength(MAX_NEW_BADGES)
    expect(badges).toEqual({ one: 'new', two: 'new', three: 'new' })
  })

  it('treats exactly 30 days ago as still new', () => {
    expect(
      pickShopBadges([{ slug: 'edge', createdAt: daysAgo(NEW_PRODUCT_BADGE_DAYS) }], {}, NOW),
    ).toEqual({ edge: 'new' })
  })

  it('gives one badge per design, with bestseller winning over new', () => {
    const badges = pickShopBadges(
      [
        { slug: 'a', createdAt: daysAgo(1), rating: rating(4.9, 20) },
        { slug: 'b', createdAt: daysAgo(2) },
      ],
      { a: 12, b: 1 },
      NOW,
    )
    expect(badges.a).toBe('bestseller')
    expect(badges.b).toBe('new')
    expect(Object.values(badges).filter((badge) => badge === 'new')).toHaveLength(1)
  })

  it('does not let a bestseller block the other new tags', () => {
    const badges = pickShopBadges(
      [
        { slug: 'a', createdAt: daysAgo(1) },
        { slug: 'b', createdAt: daysAgo(2) },
      ],
      { a: 10, b: 0 },
      NOW,
    )
    expect(badges).toEqual({ a: 'bestseller', b: 'new' })
  })

  it('ignores an unparseable creation date instead of crashing', () => {
    expect(pickShopBadges([{ slug: 'bad', createdAt: 'not-a-date' }], {}, NOW)).toEqual({})
  })
})
