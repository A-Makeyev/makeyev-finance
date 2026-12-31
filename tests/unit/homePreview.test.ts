import { describe, expect, it } from 'vitest'
import {
  HOME_CALCULATOR_PREVIEW,
  HOME_PREVIEW_LOAN,
  HOME_PREVIEW_TRACKS,
  HOME_PREVIEW_YEARS,
  buildHomeCalculatorPreview,
  homePreviewTracksWithPrime,
  homePreviewTracksWithRates,
} from '@/features/home/calculatorPreview'
import { pickHomeShopDesigns } from '@/features/home/shopTeaser'
import { SHOP_HERO_SLUG, type ShopDesign } from '@/features/shop/product'
import type { ShopRatingSummary } from '@/features/shop/reviews'

function rating(average: number, count: number): ShopRatingSummary {
  return {
    average,
    count,
    distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': count },
  }
}

function design(slug: string, extra: Partial<ShopDesign> = {}): ShopDesign {
  return {
    slug,
    name: slug,
    gallery: [`/merch/${slug}-back.png`],
    colour: 'black',
    theme: 'slogans',
    ...extra,
  }
}

describe('buildHomeCalculatorPreview', () => {
  it('computes the fixed home sample with the real track engine', () => {
    const preview = HOME_CALCULATOR_PREVIEW
    expect(preview.loan).toBe(HOME_PREVIEW_LOAN)
    expect(preview.years).toBe(HOME_PREVIEW_YEARS)
    // Sum of the three track payments: 3140.74 + 1877.93 + 1197.58
    // (prime at the 4.75 fallback anchor, fixed/variable from BOI 2026-11).
    expect(preview.monthlyPayment).toBeCloseTo(6216.25, 2)
    expect(preview.totalInterest).toBeCloseTo(1_037_850.05, 0)
    expect(preview.averageRate).toBeCloseTo(4.689, 6)
    expect(preview.tracks.map((track) => track.type)).toEqual([
      'fixed',
      'prime',
      'variable5y',
    ])
    expect(preview.tracks.map((track) => track.amount)).toEqual([
      600_000, 360_000, 240_000,
    ])
  })

  it('allocates the whole loan and consistent totals across tracks', () => {
    const preview = buildHomeCalculatorPreview()
    const amountSum = preview.tracks.reduce((sum, track) => sum + track.amount, 0)
    const shareSum = preview.tracks.reduce((sum, track) => sum + track.share, 0)
    const paymentSum = preview.tracks.reduce(
      (sum, track) => sum + track.monthlyPayment,
      0,
    )
    expect(amountSum).toBe(HOME_PREVIEW_LOAN)
    expect(shareSum).toBeCloseTo(1, 10)
    expect(paymentSum).toBeCloseTo(preview.monthlyPayment, 10)
    expect(preview.tracks[0].monthlyPayment).toBeCloseTo(3140.74, 1)
    expect(preview.tracks[1].monthlyPayment).toBeCloseTo(1877.93, 1)
    expect(preview.tracks[2].monthlyPayment).toBeCloseTo(1197.58, 1)
  })

  it('prices the sample prime track from the live BOI anchor when one is available', () => {
    const tracks = homePreviewTracksWithPrime(6)
    expect(tracks.map((track) => track.rate)).toEqual([4.78, 6, 4.37])
    // The fallback definition list is not mutated by the live substitution.
    expect(HOME_PREVIEW_TRACKS.map((track) => track.rate)).toEqual([4.78, 4.75, 4.37])

    const live = buildHomeCalculatorPreview(
      HOME_PREVIEW_LOAN,
      HOME_PREVIEW_YEARS,
      tracks,
    )
    // Prime at 6%: 360k over 30y costs 2158.38/month instead of 1877.93;
    // the fixed and variable tracks stay at 3140.74 + 1197.58.
    expect(live.tracks[1].monthlyPayment).toBeCloseTo(2158.38, 2)
    expect(live.monthlyPayment).toBeCloseTo(3140.7428 + 2158.3819 + 1197.5769, 2)

    expect(homePreviewTracksWithPrime(null)).toBe(HOME_PREVIEW_TRACKS)
    expect(homePreviewTracksWithPrime(undefined)).toBe(HOME_PREVIEW_TRACKS)
    expect(homePreviewTracksWithPrime(Number.NaN)).toBe(HOME_PREVIEW_TRACKS)
  })

  it('prices non-prime sample tracks from live defaults when available', () => {
    const tracks = homePreviewTracksWithRates(6, { fixed: 5.1, variable5y: 5.2 })
    expect(tracks.map((track) => track.rate)).toEqual([5.1, 6, 5.2])
    // A partial live map falls back per missing type.
    const partial = homePreviewTracksWithRates(null, { fixed: 5.1 })
    expect(partial.map((track) => track.rate)).toEqual([5.1, 4.75, 4.37])
    // Invalid live values are ignored like a missing map.
    expect(homePreviewTracksWithRates(null, { fixed: 0, variable5y: 100 })).toBe(
      HOME_PREVIEW_TRACKS,
    )
    expect(homePreviewTracksWithRates(null, {})).toBe(HOME_PREVIEW_TRACKS)
  })

  it('normalizes relative shares and gives the rounding remainder to the last track', () => {
    const fromPercent = buildHomeCalculatorPreview(
      HOME_PREVIEW_LOAN,
      HOME_PREVIEW_YEARS,
      HOME_PREVIEW_TRACKS.map((track) => ({ ...track, share: track.share * 100 })),
    )
    expect(fromPercent.tracks.map((track) => track.share)).toEqual([0.5, 0.3, 0.2])
    expect(fromPercent.monthlyPayment).toBeCloseTo(
      HOME_CALCULATOR_PREVIEW.monthlyPayment,
      10,
    )

    const thirds = buildHomeCalculatorPreview(1000, 10, [
      { type: 'fixed', share: 1, rate: 4.5 },
      { type: 'prime', share: 1, rate: 5.75 },
      { type: 'variable5y', share: 1, rate: 4.3 },
    ])
    expect(thirds.tracks.map((track) => track.amount)).toEqual([333, 333, 334])
    expect(thirds.tracks.reduce((sum, track) => sum + track.amount, 0)).toBe(1000)
  })

  it('filters invalid tracks and returns zeroed output for unusable scenarios', () => {
    const zeroLoan = buildHomeCalculatorPreview(0, 30)
    expect(zeroLoan.monthlyPayment).toBe(0)
    expect(zeroLoan.totalInterest).toBe(0)
    expect(zeroLoan.averageRate).toBe(0)
    expect(zeroLoan.tracks).toEqual([])

    const nanYears = buildHomeCalculatorPreview(1_000_000, Number.NaN)
    expect(nanYears.monthlyPayment).toBe(0)
    expect(nanYears.tracks).toEqual([])

    const noTracks = buildHomeCalculatorPreview(1_000_000, 30, [])
    expect(noTracks.monthlyPayment).toBe(0)
    expect(noTracks.tracks).toEqual([])

    const badShares = buildHomeCalculatorPreview(1_000_000, 30, [
      { type: 'fixed', share: 0, rate: 4.5 },
      { type: 'prime', share: Number.NaN, rate: 5.75 },
      { type: 'variable5y', share: 0.5, rate: -1 },
    ])
    expect(badShares.monthlyPayment).toBe(0)
    expect(badShares.tracks).toEqual([])

    const mixed = buildHomeCalculatorPreview(1_000_000, 30, [
      { type: 'fixed', share: 1, rate: 4.5 },
      { type: 'prime', share: 0, rate: 5.75 },
    ])
    expect(mixed.tracks).toHaveLength(1)
    expect(mixed.tracks[0].amount).toBe(1_000_000)
    expect(mixed.tracks[0].share).toBe(1)
  })
})

describe('pickHomeShopDesigns', () => {
  it('orders by best seller, featured, hero, badges, then catalogue order', () => {
    const catalogue = [
      design('first'),
      design('featured', { featured: true }),
      design(SHOP_HERO_SLUG),
      design('badge', { badge: 'new' }),
      design('seller', { salesCount: 10, rating: rating(4.2, 3) }),
      design('runner', { salesCount: 10, rating: rating(4.8, 2) }),
    ]
    const picked = pickHomeShopDesigns(catalogue, 5)
    expect(picked.map((item) => item.slug)).toEqual([
      'runner',
      'featured',
      SHOP_HERO_SLUG,
      'badge',
      'first',
    ])
  })

  it('breaks sales ties by rating average, then review count, then catalogue order', () => {
    const byAverage = pickHomeShopDesigns(
      [
        design('a', { salesCount: 5, rating: rating(4.5, 10) }),
        design('b', { salesCount: 5, rating: rating(4.9, 1) }),
      ],
      1,
    )
    expect(byAverage.map((item) => item.slug)).toEqual(['b'])

    const byCount = pickHomeShopDesigns(
      [
        design('a', { salesCount: 5, rating: rating(4.5, 2) }),
        design('b', { salesCount: 5, rating: rating(4.5, 8) }),
      ],
      1,
    )
    expect(byCount.map((item) => item.slug)).toEqual(['b'])

    const byOrder = pickHomeShopDesigns(
      [
        design('a', { salesCount: 5, rating: rating(4.5, 2) }),
        design('b', { salesCount: 5, rating: rating(4.5, 2) }),
      ],
      1,
    )
    expect(byOrder.map((item) => item.slug)).toEqual(['a'])
  })

  it('skips the best-seller slot when nothing has sold and dedupes overlaps', () => {
    const catalogue = [
      design('plain'),
      design('featured-hero', { featured: true, badge: 'bestseller' }),
      design(SHOP_HERO_SLUG),
      design('other', { badge: 'most-loved' }),
    ]
    const picked = pickHomeShopDesigns(catalogue, 4)
    expect(picked.map((item) => item.slug)).toEqual([
      'featured-hero',
      SHOP_HERO_SLUG,
      'other',
      'plain',
    ])
    expect(new Set(picked.map((item) => item.slug)).size).toBe(picked.length)
  })

  it('caps at count and handles empty or short catalogues', () => {
    const catalogue = [design('only', { salesCount: 3, featured: true })]
    expect(pickHomeShopDesigns([], 4)).toEqual([])
    expect(pickHomeShopDesigns(catalogue, 0)).toEqual([])
    expect(pickHomeShopDesigns(catalogue, -2)).toEqual([])
    expect(pickHomeShopDesigns(catalogue, 4).map((item) => item.slug)).toEqual([
      'only',
    ])
    expect(pickHomeShopDesigns(catalogue, Number.NaN)).toEqual([])
  })
})
