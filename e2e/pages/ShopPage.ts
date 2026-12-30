import { expect, type Locator, type Page } from '@playwright/test'
import type { ShopColour, ShopSize, ShopTheme } from '../../src/features/shop/product'

export class ShopPage {
  readonly page: Page
  readonly heading: Locator
  readonly hero: Locator
  readonly heroLink: Locator
  readonly heroImages: Locator
  readonly filters: Locator
  readonly search: Locator
  readonly searchClear: Locator
  readonly filterCount: Locator
  readonly filterClear: Locator
  readonly sort: Locator
  readonly filterEmpty: Locator
  readonly filterEmptyClear: Locator
  readonly themeIntro: Locator
  readonly cardFrontImage: Locator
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
  readonly bagLine: Locator
  readonly bagClose: Locator
  readonly bagCheckout: Locator
  readonly bagTotal: Locator
  readonly bagDiscount: Locator
  readonly discountForm: Locator
  readonly discountInput: Locator
  readonly discountApply: Locator
  readonly discountApplied: Locator
  readonly discountRemove: Locator
  readonly discountError: Locator
  readonly bagError: Locator
  readonly checkoutForm: Locator
  readonly checkoutSavedAddresses: Locator
  readonly checkoutNewAddress: Locator
  readonly checkoutError: Locator
  readonly checkoutEmail: Locator
  readonly checkoutFullName: Locator
  readonly checkoutPhone: Locator
  readonly checkoutStreet: Locator
  readonly checkoutApartment: Locator
  readonly checkoutCity: Locator
  readonly checkoutCountry: Locator
  readonly checkoutPostalCode: Locator
  readonly bagTitle: Locator
  readonly bagEmpty: Locator
  readonly bagMarketing: Locator
  readonly wishlistTitle: Locator
  readonly wishlistEmpty: Locator
  readonly wishlistPriceAlert: Locator
  readonly wishlistPriceAlertClose: Locator
  readonly product: Locator
  readonly breadcrumb: Locator
  readonly galleryMain: Locator
  readonly galleryOpen: Locator
  readonly galleryImage: Locator
  readonly galleryViewer: Locator
  readonly galleryViewerImage: Locator
  readonly galleryClose: Locator
  readonly galleryNext: Locator
  readonly galleryPrevious: Locator
  readonly pagination: Locator
  readonly paginationNext: Locator
  readonly paginationPrevious: Locator
  readonly price: Locator
  readonly description: Locator
  readonly size: Locator
  readonly sizeGuide: Locator
  readonly sizeGuideModal: Locator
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
    this.heroLink = page.getByTestId('shop-hero-link')
    this.heroImages = this.hero.locator('img')
    this.filters = page.getByTestId('shop-filters')
    this.search = page.getByTestId('shop-search')
    this.searchClear = page.getByTestId('shop-search-clear')
    this.filterCount = page.getByTestId('shop-filter-count')
    this.filterClear = page.getByTestId('shop-filter-clear')
    this.sort = page.getByTestId('shop-sort')
    this.filterEmpty = page.getByTestId('shop-filter-empty')
    this.filterEmptyClear = page.getByTestId('shop-filter-empty-clear')
    this.themeIntro = page.getByTestId('shop-theme-intro')
    this.cardFrontImage = page.getByTestId('shop-card-front-image')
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
    this.bagLine = page.getByTestId('shop-bag-line')
    this.bagCheckout = page.getByTestId('shop-bag-checkout')
    this.bagTotal = page.getByTestId('shop-bag-total')
    this.bagDiscount = page.getByTestId('shop-bag-discount')
    this.discountForm = page.getByTestId('shop-discount-form')
    this.discountInput = page.getByTestId('shop-discount-input')
    this.discountApply = page.getByTestId('shop-discount-apply')
    this.discountApplied = page.getByTestId('shop-discount-applied')
    this.discountRemove = page.getByTestId('shop-discount-remove')
    this.discountError = page.getByTestId('shop-discount-error')
    this.bagError = page.getByTestId('shop-bag-error')
    this.checkoutForm = page.getByTestId('shop-checkout-form')
    this.checkoutSavedAddresses = page.getByTestId('shop-checkout-saved-address')
    this.checkoutNewAddress = page.getByTestId('shop-checkout-new-address')
    this.checkoutError = page.getByTestId('shop-checkout-error')
    this.checkoutEmail = page.getByTestId('shop-checkout-email')
    this.checkoutFullName = page.getByTestId('shop-checkout-fullName')
    this.checkoutPhone = page.getByTestId('shop-checkout-phone')
    this.checkoutStreet = page.getByTestId('shop-checkout-street')
    this.checkoutApartment = page.getByTestId('shop-checkout-apartment')
    this.checkoutCity = page.getByTestId('shop-checkout-city')
    this.checkoutCountry = page.getByTestId('shop-checkout-country')
    this.checkoutPostalCode = page.getByTestId('shop-checkout-postalCode')
    this.bagTitle = page.getByTestId('shop-bag-title')
    this.bagEmpty = page.getByTestId('shop-bag-empty')
    this.bagMarketing = page.getByTestId('shop-marketing')
    this.wishlistTitle = page.getByTestId('shop-wishlist-title')
    this.wishlistEmpty = page.getByTestId('shop-wishlist-empty')
    this.wishlistPriceAlert = page.getByTestId('shop-wishlist-price-alert-modal')
    this.wishlistPriceAlertClose = page.getByTestId('shop-wishlist-price-alert-modal-close')
    this.product = page.getByTestId('shop-product')
    this.breadcrumb = page.getByTestId('shop-breadcrumb-current')
    this.galleryMain = page.getByTestId('shop-gallery-main')
    this.galleryOpen = page.getByTestId('shop-gallery-open')
    this.galleryImage = page.getByTestId('shop-gallery-image')
    this.galleryViewer = page.getByTestId('shop-gallery-viewer')
    this.galleryViewerImage = page.getByTestId('shop-gallery-viewer-image')
    this.galleryClose = page.getByTestId('shop-gallery-close')
    this.galleryNext = page.getByTestId('shop-gallery-next')
    this.galleryPrevious = page.getByTestId('shop-gallery-previous')
    this.pagination = page.getByTestId('shop-pagination')
    this.paginationNext = page.getByTestId('shop-pagination-next')
    this.paginationPrevious = page.getByTestId('shop-pagination-previous')
    this.price = page.getByTestId('shop-price')
    this.description = page.getByTestId('shop-description')
    this.size = page.getByTestId('shop-size-S')
    this.sizeGuide = page.getByTestId('shop-size-guide')
    this.sizeGuideModal = page.getByTestId('shop-size-guide-modal')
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

  /** Seeds the persisted bag before the page loads, without adding through the UI. */
  async seedBag(cart: Array<{ productId: string; size: ShopSize; quantity: number }>): Promise<void> {
    await this.page.addInitScript(
      (state) => window.localStorage.setItem('shop_state_v1', JSON.stringify(state)),
      { cart, wishlist: [], discountCode: '' },
    )
  }

  cardByDesign(slug: string): Locator {
    return this.page.locator(`[data-testid="shop-card"][data-product="${slug}"]`)
  }

  /** One saved address button inside the checkout picker. */
  checkoutSavedAddress(id: string): Locator {
    return this.page.getByTestId(`shop-checkout-saved-address-${id}`)
  }

  filterColour(option: ShopColour | 'all'): Locator {
    return this.page.getByTestId(`shop-filter-colour-${option}`)
  }

  filterTheme(option: ShopTheme | 'all'): Locator {
    return this.page.getByTestId(`shop-filter-theme-${option}`)
  }

  galleryThumb(index: number): Locator {
    return this.page.getByTestId(`shop-gallery-thumb-${index}`)
  }

  /** One row of the size chart, e.g. the `M` row with its chest and length. */
  sizeGuideRow(size: ShopSize): Locator {
    return this.page.getByTestId(`shop-size-guide-${size}`)
  }

  /** Opens the size guide modal with the keyboard, like any button. */
  async openSizeGuide() {
    await this.sizeGuide.focus()
    await this.page.keyboard.press('Enter')
  }

  /** Closes the size guide modal with Escape. */
  async closeSizeGuide() {
    await this.page.keyboard.press('Escape')
  }

  /** A product-page details block: shipping, delivery, returns or care. */
  detail(key: 'shipping' | 'delivery' | 'returns' | 'care'): Locator {
    return this.page.getByTestId(`shop-detail-${key}`)
  }

  /** Opens a native `<details>` block the way a keyboard user would. */
  async toggleDetail(locator: Locator) {
    await locator.locator('summary').focus()
    await this.page.keyboard.press('Enter')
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

  /** Opens one named design from the grid, whatever its position in it. */
  async openProduct(slug: string) {
    await this.cardByDesign(slug).getByTestId('shop-view-product').click()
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
