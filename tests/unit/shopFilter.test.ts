import { describe, expect, it } from 'vitest'
import {
  SHOP_COLOUR_SWATCH,
  SHOP_COLOURS,
  SHOP_THEMES,
  filterShopDesigns,
  sortShopDesigns,
  type ShopDesign,
} from '@/features/shop/product'
import { SHOP_SEED_DESIGNS as SHOP_DESIGNS } from '@/server/shop/seedDesigns'

const slugs = (designs: readonly { slug: string }[]) => designs.map((design) => design.slug)

describe('shop catalogue filters', () => {
  it('gives every design one supported colour and one supported theme', () => {
    expect(SHOP_DESIGNS).toHaveLength(81)
    for (const design of SHOP_DESIGNS) {
      expect(SHOP_COLOURS, design.slug).toContain(design.colour)
      expect(SHOP_THEMES, design.slug).toContain(design.theme)
    }
  })

  it('returns the catalogue in its curated order when nothing is selected', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, null))).toEqual(
      slugs(SHOP_DESIGNS),
    )
  })

  it('filters by colour without touching the order', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'black', null))).toEqual([
      'bear-extinction',
      'bull-and-bear',
      'bull-vs-bear',
      'buy-the-dip',
      'do-nothing',
      'extreme-fear',
      'green-candle',
      'how-is-trading',
      'leopold-griffin',
      'meowbe',
      'monke',
      'not-a-loss-if-you-dont-sell',
      'pepe-green-candle',
      'red-light',
      'scared-bear',
      'sell',
      'shorted-bitcoin',
      'stop-loss',
      'take-profit',
      'tariff',
      'to-the-moon-charcoal',
      'uncle-mojtaba',
      'we-had-a-good-thing',
      'what-are-your-moves',
      'a-good-time',
      'babe-im-already-getting-fucked',
      'soxl-bag',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'burgundy', null))).toEqual([
      'bidens-market',
      'fries-bag',
    ])
  })

  it('filters by theme without touching the order', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, 'slogans'))).toEqual([
      'bidens-market',
      'buffett-quote',
      'buy-low-sell-lower',
      'fafo',
      'fuck-your-portfolio',
      'how-it-started',
      'its-fucking-over',
      'no-crying-in-the-casino',
      'not-a-loss-if-you-dont-sell',
      'nuclear-weapon',
      'red-light',
      'see-chart-below',
      'tariff',
      'to-the-moon-charcoal',
      'to-the-moon-cream',
      '999-amc',
      'a-good-time',
      'babe-im-already-getting-fucked',
      'cj',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, 'wojak-pepe'))).toEqual([
      'diamond-hands',
      'how-is-trading',
      'i-thought-stonks-only-go-up',
      'monke',
      'no-crying-in-the-casino-pepe',
      'panic-sell',
      'pepe-green-candle',
      'stonks-only-go-up',
      'uncle-mojtaba',
    ])
  })

  it('combines both groups and can return an empty result', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'black', 'slogans'))).toEqual([
      'not-a-loss-if-you-dont-sell',
      'red-light',
      'tariff',
      'to-the-moon-charcoal',
      'a-good-time',
      'babe-im-already-getting-fucked',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'black', 'bagholders'))).toEqual([
      'buy-the-dip',
      'scared-bear',
      'soxl-bag',
    ])
    expect(filterShopDesigns(SHOP_DESIGNS, 'burgundy', 'bulls-bears')).toEqual([])
  })

  it('searches design names case-insensitively, keeping the catalogue order', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, null, 'BAG'))).toEqual([
      'fries-bag',
      'my-bags-are-getting-heavy',
      'we-are-bagholders',
      'bagholder',
      'soxl-bag',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, null, '  stonks  '))).toEqual([
      'i-thought-stonks-only-go-up',
      'stonks-only-go-up',
    ])
    expect(filterShopDesigns(SHOP_DESIGNS, null, null, 'zzz')).toEqual([])
  })

  it('combines the search with the colour and theme filters', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'charcoal', null, 'bag'))).toEqual([
      'my-bags-are-getting-heavy',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'black', 'slogans', 'loss'))).toEqual([
      'not-a-loss-if-you-dont-sell',
    ])
  })

  it('treats a blank query as no search', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, null, '   '))).toEqual(
      slugs(SHOP_DESIGNS),
    )
  })

  it('filters by minimum rating and keeps unrated designs out of 3+ and 4+', () => {
    const design = (slug: string, average?: number, count = 2): ShopDesign => ({
      slug,
      name: slug,
      colour: 'black',
      theme: 'slogans',
      gallery: [`/merch/shirt-collection/${slug}-back.png`],
      ...(average === undefined
        ? {}
        : { rating: { average, count, distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 } } }),
    })
    const rated = [
      design('five', 5),
      design('four-point-five', 4.5),
      design('three-point-nine', 3.9),
      design('three', 3),
      design('unrated'),
      design('zero-count', 0, 0),
    ]

    expect(slugs(filterShopDesigns(rated, null, null, '', 4))).toEqual([
      'five',
      'four-point-five',
    ])
    expect(slugs(filterShopDesigns(rated, null, null, '', 3))).toEqual([
      'five',
      'four-point-five',
      'three-point-nine',
      'three',
    ])
    expect(slugs(filterShopDesigns(rated, null, null))).toEqual(slugs(rated))
  })

  it('sorts by rating with the most reviewed first on a tie and unrated last', () => {
    const design = (slug: string, average: number | null, count = 0): ShopDesign => ({
      slug,
      name: slug,
      colour: 'black',
      theme: 'slogans',
      gallery: [`/merch/shirt-collection/${slug}-back.png`],
      ...(average === null
        ? {}
        : { rating: { average, count, distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 } } }),
    })
    const list = [
      design('curated-first', null),
      design('four-point-two', 4.2, 3),
      design('four-point-eight', 4.8, 2),
      design('also-four-point-two', 4.2, 9),
      design('three', 3, 1),
    ]

    expect(slugs(sortShopDesigns(list, 'rating'))).toEqual([
      'four-point-eight',
      'also-four-point-two',
      'four-point-two',
      'three',
      'curated-first',
    ])
  })

  it('defines a visible swatch for every colour', () => {
    for (const colour of SHOP_COLOURS) {
      expect(SHOP_COLOUR_SWATCH[colour]).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('counts each design exactly once per group', () => {
    const colourCounts = SHOP_COLOURS.map((colour) => [
      colour,
      filterShopDesigns(SHOP_DESIGNS, colour, null).length,
    ])
    const themeCounts = SHOP_THEMES.map((theme) => [
      theme,
      filterShopDesigns(SHOP_DESIGNS, null, theme).length,
    ])

    expect(colourCounts).toEqual([
      ['black', 27],
      ['charcoal', 23],
      ['cream', 19],
      ['green', 5],
      ['navy', 5],
      ['burgundy', 2],
    ])
    expect(themeCounts).toEqual([
      ['bulls-bears', 13],
      ['bagholders', 11],
      ['wojak-pepe', 9],
      ['trader-life', 29],
      ['slogans', 19],
    ])
    expect(
      SHOP_COLOURS.reduce(
        (total, colour) => total + filterShopDesigns(SHOP_DESIGNS, colour, null).length,
        0,
      ),
    ).toBe(81)
    expect(
      SHOP_THEMES.reduce(
        (total, theme) => total + filterShopDesigns(SHOP_DESIGNS, null, theme).length,
        0,
      ),
    ).toBe(81)
  })
})
