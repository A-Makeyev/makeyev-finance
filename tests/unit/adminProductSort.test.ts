import { describe, expect, it } from 'vitest'
import {
  productMatchesAdminSearch,
  sortAdminProductsByCreated,
} from '@/features/shop/adminProduct'

const product = (slug: string, createdAt: string | null, position: number, name = slug) => ({
  slug,
  name,
  createdAt,
  position,
})

describe('admin product date sort', () => {
  it('puts the newest product first', () => {
    const products = [
      product('old', '2026-01-01T00:00:00.000Z', 0),
      product('new', '2026-03-01T00:00:00.000Z', 2),
      product('middle', '2026-02-01T00:00:00.000Z', 1),
    ]
    expect(sortAdminProductsByCreated(products, 'newest').map((item) => item.slug)).toEqual([
      'new',
      'middle',
      'old',
    ])
  })

  it('puts the oldest product first', () => {
    const products = [
      product('old', '2026-01-01T00:00:00.000Z', 0),
      product('new', '2026-03-01T00:00:00.000Z', 2),
      product('middle', '2026-02-01T00:00:00.000Z', 1),
    ]
    expect(sortAdminProductsByCreated(products, 'oldest').map((item) => item.slug)).toEqual([
      'old',
      'middle',
      'new',
    ])
  })

  it('uses catalogue position when dates match and puts missing dates last', () => {
    const products = [
      product('first', '2026-01-01T00:00:00.000Z', 0),
      product('missing', null, 1),
      product('second', '2026-01-01T00:00:00.000Z', 2),
    ]
    expect(sortAdminProductsByCreated(products, 'newest').map((item) => item.slug)).toEqual([
      'second',
      'first',
      'missing',
    ])
    expect(sortAdminProductsByCreated(products, 'oldest').map((item) => item.slug)).toEqual([
      'first',
      'second',
      'missing',
    ])
  })
})

describe('admin product search', () => {
  it('matches name or slug and ignores case and spaces', () => {
    const item = product('bull-run', '2026-01-01T00:00:00.000Z', 0, 'Bull Run Shirt')
    expect(productMatchesAdminSearch(item, '  bull ')).toBe(true)
    expect(productMatchesAdminSearch(item, 'RUN')).toBe(true)
    expect(productMatchesAdminSearch(item, 'bear')).toBe(false)
    expect(productMatchesAdminSearch(item, '')).toBe(true)
  })
})
