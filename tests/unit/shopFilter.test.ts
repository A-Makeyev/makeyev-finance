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
    expect(SHOP_DESIGNS).toHaveLength(34)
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
      'extreme-fear',
      'are-you-gonna-short-that',
      'red-light-therapy',
      'not-a-loss-if-you-dont-sell',
      'pepe-green-candle',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'burgundy', null))).toEqual([
      'fries-in-the-bag-now',
    ])
  })

  it('filters by theme without touching the order', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, 'slogans'))).toEqual([
      'fafo',
      'no-crying-in-the-casino',
      'meme-stock',
      'stop-loss',
      'not-a-loss-if-you-dont-sell',
      'see-chart-below',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, 'wojak-pepe'))).toEqual([
      'stonks-only-go-up',
      'i-thought-stonks-only-go-up',
      'uncle-mojtaba',
      'promoted-to-community-member',
      'welcome-back-diamond-hands',
      'market-open-eyes-closed',
      'pepe-green-candle',
      'green-market-selfie',
    ])
  })

  it('combines both groups and can return an empty result', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'black', 'slogans'))).toEqual([
      'not-a-loss-if-you-dont-sell',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, 'cream', 'bagholders'))).toEqual([
      'buy-high-sell-low',
      'buy-low-sell-lower',
    ])
    expect(filterShopDesigns(SHOP_DESIGNS, 'burgundy', 'bulls-bears')).toEqual([])
  })

  it('searches design names case-insensitively, keeping the catalogue order', () => {
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, null, 'BAG'))).toEqual([
      'bagholder-spotted',
      'bagholder',
      'fries-in-the-bag-now',
      'we-are-bagholders',
      'we-are-bagholders-wojak-group',
    ])
    expect(slugs(filterShopDesigns(SHOP_DESIGNS, null, null, '  stonks  '))).toEqual([
      'stonks-only-go-up',
      'i-thought-stonks-only-go-up',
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
      ['black', 5],
      ['charcoal', 10],
      ['cream', 11],
      ['green', 4],
      ['navy', 3],
      ['burgundy', 1],
    ])
    expect(themeCounts).toEqual([
      ['bulls-bears', 6],
      ['bagholders', 8],
      ['wojak-pepe', 8],
      ['trader-life', 6],
      ['slogans', 6],
    ])
    expect(
      SHOP_COLOURS.reduce(
        (total, colour) => total + filterShopDesigns(SHOP_DESIGNS, colour, null).length,
        0,
      ),
    ).toBe(34)
    expect(
      SHOP_THEMES.reduce(
        (total, theme) => total + filterShopDesigns(SHOP_DESIGNS, null, theme).length,
        0,
      ),
    ).toBe(34)
  })
})
