import { expect, type Locator, type Page } from '@playwright/test'
import type { ShopColour, ShopTheme } from '../../src/features/shop/product'

export class ShopPage {
  readonly page: Page
  readonly heading: Locator
  readonly hero: Locator
  readonly filters: Locator
  readonly search: Locator
  readonly searchClear: Locator
  readonly filterCount: Locator
  readonly filterClear: Locator
  readonly filterEmpty: Locator
  readonly filterEmptyClear: Locator
  readonly grid: Locator
  readonly card: Locator
  readonly viewProduct: Locator
  readonly cardPrice: Locator
  readonly wishlistToggle: Locator
  readonly cardWishlistToggle: Locator
  readonly wishlistLink: Locator
  readonly bagButton: Locator
  readonly bagCount: Locator
  readonly bagDrawer: Locator
  readonly bagClose: Locator
  readonly bagCheckout: Locator
  readonly bagTitle: Locator
  readonly bagEmpty: Locator
  readonly wishlistTitle: Locator
  readonly wishlistEmpty: Locator
  readonly product: Locator
  readonly breadcrumb: Locator
  readonly galleryMain: Locator
  readonly galleryImage: Locator
  readonly galleryViewer: Locator
  readonly galleryViewerImage: Locator
  readonly galleryClose: Locator
  readonly galleryNext: Locator
  readonly galleryPrevious: Locator
  readonly galleryZoom: Locator
  readonly price: Locator
  readonly size: Locator
  readonly addToBag: Locator
  readonly buyNow: Locator
  readonly unavailable: Locator
  readonly canceled: Locator
  readonly thankYou: Locator
  readonly thanksBack: Locator

  constructor(page: Page) {
    this.page = page
    this.heading = page.getByRole('heading', { level: 1 })
    this.hero = page.getByTestId('shop-hero')
    this.filters = page.getByTestId('shop-filters')
    this.search = page.getByTestId('shop-search')
    this.searchClear = page.getByTestId('shop-search-clear')
    this.filterCount = page.getByTestId('shop-filter-count')
    this.filterClear = page.getByTestId('shop-filter-clear')
    this.filterEmpty = page.getByTestId('shop-filter-empty')
    this.filterEmptyClear = page.getByTestId('shop-filter-empty-clear')
    this.grid = page.getByTestId('shop-grid')
    this.card = page.getByTestId('shop-card')
    this.viewProduct = page.getByTestId('shop-view-product')
    this.cardPrice = page.getByTestId('shop-card-price')
    this.wishlistToggle = page.getByTestId('shop-product').getByTestId('shop-wishlist-toggle')
    this.cardWishlistToggle = page.getByTestId('shop-card').first().getByTestId('shop-wishlist-toggle')
    this.wishlistLink = page.getByTestId('shop-wishlist-link')
    this.bagButton = page.getByTestId('shop-bag-button')
    this.bagCount = page.getByTestId('shop-bag-count')
    this.bagDrawer = page.getByTestId('shop-bag-drawer')
    this.bagClose = page.getByTestId('shop-bag-close')
    this.bagCheckout = page.getByTestId('shop-bag-checkout')
    this.bagTitle = page.getByTestId('shop-bag-title')
    this.bagEmpty = page.getByTestId('shop-bag-empty')
    this.wishlistTitle = page.getByTestId('shop-wishlist-title')
    this.wishlistEmpty = page.getByTestId('shop-wishlist-empty')
    this.product = page.getByTestId('shop-product')
    this.breadcrumb = page.getByTestId('shop-breadcrumb-current')
    this.galleryMain = page.getByTestId('shop-gallery-main')
    this.galleryImage = page.getByTestId('shop-gallery-image')
    this.galleryViewer = page.getByTestId('shop-gallery-viewer')
    this.galleryViewerImage = page.getByTestId('shop-gallery-viewer-image')
    this.galleryClose = page.getByTestId('shop-gallery-close')
    this.galleryNext = page.getByTestId('shop-gallery-next')
    this.galleryPrevious = page.getByTestId('shop-gallery-previous')
    this.galleryZoom = page.getByTestId('shop-gallery-zoom')
    this.price = page.getByTestId('shop-price')
    this.size = page.getByTestId('shop-size-S')
    this.addToBag = page.getByTestId('shop-add-to-bag')
    this.buyNow = page.getByTestId('shop-buy-now')
    this.unavailable = page.getByTestId('shop-unavailable')
    this.canceled = page.getByTestId('shop-canceled')
    this.thankYou = page.getByTestId('shop-thank-you')
    this.thanksBack = page.getByTestId('shop-thanks-back')
  }

  async goto(path = '/shop') {
    await this.page.goto(path)
    await this.page.waitForFunction("document.documentElement.dataset.hydrated === 'true'")
  }

  cardByDesign(slug: string): Locator {
    return this.page.locator(`[data-testid="shop-card"][data-product="${slug}"]`)
  }

  filterColour(option: ShopColour | 'all'): Locator {
    return this.page.getByTestId(`shop-filter-colour-${option}`)
  }

  filterTheme(option: ShopTheme | 'all'): Locator {
    return this.page.getByTestId(`shop-filter-theme-${option}`)
  }

  galleryThumb(key: 'front' | 'back' | 'detail'): Locator {
    return this.page.getByTestId(`shop-gallery-thumb-${key}`)
  }

  /**
   * A one-finger horizontal swipe, in the direction the next/previous slide
   * actually enters from for the page's reading direction. Touch events are
   * synthesized because Playwright has no touch-swipe helper.
   */
  private async swipe(testId: string, direction: 'next' | 'previous') {
    await this.page.evaluate(
      ({ testId, direction }) => {
        const el = document.querySelector(`[data-testid="${testId}"]`) as HTMLElement | null
        if (!el) throw new Error(`swipe target not found: ${testId}`)
        const rect = el.getBoundingClientRect()
        const rtl = document.documentElement.dir === 'rtl'
        const startX = rect.left + rect.width / 2
        const startY = rect.top + rect.height / 2
        const distance = Math.min(160, rect.width * 0.3)
        const towardRight = direction === 'next' ? rtl : !rtl
        const endX = startX + (towardRight ? distance : -distance)
        const start = new Touch({
          identifier: 1,
          target: el,
          clientX: startX,
          clientY: startY,
        })
        const end = new Touch({ identifier: 1, target: el, clientX: endX, clientY: startY })
        const init = { bubbles: true, cancelable: true }
        el.dispatchEvent(
          new TouchEvent('touchstart', {
            ...init,
            touches: [start],
            targetTouches: [start],
            changedTouches: [start],
          }),
        )
        el.dispatchEvent(
          new TouchEvent('touchend', {
            ...init,
            touches: [],
            targetTouches: [],
            changedTouches: [end],
          }),
        )
      },
      { testId, direction },
    )
  }

  async swipeGallery(direction: 'next' | 'previous') {
    await this.swipe('shop-gallery-main', direction)
  }

  async swipeViewer(direction: 'next' | 'previous') {
    await this.swipe('shop-gallery-viewer-canvas', direction)
  }

  async openFirstProduct() {
    await this.viewProduct.first().click()
  }

  async openBag() {
    await this.bagButton.click()
  }

  async expectLayout(direction: 'rtl' | 'ltr') {
    expect(await this.page.evaluate(() => document.documentElement.dir)).toBe(direction)
    expect(
      await this.page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(1)
  }
}
