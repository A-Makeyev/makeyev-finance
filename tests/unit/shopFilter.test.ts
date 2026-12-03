import { describe, expect, it } from 'vitest'
import {
  SHOP_COLOUR_SWATCH,
  SHOP_COLOURS,
  SHOP_DESIGNS,
  SHOP_THEMES,
  filterShopDesigns,
} from '@/features/shop/product'

const slugs = (designs: readonly { slug: string }[]) => designs.map((design) => design.slug)

describe('shop catalogue filters', () => {
  it('gives every design one supported colour and one supported theme', () => {
    expect(SHOP_DESIGNS).toHaveLength(74)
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
      'uncle-mojtaba',
      'not-a-loss-if-you-dont-sell',
      'pepe-green-candle',
      'fuck-your-portfolio',
      'jensun-reborn',
      'a-good-time',
      'what-are-your-moves',
      'its-fucking-over',
      'babe-im-already-getting-fucked',
      'green-candle',
      'ai-godfather',
      'bear-stearns',
      'bull-and-bear-charge',
      'bull-and-bear-smoke',
      'buy-the-dip',
      'diamond-hands',
      'how-it-started',
      'ken-liquidated-leopold',
      'monke-money-back',
      'nuclear-weapon',
      'panic-sell',
      'pepe-doorway-black',
      'red-light-therapy',
      'sell',
      'situational-unawareness',
      'tariff-on-china',
      'wall-st-betz',
      'wallstreetbets-dashboard',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'burgundy', null))).toEqual([
      'fries-in-the-bag-now',
    ])
  })

  it('filters by theme without touching the order', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, 'slogans'))).toEqual([
      '999-amc',
      'not-a-loss-if-you-dont-sell',
      'see-chart-below',
      'no-crying-in-the-casino',
      'fuck-your-portfolio',
      'to-the-moon-cream',
      'to-the-moon-charcoal',
      'a-good-time',
      'its-fucking-over',
      'babe-im-already-getting-fucked',
      'buy-low-sell-lower',
      'fa-fo',
      'how-it-started',
      'nuclear-weapon',
      'red-light-therapy',
      'tariff-on-china',
      'us-economy',
      'wall-st-betz',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, 'wojak-pepe'))).toEqual([
      'i-thought-stonks-only-go-up',
      'stonks-only-go-up',
      'uncle-mojtaba',
      'pepe-green-candle',
      'ai-godfather',
      'diamond-hands',
      'how-is-trading-going',
      'monke-money-back',
      'panic-sell',
      'pepe-doorway',
      'pepe-doorway-black',
    ])
  })

  it('combines both groups and can return an empty result', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'black', 'slogans'))).toEqual([
      'not-a-loss-if-you-dont-sell',
      'fuck-your-portfolio',
      'a-good-time',
      'its-fucking-over',
      'babe-im-already-getting-fucked',
      'how-it-started',
      'nuclear-weapon',
      'red-light-therapy',
      'tariff-on-china',
      'wall-st-betz',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'black', 'bagholders'))).toEqual([
      'buy-the-dip',
    ])
    expect(filterShopDesigns(SHOP_DESIGNS, 'burgundy', 'bulls-bears')).toEqual([])
  })

  it('searches design names case-insensitively, keeping the catalogue order', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, null, 'BAG'))).toEqual([
      'we-are-bagholders',
      'my-bags-are-getting-heavy',
      'bagholder',
      'fries-in-the-bag-now',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, null, '  stonks  '))).toEqual([
      'i-thought-stonks-only-go-up',
      'stonks-only-go-up',
    ])
    expect(filterShopDesigns(SHOP_DESIGNS, null, null, 'zzz')).toEqual([])
  })

  it('combines the search with the colour and theme filters', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'green', null, 'bag'))).toEqual([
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
      ['black', 28],
      ['charcoal', 19],
      ['cream', 18],
      ['green', 4],
      ['navy', 4],
      ['burgundy', 1],
    ])
    expect(themeCounts).toEqual([
      ['bulls-bears', 13],
      ['bagholders', 9],
      ['wojak-pepe', 11],
      ['trader-life', 23],
      ['slogans', 18],
    ])
    expect(
      SHOP_COLOURS.reduce(
        (total, colour) => total + filterShopDesigns(SHOP_DESIGNS, colour, null).length,
        0,
      ),
    ).toBe(74)
    expect(
      SHOP_THEMES.reduce(
        (total, theme) => total + filterShopDesigns(SHOP_DESIGNS, null, theme).length,
        0,
      ),
    ).toBe(74)
  })
})
