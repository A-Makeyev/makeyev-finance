import type { Page } from '@playwright/test'
import {
  E2E_SECRETS,
  expect,
  e2eSeedDbStatus,
  seedSiteState,
  test,
} from '../../fixtures'
import { GatedAreasPage } from '../../pages/GatedAreasPage'
import { ProfilePage } from '../../pages/ProfilePage'

/**
 * Signed-in browser pass using the throwaway session fixture. These tests need
 * the guarded `_e2e` Mongo database (see e2e/fixtures/session.ts): the account
 * is created through the public sign-up endpoint and the rows it needs are
 * seeded there, then removed after each test. Without that database (or when
 * mail is configured so sign-up requires verification) the suite skips with
 * the reason the fixture reports.
 */

function requireSeedDatabase(): void {
  const status = e2eSeedDbStatus()
  if (!status.ok) test.skip(true, `signed-in spec skipped: ${status.reason}`)
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow).toBeLessThanOrEqual(1)
}

test.describe('signed-in buyer profile', () => {
  // Account creation (and a sign-up rate-limit wait, if one occurs) counts
  // toward the test timeout.
  test.describe.configure({ timeout: 180_000 })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('purchase history, addresses and role gate in both directions and themes', async ({
    mockedPage,
    signedIn,
  }) => {
    const order = await signedIn.seedOrder()
    const address = await signedIn.seedAddress()
    const profile = new ProfilePage(mockedPage)

    const matrix = [
      { language: 'hebrew', theme: 'dark', width: 360, path: '/profile', dir: 'rtl' },
      { language: 'hebrew', theme: 'light', width: 768, path: '/profile', dir: 'rtl' },
      { language: 'english', theme: 'light', width: 1440, path: '/en/profile', dir: 'ltr' },
      { language: 'english', theme: 'dark', width: 360, path: '/en/profile', dir: 'ltr' },
    ] as const

    for (const state of matrix) {
      await seedSiteState(mockedPage, { language: state.language, theme: state.theme })
      await mockedPage.setViewportSize({ width: state.width, height: 900 })
      await profile.goto(state.path)

      await expect(profile.root).toBeVisible()
      await expect(profile.shell).toHaveAttribute('dir', state.dir)
      await expect(profile.name).toHaveText(signedIn.name)
      await expect(profile.email).toContainText(signedIn.email)

      // Saved delivery address is shown on the profile.
      await expect(profile.addresses).toBeVisible()
      const addressCard = mockedPage.getByTestId(`profile-address-${address.id}`)
      await expect(addressCard).toContainText('E2E Street 1')

      // One order card with its line, money breakdown, tracking and refunds.
      await expect(profile.purchaseHistory).toBeVisible()
      await expect(profile.purchaseCards).toHaveCount(1)
      const card = profile.purchaseCards.first()
      await expect(card).toContainText(`#${order.referenceId}`)
      await expect(card).toContainText('E2E Test Shirt')
      await expect(card).toContainText('E2E10')
      await expect(card).toContainText('E2E Carrier')
      await expect(card).toContainText('E2E-TRACK-123456')
      await expect(profile.purchaseOrderTotal.first()).toBeVisible()
      await expect(profile.purchaseDiscount).toBeVisible()
      await expect(profile.purchaseTracking).toBeVisible()
      await expect(profile.purchaseRefunds).toContainText('10')
      await expect(profile.purchaseNotice).toBeVisible()

      // The cancellation link and returns information are present.
      await expect(profile.purchaseHelp).toBeVisible()
      await expect(profile.purchaseCancellationLink).toHaveAttribute(
        'href',
        state.language === 'hebrew' ? '/shop/cancellation' : '/en/shop/cancellation',
      )

      // Admin identities and notice details are never exposed to the buyer.
      const html = await mockedPage.content()
      expect(html).not.toContain(E2E_SECRETS.adminEmail)
      expect(html).not.toContain(E2E_SECRETS.buyerName)
      expect(html).not.toContain(E2E_SECRETS.idNumber)

      await expectNoHorizontalOverflow(mockedPage)
    }

    // Search covers the tracking number as well as the product and order number.
    await seedSiteState(mockedPage, { language: 'english', theme: 'light' })
    await mockedPage.setViewportSize({ width: 768, height: 900 })
    await profile.goto('/en/profile')
    await profile.searchPurchases('E2E-TRACK-123456')
    await expect(profile.purchaseCards).toHaveCount(1)
    await profile.searchPurchases('no-such-order')
    await expect(profile.purchaseCards).toHaveCount(0)
    await expect(profile.purchaseEmpty).toBeVisible()
    await profile.searchPurchases(order.referenceId)
    await expect(profile.purchaseCards).toHaveCount(1)

    // Role gate: a client is sent from the advisor and admin areas to /client.
    const areas = new GatedAreasPage(mockedPage)
    await areas.goto('/advisor')
    await expect(mockedPage).toHaveURL(/\/client$/)
    await expect(areas.dealWorkspace).toBeVisible()
    await areas.goto('/admin/questions')
    await expect(mockedPage).toHaveURL(/\/client$/)
    await areas.goto('/en/advisor')
    await expect(mockedPage).toHaveURL(/\/en\/client$/)
    await expect(areas.dealWorkspace).toBeVisible()
  })
})

test.describe('signed-in admin smoke', () => {
  test.describe.configure({ timeout: 240_000 })
  test.use({ sessionRole: 'admin' })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('admin questions, inbox, subscribers, orders, advisor and client render', async ({
    mockedPage,
    signedIn,
  }) => {
    expect(signedIn.role).toBe('admin')
    const activeConsent = await signedIn.seedMarketingConsent({ status: 'active', locale: 'en' })
    await signedIn.seedMarketingConsent({ status: 'pending', locale: 'he' })
    await signedIn.seedMarketingConsent({ status: 'withdrawn', locale: 'he' })
    const areas = new GatedAreasPage(mockedPage)
    const matrix = [
      { language: 'hebrew', theme: 'dark', width: 360, prefix: '' },
      { language: 'hebrew', theme: 'light', width: 768, prefix: '' },
      { language: 'english', theme: 'light', width: 1440, prefix: '/en' },
      { language: 'english', theme: 'dark', width: 360, prefix: '/en' },
    ] as const

    for (const state of matrix) {
      await seedSiteState(mockedPage, { language: state.language, theme: state.theme })
      await mockedPage.setViewportSize({ width: state.width, height: 900 })
      const prefix = state.prefix

      await areas.goto(`${prefix}/admin/questions`)
      await expect(areas.adminQuestionsTitle).toBeVisible()
      await expectNoHorizontalOverflow(mockedPage)

      await areas.goto(`${prefix}/admin/inbox`)
      await expect(areas.adminInboxTitle).toBeVisible()
      await expect(areas.adminInbox).toBeVisible()
      await expect(areas.adminNavQuestions).toBeVisible()
      await expect(areas.adminNavInbox).toBeVisible()
      // Admin links keep the page's locale exactly once.
      await expect(areas.adminNavQuestions).toHaveAttribute(
        'href',
        `${prefix}/admin/questions`,
      )
      await expect(areas.adminNavInbox).toHaveAttribute('href', `${prefix}/admin/inbox`)
      await expect(areas.adminInboxQuestions).toHaveAttribute(
        'href',
        `${prefix}/admin/questions?status=published`,
      )
      await expectNoHorizontalOverflow(mockedPage)

      await areas.goto(`${prefix}/admin/subscribers`)
      await expect(areas.adminSubscribersTitle).toBeVisible()
      await expectNoHorizontalOverflow(mockedPage)

      // The marketing tab shows the seeded counts, the unchecked consent
      // confirmation and the consent list, not the price-alert rows.
      await areas.openMarketingTab()
      await expect(areas.adminMarketingForm).toBeVisible()
      await expect(areas.adminMarketingActive).toContainText('1')
      await expect(areas.adminMarketingPending).toContainText('1')
      await expect(areas.adminMarketingWithdrawn).toContainText('1')
      await expect(areas.adminMarketingConfirm).not.toBeChecked()
      await expect(areas.adminMarketingList).toContainText(activeConsent.email)
      await expectNoHorizontalOverflow(mockedPage)

      await areas.goto(`${prefix}/admin/orders`)
      await expect(areas.adminOrdersTitle).toBeVisible()
      await expectNoHorizontalOverflow(mockedPage)

      await areas.goto(`${prefix}/admin/products`)
      await expect(areas.adminProductsTitle).toBeVisible()
      await expect(areas.adminProductReviewLinks.first()).toHaveAttribute(
        'href',
        new RegExp(`^${prefix}/admin/reviews\\?product=`),
      )
      await expectNoHorizontalOverflow(mockedPage)

      await areas.goto(`${prefix}/admin/discounts`)
      await expect(areas.adminDiscountsTitle).toBeVisible()
      await expectNoHorizontalOverflow(mockedPage)

      await areas.goto(`${prefix}/admin/reviews`)
      await expect(areas.adminReviewsTitle).toBeVisible()
      await expectNoHorizontalOverflow(mockedPage)

      await areas.goto(`${prefix}/admin/analytics`)
      await expect(areas.adminSalesTitle).toBeVisible()
      await expect(areas.adminAnalytics).toBeVisible()
      await expect(areas.adminAnalyticsRangeLinks.first()).toHaveAttribute(
        'href',
        new RegExp(`^${prefix}/admin/analytics`),
      )
      await expectNoHorizontalOverflow(mockedPage)

      // Admin has advisor access, so the CRM workspace and client area open.
      await areas.goto(`${prefix}/advisor`)
      await expect(areas.advisorWorkspace).toBeVisible()
      await expectNoHorizontalOverflow(mockedPage)

      await areas.goto(`${prefix}/client`)
      await expect(areas.dealWorkspace).toBeVisible()
      await expectNoHorizontalOverflow(mockedPage)
    }
  })

  test('marketing broadcast clears the image preview after the send result', async ({
    mockedPage,
    signedIn,
  }) => {
    expect(signedIn.role).toBe('admin')
    await signedIn.seedMarketingConsent({ status: 'active', locale: 'en' })
    await seedSiteState(mockedPage, { language: 'english', theme: 'light' })
    const areas = new GatedAreasPage(mockedPage)
    // A 1x1 PNG, valid for the server-side image check.
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=',
      'base64',
    )

    await areas.goto('/en/admin/subscribers')
    await areas.openMarketingTab()
    await expect(areas.adminMarketingForm).toBeVisible()
    await expect(areas.adminMarketingImagePreview).toHaveCount(0)

    await areas.chooseMarketingImage('tiny.png', 'image/png', png)
    await expect(areas.adminMarketingImagePreview).toBeVisible()

    // The test server runs without mail configured, so this send stops at the
    // unconfigured result. Any result must clear the preview: the form resets,
    // so a leftover picture would not be part of the next send.
    await areas.fillMarketingBroadcast('E2E subject', 'E2E message body')
    await areas.adminMarketingConfirm.check()
    await areas.submitMarketingBroadcast()
    await expect(areas.adminSubscribersMessage).toContainText(
      'Email sending is not configured on the server.',
    )
    await expect(areas.adminMarketingImagePreview).toHaveCount(0)
    await expect(areas.adminMarketingImage).toHaveJSProperty('files.length', 0)
  })
})
