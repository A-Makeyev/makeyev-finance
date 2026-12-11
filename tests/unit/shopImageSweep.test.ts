import { describe, expect, it } from 'vitest'
import {
  planOrphanShopImages,
  shopImageIdFromUrl,
} from '../../scripts/shop-image-sweep.mjs'

const A = 'a'.repeat(24)
const B = 'b'.repeat(24)
const C = 'c'.repeat(24)

describe('shop image sweep', () => {
  it('parses only own-app image URLs', () => {
    expect(shopImageIdFromUrl(`/api/shop/images/${A}`)).toBe(A)
    expect(shopImageIdFromUrl('/merch/shirt-collection/front.png')).toBeNull()
    expect(shopImageIdFromUrl(`https://cdn.test/api/shop/images/${A}`)).toBeNull()
    expect(shopImageIdFromUrl(`/api/shop/images/${'z'.repeat(24)}`)).toBeNull()
    expect(shopImageIdFromUrl(undefined as unknown as string)).toBeNull()
  })

  it('keeps every image a product gallery or review photo references', () => {
    const orphans = planOrphanShopImages(
      [A, B, C],
      [`/api/shop/images/${A}`, `/api/shop/images/${B}`, '/merch/ignored.png'],
    )
    expect(orphans).toEqual([C])
  })

  it('returns nothing when every stored image is referenced', () => {
    expect(planOrphanShopImages([A, B], [`/api/shop/images/${A}`, `/api/shop/images/${B}`])).toEqual([])
  })

  it('deduplicates ids and ignores malformed stored rows', () => {
    expect(
      planOrphanShopImages([A, A, 'not-an-id', B, B], [`/api/shop/images/${A}`]),
    ).toEqual([B])
  })

  it('treats an empty store or empty reference list safely', () => {
    expect(planOrphanShopImages([], [`/api/shop/images/${A}`])).toEqual([])
    expect(planOrphanShopImages([A, B], [])).toEqual([A, B])
  })
})
