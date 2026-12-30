import type { Browser, BrowserContext, Page } from '@playwright/test'
import { expect, e2eSeedDbStatus, seedSiteState, test } from '../../fixtures'
import { createSignedInAccount, type SeededRole, type SignedInAccount } from '../../fixtures/session'
import { installExternalMocks } from '../../support/mocks'
import { AdminQuestionsPage } from '../../pages/AdminQuestionsPage'
import { GatedAreasPage } from '../../pages/GatedAreasPage'
import { ProfilePage } from '../../pages/ProfilePage'
import { RefinancePage } from '../../pages/RefinancePage'
import { ShopPage } from '../../pages/ShopPage'
import { ShopQuestionsPage } from '../../pages/ShopQuestionsPage'

/**
 * Signed-in browser verification for the areas that were not covered by the
 * Phase 5 pass: the Phase 3 question round trip, the Phase 4 marketing card
 * and admin marketing tab, the client saved-mix workspace, and the advisor
 * CRM case panels. Each signed-in test uses the guarded `_e2e` database (see
 * e2e/fixtures/session.ts) and skips with its reason when unavailable.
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

interface TestAccount {
  context: BrowserContext
  page: Page
  account: SignedInAccount
}

async function openSignedIn(
  browser: Browser,
  baseURL: string,
  role: SeededRole,
): Promise<TestAccount> {
  const context = await browser.newContext({ baseURL })
  const created = await createSignedInAccount(context, baseURL, role)
  if (!created.ok) {
    await context.close()
    test.skip(true, `signed-in fixture skipped: ${created.reason}`)
    throw new Error(created.reason)
  }
  const page = await context.newPage()
  await installExternalMocks(page, { boiKeyRate: 4.5 })
  return { context, page, account: created.account }
}

async function closeSignedIn(entry: TestAccount): Promise<void> {
  await entry.account.cleanup()
  await entry.context.close()
}

test.describe('signed-in refinance document provenance', () => {
  test.describe.configure({ timeout: 180_000 })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('applied document values show their source until edited by hand', async ({
    browser,
    baseURL,
  }) => {
    const url = baseURL ?? 'http://localhost:3100'
    const entry = await openSignedIn(browser, url, 'client')
    try {
      // A 1x1 PNG, valid for the server-side document type check.
      const png = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=',
        'base64',
      )
      const refinance = new RefinancePage(entry.page)
      const states = [
        {
          language: 'hebrew',
          theme: 'dark',
          width: 360,
          path: '/refinance',
          dir: 'rtl',
          file: 'payoff-e2e-he.png',
          fieldLabel: 'יתרת קרן נוכחית',
        },
        {
          language: 'english',
          theme: 'light',
          width: 1440,
          path: '/en/refinance',
          dir: 'ltr',
          file: 'payoff-e2e-en.png',
          fieldLabel: 'Current principal balance',
        },
      ] as const

      for (const state of states) {
        await seedSiteState(entry.page, { language: state.language, theme: state.theme })
        await entry.page.setViewportSize({ width: state.width, height: 900 })
        await refinance.goto(state.path)
        await expect(entry.page.locator('html')).toHaveAttribute('dir', state.dir)

        await refinance.uploadDocument(state.file, 'image/png', png)
        await refinance.applyDocumentValue('currentBalance', '850,000')
        await expect(refinance.documentApplied).toBeVisible()
        await expect(refinance.balance).toHaveValue(/850,?000/)

        // The applied value names its document until the user edits the field.
        const source = refinance.trackSource(1, 'currentBalance')
        await expect(source).toBeVisible()
        await expect(source).toContainText(state.fieldLabel)
        await expect(source).toContainText('850,000')
        await expect(source).toContainText(state.file)
        await expectNoHorizontalOverflow(entry.page)

        // Removing the upload keeps the source note for the value it supplied.
        await refinance.removeDocument()
        await expect(refinance.trackSource(1, 'currentBalance')).toContainText(state.file)

        // Saving keeps the source with the plan; reopening it shows it again.
        const planId = await refinance.saveNewPlan(`Provenance ${state.file}`)
        await refinance.goto(`${state.path}?refinance=${planId}`)
        await expect(refinance.balance).toHaveValue(/850,?000/)
        const restored = refinance.trackSource(1, 'currentBalance')
        await expect(restored).toBeVisible()
        await expect(restored).toContainText(state.fieldLabel)
        await expect(restored).toContainText('850,000')
        await expect(restored).toContainText(state.file)
        await expectNoHorizontalOverflow(entry.page)

        // A hand edit clears the source, and the cleared state is what is saved.
        await refinance.balance.fill('800000')
        await expect(refinance.trackSources(1)).toHaveCount(0)
        await expectNoHorizontalOverflow(entry.page)
        await refinance.saveInPlace()
        await refinance.goto(`${state.path}?refinance=${planId}`)
        await expect(refinance.balance).toHaveValue(/800,?000/)
        await expect(refinance.trackSources(1)).toHaveCount(0)
      }
    } finally {
      await closeSignedIn(entry)
    }
  })
})

test.describe('signed-in question round trip', () => {
  test.describe.configure({ timeout: 240_000 })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('a buyer asks a product question and an admin answers it in the browser', async ({
    browser,
    baseURL,
  }) => {
    const url = baseURL ?? 'http://localhost:3100'
    const stamp = Date.now()
    const question = `E2E question ${stamp}: does this shirt shrink?`
    const answer = `E2E answer ${stamp}: wash cold and hang dry.`

    const buyer = await openSignedIn(browser, url, 'client')
    try {
      const admin = await openSignedIn(browser, url, 'admin')
      try {
        // Buyer asks on the mobile Hebrew product page.
        const questions = new ShopQuestionsPage(buyer.page)
        await seedSiteState(buyer.page, { language: 'hebrew', theme: 'dark' })
        await buyer.page.setViewportSize({ width: 360, height: 900 })
        await questions.goto('/shop/products/bought-the-dip')
        await expect(questions.section).toBeVisible()
        await expect(questions.askButton).toBeVisible()
        await questions.ask(question)
        await expect(questions.cardContaining(question)).toBeVisible()
        await expect(questions.openHint).toBeVisible()
        await expectNoHorizontalOverflow(buyer.page)

        // Admin answers on the desktop English questions page.
        const adminQuestions = new AdminQuestionsPage(admin.page)
        await seedSiteState(admin.page, { language: 'english', theme: 'light' })
        await admin.page.setViewportSize({ width: 1440, height: 900 })
        await adminQuestions.goto('/en/admin/questions')
        await expect(adminQuestions.title).toBeVisible()
        const card = adminQuestions.cardContaining(question)
        await expect(card).toBeVisible()
        await adminQuestions.answer(card, answer)
        await expect(card).toContainText(answer)
        await expectNoHorizontalOverflow(admin.page)

        // The buyer sees the store reply on the product page after reloading.
        await seedSiteState(buyer.page, { language: 'english', theme: 'light' })
        await buyer.page.setViewportSize({ width: 768, height: 900 })
        await questions.goto('/en/shop/products/bought-the-dip')
        await expect(questions.answerFor(question)).toContainText(answer)
        await expectNoHorizontalOverflow(buyer.page)
      } finally {
        await closeSignedIn(admin)
      }
    } finally {
      await closeSignedIn(buyer)
    }
  })
})

test.describe('shop marketing card', () => {
  test('bag marketing card renders with a bag item in both languages', async ({
    mockedPage,
  }) => {
    const shop = new ShopPage(mockedPage)
    const matrix = [
      { language: 'hebrew', theme: 'dark', width: 360, path: '/shop/bag' },
      { language: 'english', theme: 'light', width: 768, path: '/en/shop/bag' },
    ] as const

    for (const state of matrix) {
      await seedSiteState(mockedPage, { language: state.language, theme: state.theme })
      await mockedPage.setViewportSize({ width: state.width, height: 900 })
      await shop.seedBag([{ productId: 'bought-the-dip', size: 'M', quantity: 1 }])
      await shop.goto(state.path)
      await expect(shop.bagMarketing).toBeVisible()
      await expectNoHorizontalOverflow(mockedPage)
    }
  })
})

test.describe('signed-in profile alerts', () => {
  test.describe.configure({ timeout: 180_000 })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('rate-change alert subscribes and unsubscribes in the browser', async ({
    mockedPage,
    signedIn,
  }) => {
    expect(signedIn.role).toBe('client')
    const profile = new ProfilePage(mockedPage)
    await seedSiteState(mockedPage, { language: 'hebrew', theme: 'dark' })
    await mockedPage.setViewportSize({ width: 360, height: 900 })
    await profile.goto('/profile')

    await expect(profile.alerts).toBeVisible()
    await expect(profile.alertsForm).toBeVisible()
    await expect(profile.alertsEmpty).toBeVisible()
    await expectNoHorizontalOverflow(mockedPage)

    await profile.subscribeRateAlert('0.25')
    await expect(profile.alertsStatus).toBeVisible()
    await expect(profile.alertRows).toHaveCount(1)
    await expect(profile.alertUnsubscribeButtons).toHaveCount(1)
    await expectNoHorizontalOverflow(mockedPage)

    await profile.alertUnsubscribeButtons.first().click()
    await expect(profile.alertUnsubscribeButtons).toHaveCount(0)
    await expect(profile.alertRows).toHaveCount(1)

    // The unsubscribed row stays as proof of refusal and still renders in LTR.
    await seedSiteState(mockedPage, { language: 'english', theme: 'light' })
    await mockedPage.setViewportSize({ width: 768, height: 900 })
    await profile.goto('/en/profile')
    await expect(profile.alertRows).toHaveCount(1)
    await expect(profile.alertsForm).toBeVisible()
    await expectNoHorizontalOverflow(mockedPage)
  })
})

test.describe('signed-in case note writes', () => {
  test.describe.configure({ timeout: 180_000 })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('a client adds, edits and deletes a case note in the browser', async ({
    mockedPage,
    signedIn,
  }) => {
    const mix = await signedIn.seedMix({ label: 'E2E Notes Plan' })
    await signedIn.seedCase({ mixId: mix.id })
    const areas = new GatedAreasPage(mockedPage)
    await seedSiteState(mockedPage, { language: 'english', theme: 'light' })
    await mockedPage.setViewportSize({ width: 768, height: 900 })
    await areas.goto('/en/client')

    await expect(areas.caseNotes).toBeVisible()
    await expect(areas.caseNotesEmpty).toBeVisible()

    const note = `E2E note ${Date.now()}`
    await areas.addCaseNote(note)
    await expect(areas.caseNoteRows).toHaveCount(1)
    await expect(areas.caseNoteBodies.first()).toContainText(note)

    await areas.caseNoteEditButtons.first().click()
    await areas.caseNoteEditInput.fill(`${note} edited`)
    await areas.caseNoteSaveButtons.first().click()
    await expect(areas.caseNoteBodies.first()).toContainText(`${note} edited`)

    await areas.caseNoteDeleteButtons.first().click()
    await expect(areas.caseNoteDeleteConfirm).toBeVisible()
    await areas.caseNoteDeleteConfirm.click()
    await expect(areas.caseNoteRows).toHaveCount(0)
    await expect(areas.caseNotesEmpty).toBeVisible()
    await expectNoHorizontalOverflow(mockedPage)
  })
})

test.describe('signed-in advisor task writes', () => {
  test.describe.configure({ timeout: 180_000 })
  test.use({ sessionRole: 'admin' })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('an advisor creates, completes and deletes a case task in the browser', async ({
    mockedPage,
    signedIn,
  }) => {
    expect(signedIn.role).toBe('admin')
    const mix = await signedIn.seedMix({ label: 'E2E Task Plan' })
    // A task owner cannot be the case client, so this case links a separate
    // synthetic client id to the signed-in admin advisor.
    await signedIn.seedCase({
      mixId: mix.id,
      assignedAdvisorId: signedIn.id,
      clientUserId: '000000000000000000000001',
    })
    const areas = new GatedAreasPage(mockedPage)
    await seedSiteState(mockedPage, { language: 'english', theme: 'light' })
    await mockedPage.setViewportSize({ width: 1440, height: 900 })
    await areas.goto('/en/advisor')
    await areas.openFirstCase()
    await expect(areas.crmCaseTasks).toBeVisible()

    const title = `E2E task ${Date.now()}`
    await areas.addCrmTask(title)
    await expect(areas.crmTaskRowContaining(title)).toBeVisible()

    await areas.completeCrmTask(title)
    await expect(areas.crmTaskReopenIn(title)).toBeVisible()

    await areas.deleteCrmTask(title)
    await expect(areas.crmTaskRowContaining(title)).toHaveCount(0)
    await expectNoHorizontalOverflow(mockedPage)
  })
})

test.describe('signed-in client workspace', () => {
  test.describe.configure({ timeout: 180_000 })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('saved mix and case panels render in both directions, themes and widths', async ({
    mockedPage,
    signedIn,
  }) => {
    const mix = await signedIn.seedMix({ label: 'E2E Plan' })
    await signedIn.seedCase({ mixId: mix.id })
    const areas = new GatedAreasPage(mockedPage)
    const matrix = [
      { language: 'hebrew', theme: 'dark', width: 360, path: '/client' },
      { language: 'hebrew', theme: 'light', width: 768, path: '/client' },
      { language: 'english', theme: 'light', width: 1440, path: '/en/client' },
      { language: 'english', theme: 'dark', width: 360, path: '/en/client' },
    ] as const

    for (const state of matrix) {
      await seedSiteState(mockedPage, { language: state.language, theme: state.theme })
      await mockedPage.setViewportSize({ width: state.width, height: 900 })
      await areas.goto(state.path)

      await expect(areas.dealWorkspace).toBeVisible()
      await expect(areas.dealOverview).toBeVisible()
      await expect(areas.dealPropertyValue).toBeVisible()
      await expect(areas.caseNotes).toBeVisible()
      await expect(areas.advisorSharePanel).toBeVisible()
      await expect(areas.clientTasks).toBeVisible()
      await expect(areas.clientDocuments).toBeVisible()
      await expect(areas.clientBankLettersPanel).toBeVisible()
      await expect(areas.clientSurveys).toBeVisible()
      await expect(areas.documentLibrary).toBeVisible()
      await expect(areas.supportTickets).toBeVisible()
      await expect(areas.partnerDirectory).toBeVisible()
      await expectNoHorizontalOverflow(mockedPage)
    }
  })
})

test.describe('signed-in advisor workspace', () => {
  test.describe.configure({ timeout: 180_000 })
  test.use({ sessionRole: 'admin' })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('case list and case panels render in both directions, themes and widths', async ({
    mockedPage,
    signedIn,
  }) => {
    expect(signedIn.role).toBe('admin')
    const mix = await signedIn.seedMix({ label: 'E2E Advisor Plan' })
    await signedIn.seedCase({ mixId: mix.id, assignedAdvisorId: signedIn.id })
    const areas = new GatedAreasPage(mockedPage)
    const matrix = [
      { language: 'hebrew', theme: 'dark', width: 360, path: '/advisor' },
      { language: 'hebrew', theme: 'light', width: 768, path: '/advisor' },
      { language: 'english', theme: 'light', width: 1440, path: '/en/advisor' },
      { language: 'english', theme: 'dark', width: 360, path: '/en/advisor' },
    ] as const

    for (const state of matrix) {
      await seedSiteState(mockedPage, { language: state.language, theme: state.theme })
      await mockedPage.setViewportSize({ width: state.width, height: 900 })
      await areas.goto(state.path)

      await expect(areas.advisorWorkspace).toBeVisible()
      await expect(areas.advisorTaskDashboard).toBeVisible()
      await expect(areas.advisorReports).toBeVisible()
      await expect(areas.crmPipeline).toBeVisible()
      await expect(areas.documentLibrary).toBeVisible()
      await expect(areas.adminPartners).toBeVisible()
      await expect(areas.crmCaseList).toBeVisible()
      await areas.openFirstCase()
      await expect(areas.crmCaseDetail).toBeVisible()
      await expect(areas.crmCaseDeal).toBeVisible()
      await expect(areas.crmCaseNotes).toBeVisible()
      await expect(areas.crmCaseTasks).toBeVisible()
      await expect(areas.crmCaseDocuments).toBeVisible()
      await expect(areas.crmCaseBankLetters).toBeVisible()
      await expect(areas.crmCaseSurveys).toBeVisible()
      await expectNoHorizontalOverflow(mockedPage)
    }
  })
})
