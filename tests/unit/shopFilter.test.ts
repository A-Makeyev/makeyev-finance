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
    expect(SHOP_DESIGNS).toHaveLength(50)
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
      'are-you-gonna-short-that',
      'uncle-mojtaba',
      'not-a-loss-if-you-dont-sell',
      'pepe-green-candle',
      'fuck-your-portfolio',
      'jensun-reborn',
      'monke-money-back',
      'bull-and-bear-smoke',
      'how-it-started',
      'situational-unawareness',
      'bear-tear',
      'wall-st-betz',
      'buy-the-dip',
      'ken-liquidated-leopold',
      'short-vs-long',
      'pepe-doorway-black',
      'tariff-on-china',
      'green-candle',
      'a-good-time',
      'bear-stearns',
      'nuclear-weapon',
      'to-the-moon-black',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'burgundy', null))).toEqual([])
  })

  it('filters by theme without touching the order', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, 'slogans'))).toEqual([
      '999-amc',
      'not-a-loss-if-you-dont-sell',
      'see-chart-below',
      'no-crying-in-the-casino',
      'fuck-your-portfolio',
      'how-it-started',
      'wall-st-betz',
      'tariff-on-china',
      'to-the-moon-cream',
      'a-good-time',
      'nuclear-weapon',
      'to-the-moon-charcoal',
      'to-the-moon-black',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, 'wojak-pepe'))).toEqual([
      'i-thought-stonks-only-go-up',
      'stonks-only-go-up',
      'uncle-mojtaba',
      'pepe-green-candle',
      'monke-money-back',
      'pepe-doorway',
      'short-vs-long',
      'pepe-doorway-black',
    ])
  })

  it('combines both groups and can return an empty result', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'black', 'slogans'))).toEqual([
      'not-a-loss-if-you-dont-sell',
      'fuck-your-portfolio',
      'how-it-started',
      'wall-st-betz',
      'tariff-on-china',
      'a-good-time',
      'nuclear-weapon',
      'to-the-moon-black',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'black', 'bagholders'))).toEqual([
      'bear-tear',
      'buy-the-dip',
    ])
    expect(filterShopDesigns(SHOP_DESIGNS, 'burgundy', 'bulls-bears')).toEqual([])
  })

  it('searches design names case-insensitively, keeping the catalogue order', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, null, 'BAG'))).toEqual([
      'we-are-bagholders',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, null, '  stonks  '))).toEqual([
      'i-thought-stonks-only-go-up',
      'stonks-only-go-up',
    ])
    expect(filterShopDesigns(SHOP_DESIGNS, null, null, 'zzz')).toEqual([])
  })

  it('combines the search with the colour and theme filters', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'green', null, 'bag'))).toEqual([
      'we-are-bagholders',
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
      ['black', 22],
      ['charcoal', 11],
      ['cream', 12],
      ['green', 3],
      ['navy', 2],
      ['burgundy', 0],
    ])
    expect(themeCounts).toEqual([
      ['bulls-bears', 11],
      ['bagholders', 4],
      ['wojak-pepe', 8],
      ['trader-life', 14],
      ['slogans', 13],
    ])
    expect(
      SHOP_COLOURS.reduce(
        (total, colour) => total + filterShopDesigns(SHOP_DESIGNS, colour, null).length,
        0,
      ),
    ).toBe(50)
    expect(
      SHOP_THEMES.reduce(
        (total, theme) => total + filterShopDesigns(SHOP_DESIGNS, null, theme).length,
        0,
      ),
    ).toBe(50)
  })
})
