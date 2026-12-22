import { describe, expect, it } from 'vitest'
import {
  areaShowsMarketStrips,
  areaShowsShopActions,
  isNavItemActive,
  isWorkspaceArea,
  navItemsForArea,
  siteAreaForPath,
} from '@/lib/siteAreas'

describe('siteAreaForPath', () => {
  it('keeps public routes in the public area', () => {
    for (const pathname of [
      '/',
      '/services',
      '/calculators',
      '/articles',
      '/articles/prepayment-penalties',
      '/compare',
      '/combined',
      '/eligibility',
      '/rates',
      '/refinance',
      '/contact',
      '/login',
    ]) {
      expect(siteAreaForPath(pathname), pathname).toBe('public')
    }
  })

  it('classifies the client portal and profile as the client area', () => {
    for (const pathname of ['/client', '/client/cases', '/profile']) {
      expect(siteAreaForPath(pathname), pathname).toBe('client')
    }
  })

  it('classifies advisor and admin routes as the professional area', () => {
    for (const pathname of ['/advisor', '/admin', '/admin/products', '/admin/orders']) {
      expect(siteAreaForPath(pathname), pathname).toBe('professional')
    }
  })

  it('classifies the shop and every nested shop page as the shop area', () => {
    for (const pathname of [
      '/shop',
      '/shop/products/bought-the-dip',
      '/shop/themes/bulls-bears',
      '/shop/bag',
      '/shop/wishlist',
      '/shop/thank-you',
    ]) {
      expect(siteAreaForPath(pathname), pathname).toBe('shop')
    }
  })

  it('does not let lookalike prefixes fall into a gated or shop area', () => {
    for (const pathname of ['/profiles', '/shopping', '/administrator', '/advisorx', '/clients']) {
      expect(siteAreaForPath(pathname), pathname).toBe('public')
    }
  })
})

describe('area capabilities', () => {
  it('marks client and professional as workspaces', () => {
    expect(isWorkspaceArea('client')).toBe(true)
    expect(isWorkspaceArea('professional')).toBe(true)
    expect(isWorkspaceArea('public')).toBe(false)
    expect(isWorkspaceArea('shop')).toBe(false)
  })

  it('keeps market strips on public and shop pages only', () => {
    expect(areaShowsMarketStrips('public')).toBe(true)
    expect(areaShowsMarketStrips('shop')).toBe(true)
    expect(areaShowsMarketStrips('client')).toBe(false)
    expect(areaShowsMarketStrips('professional')).toBe(false)
  })

  it('keeps wishlist and bag controls on public and shop pages only', () => {
    expect(areaShowsShopActions('public')).toBe(true)
    expect(areaShowsShopActions('shop')).toBe(true)
    expect(areaShowsShopActions('client')).toBe(false)
    expect(areaShowsShopActions('professional')).toBe(false)
  })
})

describe('navItemsForArea', () => {
  it('keeps the public navigation unchanged', () => {
    expect(navItemsForArea('public').map((item) => item.id)).toEqual([
      'home',
      'services',
      'calculators',
      'articles',
      'shop',
      'contact',
    ])
    expect(navItemsForArea('public', { isAdmin: true }).map((item) => item.id)).toEqual([
      'home',
      'services',
      'calculators',
      'articles',
      'shop',
      'contact',
    ])
  })

  it('gives the client shell portal-focused links without admin controls', () => {
    const ids = navItemsForArea('client', { isAdmin: true }).map((item) => item.id)
    expect(ids).toEqual(['client', 'profile', 'calculators', 'shop'])
    expect(ids).not.toContain('admin')
    expect(ids).not.toContain('services')
  })

  it('shows the admin console only to admins in the professional shell', () => {
    expect(navItemsForArea('professional').map((item) => item.id)).toEqual([
      'advisor',
      'client',
      'calculators',
    ])
    expect(navItemsForArea('professional', { isAdmin: true }).map((item) => item.id)).toEqual([
      'advisor',
      'admin',
      'client',
      'calculators',
    ])
  })

  it('keeps the shop shell product-focused', () => {
    const ids = navItemsForArea('shop', { isAdmin: true }).map((item) => item.id)
    expect(ids).toEqual(['shop', 'calculators', 'contact'])
    expect(ids).not.toContain('admin')
    expect(ids).not.toContain('services')
  })
})

describe('isNavItemActive', () => {
  const adminItem = navItemsForArea('professional', { isAdmin: true }).find(
    (item) => item.id === 'admin',
  )!

  it('marks the admin item active across every admin section', () => {
    expect(isNavItemActive(adminItem, '/admin')).toBe(true)
    expect(isNavItemActive(adminItem, '/admin/products')).toBe(true)
    expect(isNavItemActive(adminItem, '/admin/orders')).toBe(true)
    expect(isNavItemActive(adminItem, '/administrator')).toBe(false)
  })

  it('keeps ordinary items exact-match so nested routes do not double-highlight', () => {
    const shopItem = navItemsForArea('shop').find((item) => item.id === 'shop')!
    expect(isNavItemActive(shopItem, '/shop')).toBe(true)
    expect(isNavItemActive(shopItem, '/shop/bag')).toBe(false)
  })
})
