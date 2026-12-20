import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SHOP_SIZES } from '@/features/shop/product'
import {
  DEMO_SHIPPING,
  DEMO_STOCK_BY_SIZE,
  DEMO_UNIT_PRICE,
  LOW_STOCK_THRESHOLD,
  SHOP_PRODUCTS,
  findShopProduct,
} from '@/server/shop/catalog'
import { getShopPricing } from '@/server/shop/config'
import { SHOP_SEED_DESIGNS as SHOP_DESIGNS } from '@/server/shop/seedDesigns'

describe('product catalogue', () => {
  it('has exactly one record for every design, with a unique sku', () => {
    expect(SHOP_PRODUCTS).toHaveLength(SHOP_DESIGNS.length)
    const skus = new Set(SHOP_PRODUCTS.map((product) => product.sku))
    expect(skus.size).toBe(SHOP_PRODUCTS.length)
    for (const design of SHOP_DESIGNS) {
      expect(findShopProduct(design.slug)?.sku, design.slug).toBeTruthy()
    }
    expect(findShopProduct('no-such-design')).toBeNull()
  })

  it('gives every record a real price and a full size range with stock', () => {
    for (const product of SHOP_PRODUCTS) {
      expect(product.status, product.sku).toBe('active')
      expect(product.currency, product.sku).toBe('ILS')
      expect(product.price, product.sku).toBe(DEMO_UNIT_PRICE)
      expect(product.price).toBeGreaterThan(0)
      expect(product.compareAtPrice === null || product.compareAtPrice > product.price).toBe(true)
      expect([...product.sizes]).toEqual([...SHOP_SIZES])
      expect(product.weightGrams).toBeGreaterThan(0)
      for (const size of SHOP_SIZES) {
        expect(Number.isInteger(product.stock[size]), `${product.sku} ${size}`).toBe(true)
        expect(product.stock[size], `${product.sku} ${size}`).toBeGreaterThanOrEqual(0)
      }
      expect(product.lowStockThreshold).toBe(LOW_STOCK_THRESHOLD)
    }
  })

  it('has unique slugs and photos that exist on disk, with the back leading when it has one', () => {
    const slugs = new Set(SHOP_DESIGNS.map((design) => design.slug))
    expect(slugs.size).toBe(SHOP_DESIGNS.length)
    for (const design of SHOP_DESIGNS) {
      expect(design.gallery.length, design.slug).toBeGreaterThanOrEqual(1)
      expect(design.gallery[0], design.slug).toMatch(/-(back|front)\.png$/)
      if (design.gallery.length > 1) {
        expect(design.gallery[0], design.slug).toMatch(/-back\.png$/)
        expect(design.gallery[1], design.slug).toMatch(/-front\.png$/)
      }
      for (const src of design.gallery) {
        expect(fs.existsSync(path.join(process.cwd(), 'public', src)), `${design.slug} ${src}`).toBe(
          true,
        )
      }
    }
  })

  it('does not share the demo stock object between records', () => {
    expect(SHOP_PRODUCTS[0].stock).not.toBe(SHOP_PRODUCTS[1].stock)
    expect(SHOP_PRODUCTS[0].stock).not.toBe(DEMO_STOCK_BY_SIZE)
    expect(SHOP_PRODUCTS[0].stock).toEqual(DEMO_STOCK_BY_SIZE)
  })
})

describe('demo pricing', () => {
  it('falls back to the demo price only when neither variable is set', () => {
    expect(getShopPricing({})).toEqual({ unitPrice: DEMO_UNIT_PRICE, shipping: DEMO_SHIPPING })
    expect(getShopPricing({ OTHER: 'x' })).toEqual({
      unitPrice: DEMO_UNIT_PRICE,
      shipping: DEMO_SHIPPING,
    })
  })

  it('uses the configured pair, including free shipping', () => {
    expect(
      getShopPricing({ SHOP_PRODUCT_PRICE_ILS: '89', SHOP_SHIPPING_ILS: '0' }),
    ).toEqual({ unitPrice: 89, shipping: 0 })
  })

  it('refuses a half-set pair instead of guessing the other value', () => {
    expect(getShopPricing({ SHOP_PRODUCT_PRICE_ILS: '89' })).toBeNull()
    expect(getShopPricing({ SHOP_SHIPPING_ILS: '15' })).toBeNull()
  })
})
