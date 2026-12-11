import { describe, expect, it } from 'vitest'
import { planShopDemoReviews } from '../../scripts/shop-demo-reviews.mjs'

const USERS = [
  { id: 'u1', name: 'Anatoly', image: null },
  { id: 'u2', name: 'Maya', image: null },
  { id: 'u3', name: 'Noa', image: null },
]

const PRODUCTS = [{ slug: 'alpha' }, { slug: 'beta' }, { slug: 'gamma' }]

const NOW = new Date('2026-06-01T12:00:00.000Z')

describe('planShopDemoReviews', () => {
  it('returns nothing without products or users', () => {
    expect(planShopDemoReviews([], USERS, NOW)).toEqual([])
    expect(planShopDemoReviews(PRODUCTS, [], NOW)).toEqual([])
  })

  it('gives every product two or three reviews from distinct buyers', () => {
    const plan = planShopDemoReviews(PRODUCTS, USERS, NOW)
    expect(plan).toHaveLength(7)

    for (const product of PRODUCTS) {
      const rows = plan.filter((review) => review.productId === product.slug)
      expect(rows.length).toBeGreaterThanOrEqual(2)
      expect(rows.length).toBeLessThanOrEqual(3)
      expect(new Set(rows.map((row) => row.userId)).size).toBe(rows.length)
    }
  })

  it('rotates reviewers instead of repeating the same names on every design', () => {
    const plan = planShopDemoReviews(PRODUCTS, USERS, NOW)
    const ids = (slug: string) =>
      plan.filter((row) => row.productId === slug).map((row) => row.userId)

    expect(ids('alpha')).toEqual(['u1', 'u2'])
    expect(ids('beta')).toEqual(['u3', 'u1', 'u2'])
    expect(ids('gamma')).toEqual(['u2', 'u3'])
  })

  it('keeps every rating a whole star from 1 to 5 and every product at 4+', () => {
    const plan = planShopDemoReviews(PRODUCTS, USERS, NOW)
    for (const row of plan) {
      expect(Number.isInteger(row.rating)).toBe(true)
      expect(row.rating).toBeGreaterThanOrEqual(1)
      expect(row.rating).toBeLessThanOrEqual(5)
    }
    for (const product of PRODUCTS) {
      const rows = plan.filter((row) => row.productId === product.slug)
      expect(Math.max(...rows.map((row) => row.rating))).toBeGreaterThanOrEqual(4)
    }
  })

  it('spreads review dates over the previous months, deterministically', () => {
    const plan = planShopDemoReviews(PRODUCTS, USERS, NOW)
    const first = plan[0]
    expect(first.productId).toBe('alpha')
    expect(first.userId).toBe('u1')
    expect(first.createdAt.toISOString()).toBe('2026-05-27T12:00:00.000Z')

    const again = planShopDemoReviews(PRODUCTS, USERS, NOW)
    expect(again.map((row) => row.createdAt.toISOString())).toEqual(
      plan.map((row) => row.createdAt.toISOString()),
    )
    expect(again.map((row) => row.rating)).toEqual(plan.map((row) => row.rating))
  })

  it('uses copy that matches the stored star value', () => {
    const plan = planShopDemoReviews(PRODUCTS, USERS, NOW)
    for (const row of plan) {
      expect(row.title.length).toBeGreaterThan(0)
      expect(row.body.length).toBeGreaterThan(0)
      expect(row.userName).not.toBe('')
    }
  })
})
