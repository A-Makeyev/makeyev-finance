import { test, expect } from '../../fixtures'
import { ShopPage } from '../../pages/ShopPage'
import { mockGetSessionUser } from '../../support/authMocks'

/** The original file behind either a direct image URL or an optimizer URL. */
function imageSource(url: URL): string {
  return url.pathname === '/_next/image'
    ? url.searchParams.get('url') ?? ''
    : url.pathname
}

function isFrontImageRequest(url: URL): boolean {
  return /-front\.png$/.test(imageSource(url))
}

test('shows the collection and opens a design from the grid', async ({ mockedPage }) => {
  await mockGetSessionUser(mockedPage)
  const shop = new ShopPage(mockedPage)
  await shop.goto()

  await expect(shop.hero).toBeVisible()
  await expect(shop.heading).toHaveText('תלבשו את השוק')
  // The hero is a priced design from the catalogue. Its lead slide is stable,
  // but which design leads rotates with sales, so any product link is valid.
  await expect(shop.heroLink).toHaveAttribute('href', /\/shop\/products\/[a-z0-9-]+$/)
  await expect(shop.grid).toBeVisible()
  await expect(shop.card).toHaveCount(15)
  await expect(shop.cardByDesign('bought-the-dip')).toContainText('Bought the Dip')
  await expect(shop.pagination).toBeVisible()

  await shop.paginationNext.click()
  await expect(shop.card).toHaveCount(15)
  await shop.paginationPrevious.click()

  // The grid keeps the curated catalogue order, so the featured design is not
  // necessarily on the first page; narrow to it before opening it.
  await shop.search.fill('stonks')
  await expect(shop.card).toHaveCount(2)
  await shop.openProduct('stonks-only-go-up')
  await expect(mockedPage).toHaveURL(/\/shop\/products\/stonks-only-go-up$/)
  await expect(shop.product).toBeVisible()
  await expect(shop.heading).toHaveText('Stonks Only Go Up')
  await expect(shop.breadcrumb).toHaveText('Stonks Only Go Up')

  // The page ships parseable Product and BreadcrumbList data.
  const structured = await mockedPage
    .locator('script[type="application/ld+json"]')
    .first()
    .textContent()
  const parsed = JSON.parse(structured ?? '[]') as Record<string, unknown>[]
  expect(parsed.some((entry) => entry['@type'] === 'Product')).toBe(true)
  expect(parsed.some((entry) => entry['@type'] === 'BreadcrumbList')).toBe(true)

  // Every design has its own copy, not the old shared template.
  const stonksDescription = await shop.description.textContent()
  await shop.goto('/shop/products/bought-the-dip')
  const dipDescription = await shop.description.textContent()
  expect(dipDescription).not.toBe(stonksDescription)
  expect(dipDescription).toMatch(/falling red candlestick|נר אדום/)
})

test('filters the catalogue by colour and print theme', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop')

  await expect(shop.filters).toBeVisible()
  await expect(shop.card).toHaveCount(15)
  // The total follows the catalogue (and any archived admin product), so the
  // check is the shape of the count, not a number that drifts with the data.
  await expect(shop.filterCount).toHaveText(/^מציג \d+ מתוך \d+ עיצובים$/)

  await shop.filterColour('black').click()
  await expect(shop.card).toHaveCount(15)
  await expect(shop.filterCount).toHaveText(/^מציג \d+ מתוך \d+ עיצובים$/)
  await expect(shop.filterColour('black')).toHaveAttribute('aria-pressed', 'true')
  await expect(shop.cardByDesign('bear-extinction')).toBeVisible()
  await expect(shop.cardByDesign('bear-annihilator')).toHaveCount(0)

  await shop.filterTheme('slogans').click()
  await expect(shop.card).toHaveCount(6)
  await expect(shop.cardByDesign('not-a-loss-if-you-dont-sell')).toBeVisible()
  await expect(shop.filterTheme('slogans')).toHaveAttribute('aria-pressed', 'true')

  await shop.filterColour('burgundy').click()
  await expect(shop.card).toHaveCount(1)
  await expect(shop.cardByDesign('bidens-market')).toBeVisible()

  // Burgundy has no bulls-and-bears design, so this combination is empty.
  await shop.filterTheme('bulls-bears').click()
  await expect(shop.filterEmpty).toBeVisible()
  await expect(shop.card).toHaveCount(0)
  await expect(shop.filterCount).toHaveText(/^מציג 0 מתוך \d+ עיצובים$/)

  await shop.filterEmptyClear.click()
  await expect(shop.card).toHaveCount(15)
  await expect(shop.filterColour('all')).toHaveAttribute('aria-pressed', 'true')
  await expect(shop.filterTheme('all')).toHaveAttribute('aria-pressed', 'true')
  await expect(shop.filterClear).toHaveCount(0)
})

test('searches the catalogue by design name and clears with Escape', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop')

  await shop.search.fill('bag')
  await expect(shop.card).toHaveCount(5)
  await expect(shop.filterCount).toHaveText(/^מציג 5 מתוך \d+ עיצובים$/)
  await expect(shop.cardByDesign('we-are-bagholders')).toBeVisible()
  await expect(shop.cardByDesign('stonks-only-go-up')).toHaveCount(0)

  await shop.searchClear.click()
  await expect(shop.card).toHaveCount(15)
  await expect(shop.search).toHaveValue('')

  await shop.search.fill('moon')
  await expect(shop.card).toHaveCount(2)
  await shop.search.press('Escape')
  await expect(shop.card).toHaveCount(15)
  await expect(shop.filterClear).toHaveCount(0)
})

test('keeps the filters usable in English and from the keyboard', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/en/shop')

  const green = shop.filterColour('green')
  await green.focus()
  await mockedPage.keyboard.press('Enter')
  await expect(green).toHaveAttribute('aria-pressed', 'true')
  await expect(shop.card).toHaveCount(5)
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
  // 24 full page loads (3 widths x 2 locales x 2 themes x 2 pages) exceed the
  // standard 45s budget on CI runners, so this broad layout pass gets more room.
  test.slow()
  for (const width of [360, 768, 1440]) {
    for (const locale of ['he', 'en']) {
      for (const theme of ['light', 'dark']) {
        await mockedPage.setViewportSize({ width, height: 900 })
        await mockedPage.addInitScript(value => localStorage.setItem('site_theme', value), theme)
        const shop = new ShopPage(mockedPage)

        await shop.goto(`${locale === 'en' ? '/en' : ''}/shop`)
        await expect(shop.hero).toBeVisible()
        await expect(shop.heading).toHaveText(
          locale === 'en' ? 'Wear the market' : 'תלבשו את השוק',
        )
        await shop.expectLayout(locale === 'en' ? 'ltr' : 'rtl')

        await shop.goto(`${locale === 'en' ? '/en' : ''}/shop/products/bought-the-dip`)
        await expect(shop.product).toBeVisible()
        await expect(shop.heading).toHaveText('Bought the Dip')
        await expect(shop.price).toBeVisible()
        // The chart and the policy are the widest new content on the page.
        await shop.openSizeGuide()
        await expect(shop.sizeGuideRow('XXL')).toBeVisible()
        await shop.closeSizeGuide()
        await shop.toggleDetail(shop.detail('returns'))
        await expect(shop.detail('returns')).toBeVisible()
        await shop.expectLayout(locale === 'en' ? 'ltr' : 'rtl')
      }
    }
  }
})

test('opens a real size chart, shipping estimate and returns policy', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop/products/bought-the-dip')

  // Closed until asked, then opened with the keyboard like any button.
  await expect(shop.sizeGuideRow('M')).not.toBeVisible()
  await shop.openSizeGuide()
  await expect(shop.sizeGuideRow('M')).toBeVisible()
  await expect(shop.sizeGuideRow('M')).toContainText('51')
  await expect(shop.sizeGuideRow('M')).toContainText('ס״מ')
  await expect(shop.sizeGuideRow('XXL')).toContainText('66')
  await expect(shop.sizeGuideModal).toContainText('גזרה רגילה')
  await shop.closeSizeGuide()

  await shop.toggleDetail(shop.detail('shipping'))
  await expect(shop.detail('shipping')).toContainText('3-7')

  await shop.toggleDetail(shop.detail('returns'))
  await expect(shop.detail('returns')).toContainText('14 ימים')
  await expect(shop.detail('returns')).toContainText('דמי ביטול')

  // The English page carries its own copy and the same chart.
  await shop.goto('/en/shop/products/bought-the-dip')
  await shop.openSizeGuide()
  await expect(shop.sizeGuideRow('M')).toContainText('51')
  await expect(shop.sizeGuideRow('M')).toContainText('cm')
  await expect(shop.sizeGuideModal).toContainText('Chest width')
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

  // The first wishlist visit offers price alerts; dismiss it so the card is usable.
  await expect(shop.wishlistPriceAlert).toBeVisible()
  await shop.wishlistPriceAlertClose.click()
  await expect(shop.wishlistPriceAlert).toHaveCount(0)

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

test('shows an added design inside the side cart drawer', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop/products/bought-the-dip')

  await shop.size.click()
  await shop.addToBag.click()
  await expect(shop.bagCount).toHaveText('1')

  await shop.openBag()
  await expect(shop.bagDrawer).toBeVisible()
  await expect(shop.bagLine).toHaveCount(1)
  await expect(shop.bagLine).toContainText('Bought the Dip')
})

test('requires a delivery address before starting PayPal', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.seedBag([{ productId: 'bought-the-dip', size: 'M', quantity: 1 }])
  const captured: {
    body: { checkout?: { email?: string; address?: { postalCode?: string } } } | null
  } = { body: null }
  await mockedPage.route('**/api/shop/orders', async (route) => {
    captured.body = route.request().postDataJSON()
    await route.fulfill({
      contentType: 'application/json',
      status: 409,
      body: JSON.stringify({ ok: false, error: 'sold_out', sizes: ['M'] }),
    })
  })

  await shop.goto('/shop/bag')
  await expect(shop.checkoutForm).toBeVisible()
  await expect(shop.checkoutCountry).toHaveValue('IL')
  // The email follows the page direction; a hard-coded dir="ltr" put Hebrew
  // typing at the wrong edge.
  await expect(shop.checkoutEmail).not.toHaveAttribute('dir')

  // The browser checks before any network call, so an empty address never
  // reaches PayPal and the buyer sees what is missing.
  await shop.bagCheckout.click()
  await expect(shop.checkoutError).toBeVisible()
  expect(captured.body).toBeNull()

  await shop.checkoutEmail.fill('buyer@example.com')
  await shop.checkoutFullName.fill('Dana Levi')
  await shop.checkoutPhone.fill('050-123-4567')
  await shop.checkoutStreet.fill('Herzl 1')
  await shop.checkoutApartment.fill('Apt 2')
  await shop.checkoutCity.fill('Tel Aviv')
  await shop.checkoutPostalCode.fill('6100000')
  await shop.bagCheckout.click()

  await expect(shop.bagError).toContainText('M')
  expect(captured.body?.checkout?.email).toBe('buyer@example.com')
  expect(captured.body?.checkout?.address?.postalCode).toBe('6100000')
})

test('offers international destinations with the matching postal rules', async ({
  mockedPage,
}) => {
  const shop = new ShopPage(mockedPage)
  await shop.seedBag([{ productId: 'bought-the-dip', size: 'M', quantity: 1 }])
  await shop.goto('/shop/bag')

  await expect(shop.checkoutCountry).toHaveValue('IL')
  await expect(shop.checkoutCountry.locator('option[value="US"]')).toHaveCount(1)
  await expect(shop.checkoutPostalCode).toHaveAttribute('maxlength', '12')
  await expect(shop.checkoutPostalCode).toHaveAttribute('inputmode', 'numeric')

  await shop.checkoutCountry.selectOption('US')
  await expect(shop.checkoutCountry).toHaveValue('US')
  await expect(shop.checkoutPostalCode).toHaveAttribute('inputmode', 'text')

  await shop.checkoutCountry.selectOption('IL')
  await expect(shop.checkoutPostalCode).toHaveAttribute('inputmode', 'numeric')
})

test('applies a discount code in the bag and shows the reduced total', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.seedBag([{ productId: 'bought-the-dip', size: 'M', quantity: 1 }])
  await mockedPage.route('**/api/shop/discount/preview', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        code: 'STONKS10',
        kind: 'percent',
        subtotal: 129,
        discount: 13,
        shipping: 25,
        total: 141,
      }),
    }),
  )

  await shop.goto('/shop/bag')
  await expect(shop.discountForm).toBeVisible()
  await shop.discountInput.fill('stonks10')
  await shop.discountApply.click()

  await expect(shop.discountApplied).toContainText('STONKS10')
  await expect(shop.bagDiscount).toContainText('13')
  await expect(shop.bagTotal).toContainText('141')

  await shop.discountRemove.click()
  await expect(shop.discountForm).toBeVisible()
  await expect(shop.bagDiscount).toBeHidden()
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

test('switches product slides and opens the viewer from the photo', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop/products/we-are-bagholders')

  await expect(shop.galleryImage).toHaveAttribute('alt', 'We Are Bagholders, גב')
  await shop.galleryThumb(1).click()
  await expect(shop.galleryImage).toHaveAttribute('alt', 'We Are Bagholders, חזית')
  await expect(shop.galleryImage).toHaveAttribute('src', /we-are-bagholders-front\.png/)

  // Clicking the photo opens the larger viewer; the photo itself no longer
  // zooms in place.
  await shop.galleryMain.click()
  await expect(shop.galleryViewer).toBeVisible()
  await expect(shop.galleryViewerImage).toHaveAttribute('src', /we-are-bagholders-front\.png/)

  await shop.galleryNext.click()
  await expect(shop.galleryViewerImage).toHaveAttribute('src', /we-are-bagholders-back\.png/)
  await expect(shop.galleryViewerImage).toHaveAttribute('alt', 'We Are Bagholders, גב')

  await shop.galleryClose.click()
  await expect(shop.galleryViewer).toHaveCount(0)
})

test('moves between product slides with a horizontal touch swipe', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop/products/we-are-bagholders')

  // Large viewer first, before any swipe has armed the click guard.
  await shop.galleryOpen.click()
  await expect(shop.galleryViewer).toBeVisible()
  await shop.swipeViewer('next')
  await expect(shop.galleryViewerImage).toHaveAttribute('src', /we-are-bagholders-front\.png/)
  await shop.swipeViewer('previous')
  await expect(shop.galleryViewerImage).toHaveAttribute('src', /we-are-bagholders-back\.png/)
  await shop.galleryClose.click()
  await expect(shop.galleryViewer).toHaveCount(0)

  // The slider under the viewer takes the same gesture and does not open it.
  await expect(shop.galleryImage).toHaveAttribute('src', /we-are-bagholders-back\.png/)
  await shop.swipeGallery('next')
  await expect(shop.galleryImage).toHaveAttribute('src', /we-are-bagholders-front\.png/)
  await expect(shop.galleryViewer).toHaveCount(0)

  await shop.swipeGallery('previous')
  await expect(shop.galleryImage).toHaveAttribute('src', /we-are-bagholders-back\.png/)
})

test('restores filters from a deep link and follows back and forward', async ({
  mockedPage,
}) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop?colour=black&theme=slogans&q=loss')

  await expect(shop.card).toHaveCount(1)
  await expect(shop.cardByDesign('not-a-loss-if-you-dont-sell')).toBeVisible()
  await expect(shop.filterColour('black')).toHaveAttribute('aria-pressed', 'true')
  await expect(shop.filterTheme('slogans')).toHaveAttribute('aria-pressed', 'true')
  await expect(shop.search).toHaveValue('loss')

  // A filter click is a history entry; clearing the colour leaves the rest.
  await shop.filterColour('all').click()
  await expect(mockedPage).toHaveURL(/\/shop\?theme=slogans&q=loss$/)
  await expect(shop.card).toHaveCount(1)

  await mockedPage.goBack()
  await expect(shop.filterColour('black')).toHaveAttribute('aria-pressed', 'true')
  await expect(shop.card).toHaveCount(1)

  await mockedPage.goForward()
  await expect(shop.card).toHaveCount(1)

  await shop.filterClear.click()
  await expect(mockedPage).toHaveURL(/\/shop$/)
  await expect(shop.card).toHaveCount(15)

  await shop.sort.selectOption('name')
  await expect(mockedPage).toHaveURL(/\/shop\?sort=name$/)
  await expect(shop.sort).toHaveValue('name')
  await expect(shop.card).toHaveCount(15)
  // The name order is locale collation, so the exact first design is checked
  // in the unit test rather than pinned to one language here.
})

test('serves a crawlable landing page for every print theme', async ({ mockedPage }) => {
  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop/themes/slogans')

  await expect(shop.themeIntro).toBeVisible()
  await expect(shop.heading).toHaveText('סלוגנים')
  await expect(shop.themeIntro).toContainText('משפטים קצרים')
  expect(
    await mockedPage.locator('link[rel="canonical"]').getAttribute('href'),
  ).toContain('/shop/themes/slogans')
  await expect(shop.card).toHaveCount(15)
  await expect(shop.pagination).toBeVisible()
  // The theme is locked, so its own chips are not offered.
  await expect(shop.filterTheme('all')).toHaveCount(0)
  await expect(shop.filterColour('black')).toBeVisible()

  await mockedPage.goto('/en/shop/themes/bulls-bears')
  await expect(shop.themeIntro).toContainText('Bulls & Bears')
  // The exact size follows the catalogue, which admins can change; the page
  // must still list its theme's designs.
  await expect(shop.card.first()).toBeVisible()

  const missing = await mockedPage.goto('/shop/themes/not-a-theme')
  expect(missing?.status()).toBe(404)
})

for (const width of [360, 768, 1440] as const) {
  test(`serves an optimized card width for the ${width}px layout`, async ({ mockedPage }) => {
    await mockedPage.setViewportSize({ width, height: 900 })
    const optimized: number[] = []
    const direct: string[] = []
    mockedPage.on('request', (request) => {
      const url = new URL(request.url())
      if (url.pathname === '/_next/image') {
        const requested = Number(url.searchParams.get('w'))
        if (Number.isFinite(requested)) optimized.push(requested)
      } else if (url.pathname.startsWith('/merch/')) {
        direct.push(url.pathname)
      }
    })

    const shop = new ShopPage(mockedPage)
    await shop.goto('/shop')
    await expect(shop.card).toHaveCount(15)

    const firstCard = shop.card.first().locator('img').first()
    await firstCard.scrollIntoViewIfNeeded()
    await expect(firstCard).toHaveAttribute('src', /\/_next\/image/)
    await expect(firstCard).toHaveJSProperty('complete', true)

    // The browser picked one of the srcset widths, not the 900px original.
    const current = (await mockedPage.evaluate(
      'document.querySelector(\'[data-testid="shop-card"] img\')?.currentSrc',
    )) as string
    const chosen = Number(new URL(current, 'http://localhost').searchParams.get('w'))
    const limits = { 360: 384, 768: 750, 1440: 828 } as const
    expect(chosen).toBeGreaterThan(0)
    expect(chosen).toBeLessThanOrEqual(limits[width])
    expect(optimized.length).toBeGreaterThan(0)
    // No shop photo bypasses the optimizer.
    expect(direct).toEqual([])
  })
}

test.describe('hover image loading', () => {
  test.use({ isMobile: true, hasTouch: true })

  test('does not request card front images on a touch device', async ({ mockedPage }) => {
    const frontRequests: string[] = []
    mockedPage.on('request', (request) => {
      if (isFrontImageRequest(new URL(request.url()))) {
        frontRequests.push(request.url())
      }
    })

    const shop = new ShopPage(mockedPage)
    await shop.goto('/shop')
    await expect(shop.card).toHaveCount(15)

    // The catalogue hero rotates featured shirts and loads their front photo
    // as the stacked layer, so the hero's own images are expected. What must
    // not happen on touch is a card fetching the photo only a hover reveals.
    await expect(shop.cardFrontImage).toHaveCount(0)
    // Compare image sources, not request URLs: the browser picks a srcset
    // width per image, and a slide's currentSrc may not be resolved yet.
    const heroSources = await shop.heroImages.evaluateAll((images) =>
      images.map((image) => {
        const source = (image as HTMLImageElement).currentSrc || (image as HTMLImageElement).src
        const url = new URL(source, window.location.origin)
        return url.pathname === '/_next/image' ? url.searchParams.get('url') ?? '' : url.pathname
      }),
    )
    expect(
      frontRequests.filter((url) => !heroSources.includes(imageSource(new URL(url)))),
    ).toHaveLength(0)
  })
})

test('loads a card front image only after pointer intent', async ({ mockedPage }) => {
  const frontRequests: string[] = []
  mockedPage.on('request', (request) => {
    if (isFrontImageRequest(new URL(request.url()))) {
      frontRequests.push(request.url())
    }
  })

  const shop = new ShopPage(mockedPage)
  await shop.goto('/shop')
  await expect(shop.card).toHaveCount(15)
  expect(frontRequests.filter((url) => url.includes('short-that'))).toHaveLength(0)

  const frontRequest = mockedPage.waitForRequest((request) =>
    isFrontImageRequest(new URL(request.url())),
  )
  await shop.card.first().hover()
  await frontRequest
  await expect(shop.cardFrontImage).toHaveCount(1)
})

test('rejects malformed carts before any payment work', async ({ mockedPage }) => {
  const validCheckout = {
    email: 'buyer@example.com',
    address: {
      fullName: 'Dana Levi',
      phone: '050-123-4567',
      street: 'Herzl 1',
      apartment: 'Apt 2',
      city: 'Tel Aviv',
      postalCode: '6100000',
      countryCode: 'IL',
    },
  }
  const badSize = await mockedPage.request.post('/api/shop/orders', {
    data: {
      items: [{ productId: 'stonks-only-go-up', size: 'XXXL', quantity: 1 }],
      locale: 'he',
      checkout: validCheckout,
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
      checkout: validCheckout,
    },
  })
  expect(duplicate.status()).toBe(400)
})
