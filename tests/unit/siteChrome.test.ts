import { describe, expect, it } from 'vitest'
import { navStartsSolid, shouldHideFooter } from '@/lib/siteChrome'

describe('shouldHideFooter', () => {
  it('hides the footer on the sign-in, profile and workspace surfaces', () => {
    for (const pathname of [
      '/login',
      '/profile',
      '/client',
      '/advisor',
      '/admin',
      '/admin/products',
    ]) {
      expect(shouldHideFooter(pathname), pathname).toBe(true)
    }
  })

  it('keeps the footer on public, shop and lookalike routes', () => {
    // Spot checks for the pages around them, including ones whose names start
    // with the same prefix (a startsWith bug would show here).
    for (const pathname of [
      '/',
      '/calculators',
      '/services',
      '/articles',
      '/shop',
      '/shop/bag',
      '/logins',
      '/profiles',
      '/shopping',
      '/administrator',
    ]) {
      expect(shouldHideFooter(pathname), pathname).toBe(false)
    }
  })
})

describe('navStartsSolid', () => {
  it('starts solid on the profile page', () => {
    expect(navStartsSolid('/profile')).toBe(true)
  })

  it('starts solid on the combined-loan page, whose first screen is the page surface', () => {
    expect(navStartsSolid('/combined')).toBe(true)
  })

  it('starts solid across the client and professional workspaces', () => {
    for (const pathname of ['/client', '/profile', '/advisor', '/admin', '/admin/orders']) {
      expect(navStartsSolid(pathname), pathname).toBe(true)
    }
  })

  it('starts solid across the shop, whose first screen is the page surface', () => {
    for (const pathname of [
      '/shop',
      '/shop/bag',
      '/shop/wishlist',
      '/shop/thank-you',
      '/shop/products/bought-the-dip',
    ]) {
      expect(navStartsSolid(pathname), pathname).toBe(true)
    }
  })

  it('starts solid across the admin panel, whose first screen is the page surface', () => {
    for (const pathname of [
      '/admin',
      '/admin/products',
      '/admin/discounts',
      '/admin/orders',
      '/admin/reviews',
    ]) {
      expect(navStartsSolid(pathname), pathname).toBe(true)
    }
  })

  it('keeps the transparent top everywhere else', () => {
    // The hero pages and the auth screens all have a dark first screen for the
    // glass to sit on; `/profiles` and `/shopping` guard the exact-match and
    // the `/shop/` prefix rules.
    for (const pathname of [
      '/',
      '/calculators',
      '/services',
      '/articles',
      '/login',
      '/profiles',
      '/shopping',
      '/administrator',
    ]) {
      expect(navStartsSolid(pathname), pathname).toBe(false)
    }
  })
})


