import { test, expect } from '../../fixtures'
import { ShopPage } from '../../pages/ShopPage'
import { mockGetSessionUser } from '../../support/authMocks'

test('shows the collection and opens a design from the grid', async ({ mockedPage }) => {
  await mockGetSessionUser(mockedPage)
  const shop = new ShopPage(mockedPage)
  await shop.goto()

  await expect(shop.hero).toBeVisible()
  await expect(shop.heading).toHaveText('תלבשו את השוק.')
  await expect(shop.grid).toBeVisible()
  await expect(shop.card).toHaveCount(50)
  await expect(shop.cardByDesign('stonks-only-go-up')).toContainText('Stonks Only Go Up')
  await expect(shop.cardByDesign('buy-the-dip')).toContainText('Buy the Dip')
  await expect(shop.cardByDesign('load-bearing-stocks')).toContainText('Load Bearing Stocks')
  await expect(shop.cardByDesign('we-are-bagholders')).toContainText('My Bags Are Getting Heavy')

  await shop.openFirstProduct()
  await expect(mockedPage).toHaveURL(/\/shop\/products\/stonks-only-go-up$/)
  await expect(shop.product).toBeVisible()
  await expect(shop.heading).toHaveText('Stonks Only Go Up')
  await expect(shop.breadcrumb).toHaveText('Stonks Only Go Up')
})

test('filters the catalogue by colour and print theme', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop')

  await expect(shop.filters).toBeVisible()
  await expect(shop.card).toHaveCount(50)
  await expect(shop.filterCount).toHaveText('מציג 50 מתוך 50 עיצובים')

  await shop.filterColour('black').click()
  await expect(shop.card).toHaveCount(22)
  await expect(shop.filterCount).toHaveText('מציג 22 מתוך 50 עיצובים')
  await expect(shop.filterColour('black')).toHaveAttribute('aria-pressed', 'true')
  await expect(shop.cardByDesign('are-you-gonna-short-that')).toBeVisible()
  await expect(shop.cardByDesign('bear-annihilator')).toHaveCount(0)

  await shop.filterTheme('slogans').click()
  await expect(shop.card).toHaveCount(8)
  await expect(shop.cardByDesign('not-a-loss-if-you-dont-sell')).toBeVisible()
  await expect(shop.filterTheme('slogans')).toHaveAttribute('aria-pressed', 'true')

  await shop.filterColour('burgundy').click()
  await expect(shop.filterEmpty).toBeVisible()
  await expect(shop.card).toHaveCount(0)
  await expect(shop.filterCount).toHaveText('מציג 0 מתוך 50 עיצובים')

  await shop.filterEmptyClear.click()
  await expect(shop.card).toHaveCount(50)
  await expect(shop.filterColour('all')).toHaveAttribute('aria-pressed', 'true')
  await expect(shop.filterTheme('all')).toHaveAttribute('aria-pressed', 'true')
  await expect(shop.filterClear).toHaveCount(0)
})

test('searches the catalogue by design name and clears with Escape', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop')

  await shop.search.fill('bag')
  await expect(shop.card).toHaveCount(1)
  await expect(shop.filterCount).toHaveText('מציג 1 מתוך 50 עיצובים')
  await expect(shop.cardByDesign('we-are-bagholders')).toBeVisible()
  await expect(shop.cardByDesign('stonks-only-go-up')).toHaveCount(0)

  await shop.searchClear.click()
  await expect(shop.card).toHaveCount(50)
  await expect(shop.search).toHaveValue('')

  await shop.search.fill('moon')
  await expect(shop.card).toHaveCount(3)
  await shop.search.press('Escape')
  await expect(shop.card).toHaveCount(50)
  await expect(shop.filterClear).toHaveCount(0)
})

test('keeps the filters usable in English and from the keyboard', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/en/shop')

  const green = shop.filterColour('green')
  await green.focus()
  await mockedPage.keyboard.press('Enter')
  await expect(green).toHaveAttribute('aria-pressed', 'true')
  await expect(shop.card).toHaveCount(3)
  await expect(shop.cardByDesign('bear-annihilator')).toBeVisible()
  await expect(shop.filterTheme('bulls-bears')).toHaveText('Bulls & Bears')
  await expect(shop.filters).toContainText('Filter designs')
})

test('keeps the site navigation readable on the light shop pages', async ({ mockedPage }) => {
  await mockedPage.setViewportSize({ width: 1440, height: 900 })
  await mockedPage.addInitScript(() => localStorage.setItem('site_theme', 'light'))
  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop')

  // The shop opens on the plain page surface, not a dark hero, so the bar has
  // to start in its solid state; the transparent top would paint white links
  // on near-white. Both the class and the rendered ink are checked.
  await expect(mockedPage.getByTestId('navbar')).toHaveClass(/navbar-scrolling/)
  const color = await mockedPage
    .getByTestId('nav-link-shop')
    .evaluate((node) => getComputedStyle(node).color)
  expect(color).toBe('rgb(15, 15, 15)')
})

test('keeps the catalogue and product detail contained in both directions', async ({
  mockedPage,
}) => {
  for (const width of [360, 768, 1440]) {
    for (const locale of ['he', 'en']) {
      for (const theme of ['light', 'dark']) {
        await mockedPage.setViewportSize({ width, height: 900 })
        await mockedPage.addInitScript(value => localStorage.setItem('site_theme', value), theme)
        const shop = new ShopPage(mockedPage)

        await shop.goto(`${locale === 'en' ? '/en' : ''}/shop`)
        await expect(shop.hero).toBeVisible()
        await expect(shop.heading).toHaveText(
          locale === 'en' ? 'Wear the market.' : 'תלבשו את השוק.',
        )
        await shop.expectLayout(locale === 'en' ? 'ltr' : 'rtl')

        await shop.goto(`${locale === 'en' ? '/en' : ''}/shop/products/bought-the-dip`)
        await expect(shop.product).toBeVisible()
        await expect(shop.heading).toHaveText('Bought the Dip')
        await expect(shop.price).toBeVisible()
        await shop.expectLayout(locale === 'en' ? 'ltr' : 'rtl')
      }
    }
  }
})

test('saves a design to the wishlist and shows it on the wishlist page', async ({
  mockedPage,
}) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop/products/bought-the-dip')

  await expect(shop.wishlistToggle).toHaveAttribute('data-saved', 'false')
  await shop.wishlistToggle.click()
  await expect(shop.wishlistToggle).toHaveAttribute('data-saved', 'true')

  await shop.wishlistLink.click()
  await expect(mockedPage).toHaveURL(/\/shop\/wishlist$/)
  await expect(shop.wishlistTitle).toBeVisible()
  await expect(shop.card).toHaveCount(1)
  await expect(shop.cardByDesign('bought-the-dip')).toContainText('Bought the Dip')

  // Removing the last saved design falls back to the empty state.
  await shop.cardWishlistToggle.click()
  await expect(shop.wishlistEmpty).toBeVisible()
})

test('opens an empty bag drawer and an empty bag page', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto()

  await shop.openBag()
  await expect(shop.bagDrawer).toBeVisible()
  await expect(shop.bagDrawer).toContainText('העגלה ריקה')
  await shop.bagClose.click()
  await expect(shop.bagDrawer).toHaveCount(0)

  await shop.goto('/shop/bag')
  await expect(shop.bagTitle).toHaveText('העגלה שלכם')
  await expect(shop.bagEmpty).toBeVisible()
})

test('shows the cancel notice on the bag only when PayPal sends the buyer back', async ({
  mockedPage,
}) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop/bag?canceled=1')
  await expect(shop.canceled).toBeVisible()
  await expect(shop.canceled).toContainText('התשלום בוטל')

  await shop.goto('/shop/bag')
  await expect(shop.canceled).toHaveCount(0)
})

test('renders the paid and failed thank-you states in both languages', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)

  await shop.goto('/shop/thank-you?status=paid')
  await expect(shop.thankYou).toHaveAttribute('data-status', 'paid')
  await expect(shop.thankYou).toContainText('תודה על ההזמנה')

  await shop.goto('/shop/thank-you?status=failed')
  await expect(shop.thankYou).toHaveAttribute('data-status', 'failed')
  await expect(shop.thankYou).toContainText('התשלום לא הושלם')

  await shop.goto('/en/shop/thank-you?status=paid')
  await expect(shop.thankYou).toContainText('Thank you for your order')
})

test('switches product slides and opens them full screen with zoom', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop/products/bought-the-dip')

  await expect(shop.galleryImage).toHaveAttribute('alt', 'Bought the Dip, חזית')
  await shop.galleryThumb('back').click()
  await expect(shop.galleryImage).toHaveAttribute('alt', 'Bought the Dip, גב')
  await expect(shop.galleryImage).toHaveAttribute('src', /bought-the-dip-back\.webp$/)

  await shop.galleryMain.click()
  await expect(shop.galleryViewer).toBeVisible()
  await expect(shop.galleryViewerImage).toHaveAttribute('src', /bought-the-dip-back\.webp$/)

  await shop.galleryNext.click()
  await expect(shop.galleryViewerImage).toHaveAttribute('src', /bought-the-dip-front\.webp$/)
  await expect(shop.galleryViewer).toContainText('חזית')

  await shop.galleryZoom.click()
  await expect(shop.galleryZoom).toHaveAttribute('aria-pressed', 'true')

  await shop.galleryClose.click()
  await expect(shop.galleryViewer).toHaveCount(0)
})

test('moves between product slides with a horizontal touch swipe', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop/products/bought-the-dip')

  // Full-screen viewer first, before any swipe has armed the click guard.
  await shop.galleryMain.click()
  await expect(shop.galleryViewer).toBeVisible()
  await shop.swipeViewer('next')
  await expect(shop.galleryViewerImage).toHaveAttribute('src', /bought-the-dip-back\.webp$/)
  await shop.swipeViewer('previous')
  await expect(shop.galleryViewerImage).toHaveAttribute('src', /bought-the-dip-front\.webp$/)
  await shop.galleryClose.click()
  await expect(shop.galleryViewer).toHaveCount(0)

  // The slider under the viewer takes the same gesture and does not open it.
  await expect(shop.galleryImage).toHaveAttribute('src', /bought-the-dip-front\.webp$/)
  await shop.swipeGallery('next')
  await expect(shop.galleryImage).toHaveAttribute('src', /bought-the-dip-back\.webp$/)
  await expect(shop.galleryViewer).toHaveCount(0)

  await shop.swipeGallery('previous')
  await expect(shop.galleryImage).toHaveAttribute('src', /bought-the-dip-front\.webp$/)
})

test('rejects malformed carts before any payment work', async ({ mockedPage }) => {
  const badSize = await mockedPage.request.post('/api/shop/orders', {
    data: {
      items: [{ productId: 'stonks-only-go-up', size: 'XXXL', quantity: 1 }],
      locale: 'he',
    },
  })
  expect(badSize.status()).toBe(400)

  const duplicate = await mockedPage.request.post('/api/shop/orders', {
    data: {
      items: [
        { productId: 'stonks-only-go-up', size: 'M', quantity: 1 },
        { productId: 'stonks-only-go-up', size: 'M', quantity: 1 },
      ],
      locale: 'he',
    },
  })
  expect(duplicate.status()).toBe(400)
})
