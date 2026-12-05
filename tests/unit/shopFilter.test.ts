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
    expect(SHOP_DESIGNS).toHaveLength(75)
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
    ])
    expect(filterShopDesigns(SHOP_DESIGNS, 'burgundy', 'bulls-bears')).toEqual([])
  })

  it('searches design names case-insensitively, keeping the catalogue order', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, null, 'BAG'))).toEqual([
      'fries-bag',
      'my-bags-are-getting-heavy',
      'we-are-bagholders',
      'bagholder',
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
      ['black', 26],
      ['charcoal', 23],
      ['cream', 17],
      ['green', 5],
      ['navy', 2],
      ['burgundy', 2],
    ])
    expect(themeCounts).toEqual([
      ['bulls-bears', 12],
      ['bagholders', 10],
      ['wojak-pepe', 9],
      ['trader-life', 26],
      ['slogans', 18],
    ])
    expect(
      SHOP_COLOURS.reduce(
        (total, colour) => total + filterShopDesigns(SHOP_DESIGNS, colour, null).length,
        0,
      ),
    ).toBe(75)
    expect(
      SHOP_THEMES.reduce(
        (total, theme) => total + filterShopDesigns(SHOP_DESIGNS, null, theme).length,
        0,
      ),
    ).toBe(75)
  })
})
