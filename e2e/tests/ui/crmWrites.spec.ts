import { readFile } from 'node:fs/promises'
import type { Browser, BrowserContext, Page } from '@playwright/test'
import { expect, e2eSeedDbStatus, seedSiteState, test } from '../../fixtures'
import {
  createSignedInAccount,
  type SeededRole,
  type SignedInAccount,
} from '../../fixtures/session'
import { installExternalMocks } from '../../support/mocks'
import { GatedAreasPage } from '../../pages/GatedAreasPage'

/**
 * Signed-in browser checks for the CRM write flows that were still only unit
 * or route checked: private case documents and reviewed bank letters. Each
 * test uses the guarded `_e2e` database (see e2e/fixtures/session.ts) and skips
 * with its reason when unavailable.
 */

function requireSeedDatabase(): void {
  const status = e2eSeedDbStatus()
  if (!status.ok) test.skip(true, `crm writes spec skipped: ${status.reason}`)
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

// A valid 1x1 transparent PNG. The server sniffs magic bytes, not the name.
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
)

// A task or document owner cannot be the case client, so these cases link a
// separate synthetic client id to the signed-in admin advisor.
const SYNTHETIC_CLIENT_ID = '000000000000000000000001'

test.describe('signed-in case document writes', () => {
  test.describe.configure({ timeout: 180_000 })
  test.use({ sessionRole: 'admin' })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('an advisor requests, uploads, downloads and verifies a case document', async ({
    mockedPage,
    signedIn,
  }) => {
    expect(signedIn.role).toBe('admin')
    const mix = await signedIn.seedMix({ label: 'E2E Docs Plan' })
    await signedIn.seedCase({
      mixId: mix.id,
      assignedAdvisorId: signedIn.id,
      clientUserId: SYNTHETIC_CLIENT_ID,
    })
    const areas = new GatedAreasPage(mockedPage)
    await seedSiteState(mockedPage, { language: 'english', theme: 'light' })
    await mockedPage.setViewportSize({ width: 1440, height: 900 })
    await areas.goto('/en/advisor')
    await areas.openFirstCase()

    await expect(areas.crmCaseDocuments).toBeVisible()
    await expect(areas.documentEmpty).toBeVisible()

    // The general upload input is usable before any general file exists.
    await expect(areas.documentGeneralUpload).toBeVisible()
    await areas.uploadGeneralDocumentFile('general-e2e.png', 'image/png', PNG_1X1)
    await expect(areas.documentFilenameContaining('general-e2e.png')).toBeVisible()

    const title = `E2E Payslip ${Date.now()}`
    await areas.requestDocument(title)
    await expect(areas.documentItems).toHaveCount(1)
    await expect(areas.documentTitles.first()).toContainText(title)
    await expect(areas.documentStatuses.first()).toContainText('Requested')

    await areas.uploadDocumentFile('payslip-e2e.png', 'image/png', PNG_1X1)
    await expect(areas.documentFilenames.first()).toContainText('payslip-e2e.png')
    await expect(areas.documentStatuses.first()).toContainText('Received')

    const download = await areas.downloadFirstDocument()
    expect(download.suggestedFilename()).toBe('payslip-e2e.png')
    const downloadPath = await download.path()
    if (!downloadPath) throw new Error('document download has no local path')
    const downloaded = await readFile(downloadPath)
    expect(downloaded.equals(PNG_1X1)).toBe(true)

    await areas.verifyFirstDocument()
    await expect(areas.documentStatuses.first()).toContainText('Verified')
    await expect(areas.documentNotice).toBeVisible()
    await expect(areas.documentUploadInput).toHaveCount(0)

    // The same verified document renders on the narrow RTL dark layout.
    await seedSiteState(mockedPage, { language: 'hebrew', theme: 'dark' })
    await mockedPage.setViewportSize({ width: 360, height: 900 })
    await areas.goto('/advisor')
    await areas.openFirstCase()
    await expect(areas.crmCaseDocuments).toBeVisible()
    await expect(areas.documentTitles.first()).toContainText(title)
    await expect(areas.documentFilenameContaining('payslip-e2e.png')).toBeVisible()
    await expect(areas.documentFilenameContaining('general-e2e.png')).toBeVisible()
    await expectNoHorizontalOverflow(mockedPage)
  })
})

test.describe('signed-in case document management', () => {
  test.describe.configure({ timeout: 180_000 })
  test.use({ sessionRole: 'admin' })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('an advisor requests a correction, deletes a document and manages the library', async ({
    mockedPage,
    signedIn,
  }) => {
    expect(signedIn.role).toBe('admin')
    const mix = await signedIn.seedMix({ label: 'E2E Correction Plan' })
    await signedIn.seedCase({
      mixId: mix.id,
      assignedAdvisorId: signedIn.id,
      clientUserId: SYNTHETIC_CLIENT_ID,
    })
    const areas = new GatedAreasPage(mockedPage)
    await seedSiteState(mockedPage, { language: 'english', theme: 'light' })
    await mockedPage.setViewportSize({ width: 1440, height: 900 })
    await areas.goto('/en/advisor')
    await areas.openFirstCase()

    const title = `E2E Correction ${Date.now()}`
    await areas.requestDocument(title)
    await expect(areas.documentItems).toHaveCount(1)

    await areas.uploadDocumentFile('draft-e2e.png', 'image/png', PNG_1X1)
    await expect(areas.documentStatuses.first()).toContainText('Received')
    await expect(areas.documentFilenames.first()).toContainText('draft-e2e.png')

    await areas.deleteFirstDocumentFile()
    await expect(areas.documentFilenames).toHaveCount(0)
    await expect(areas.documentNotice).toContainText('File deleted.')

    await areas.requestCorrectionForFirstDocument('Please upload a clearer copy')
    await expect(areas.documentStatuses.first()).toContainText('Needs correction')
    await expect(areas.documentItems.first()).toContainText('Please upload a clearer copy')
    await expect(areas.documentUploadInput).toBeVisible()
    await expectNoHorizontalOverflow(mockedPage)

    await areas.deleteFirstDocumentItem()
    await expect(areas.documentItems).toHaveCount(0)
    await expect(areas.documentEmpty).toBeVisible()

    const stamp = Date.now()
    const libTitle = `E2E Link ${stamp}`
    const libTitleEdited = `E2E Updated Link ${stamp}`
    await areas.addDocumentLibraryItem({
      title: libTitle,
      publisher: 'E2E Publisher',
      url: 'https://example.test/e2e-library',
      version: 'v1',
    })
    await expect(areas.documentLibraryItemContaining(libTitle)).toContainText('E2E Publisher')
    await expect(areas.documentLibraryItemContaining(libTitle)).toContainText('v1')
    await expect(areas.documentLibraryNotice).toContainText('Link saved.')

    await areas.editDocumentLibraryItem(libTitle, libTitleEdited, 'v2')
    await expect(areas.documentLibraryItemContaining(libTitleEdited)).toContainText('v2')
    await expect(areas.documentLibraryItemContaining(libTitle)).toHaveCount(0)
    await expect(areas.documentLibraryNotice).toContainText('Link saved.')

    await areas.deleteDocumentLibraryItem(libTitleEdited)
    await expect(areas.documentLibraryItemContaining(libTitleEdited)).toHaveCount(0)
    await expect(areas.documentLibraryNotice).toContainText('Link deleted.')

    await seedSiteState(mockedPage, { language: 'hebrew', theme: 'dark' })
    await mockedPage.setViewportSize({ width: 360, height: 900 })
    await areas.goto('/advisor')
    await expect(areas.documentLibrary).toBeVisible()
    await expectNoHorizontalOverflow(mockedPage)
  })
})

test.describe('signed-in bank letter writes', () => {
  test.describe.configure({ timeout: 180_000 })
  test.use({ sessionRole: 'admin' })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('an advisor drafts, approves, downloads and logs a bank letter submission', async ({
    mockedPage,
    signedIn,
  }) => {
    expect(signedIn.role).toBe('admin')
    const mix = await signedIn.seedMix({ label: 'E2E Letter Plan' })
    await signedIn.seedCase({
      mixId: mix.id,
      assignedAdvisorId: signedIn.id,
      clientUserId: SYNTHETIC_CLIENT_ID,
    })
    const areas = new GatedAreasPage(mockedPage)
    await seedSiteState(mockedPage, { language: 'hebrew', theme: 'dark' })
    await mockedPage.setViewportSize({ width: 360, height: 900 })
    await areas.goto('/advisor')
    await areas.openFirstCase()

    await expect(areas.crmCaseBankLetters).toBeVisible()
    await expect(areas.bankLettersEmpty).toBeVisible()

    await areas.createBankLetter('en')
    await expect(areas.bankLetterCards).toHaveCount(1)
    await expect(areas.bankLetterMissing).toBeVisible()

    const subject = `E2E cover ${Date.now()}`
    const body = 'Please find the mortgage package attached.'
    await areas.fillBankLetter('E2E Bank', subject, body)
    await expect(areas.bankLetterSubjects.first()).toContainText(subject)
    await expect(areas.bankLetterNotice).toContainText('המכתב נשמר.')
    await expectNoHorizontalOverflow(mockedPage)

    await areas.approveFirstBankLetter()
    await expect(areas.bankLetterApprovedCards).toHaveCount(1)
    await expect(areas.bankLetterNotice).toContainText('המכתב אושר.')
    await expect(areas.bankLetterApprove).toHaveCount(0)
    await expect(areas.bankLetterDownload).toBeVisible()

    const download = await areas.downloadFirstBankLetter()
    expect(download.suggestedFilename()).toMatch(/^bank-package-.*\.html$/)
    const downloadPath = await download.path()
    if (!downloadPath) throw new Error('bank letter download has no local path')
    const html = await readFile(downloadPath, 'utf8')
    expect(html).toContain('<html lang="en" dir="ltr">')
    expect(html).toContain(subject)
    expect(html).toContain(body)

    const reference = `E2E-REF-${Date.now()}`
    await areas.recordBankSubmission(subject, reference, 'Sent from E2E')
    await expect(areas.bankSubmissionEvents).toHaveCount(1)
    await expect(areas.bankSubmissionEvents.first()).toContainText(reference)
    await expect(areas.bankSubmissionEvents.first()).toContainText('Sent from E2E')

    await areas.deleteFirstBankSubmission()
    await expect(areas.bankSubmissionEvents).toHaveCount(0)
    await expect(areas.bankSubmissionsEmpty).toBeVisible()

    // The approved letter survives a reload on the LTR light layout.
    await seedSiteState(mockedPage, { language: 'english', theme: 'light' })
    await mockedPage.setViewportSize({ width: 768, height: 900 })
    await areas.goto('/en/advisor')
    await areas.openFirstCase()
    await expect(areas.bankLetterApprovedCards).toHaveCount(1)
    await expect(areas.bankLetterSubjects.first()).toContainText(subject)
    await expect(areas.bankLetterDownload).toBeVisible()
    await expectNoHorizontalOverflow(mockedPage)
  })

  test('an advisor regenerates, previews, reopens and deletes a bank letter', async ({
    mockedPage,
    signedIn,
  }) => {
    expect(signedIn.role).toBe('admin')
    const mix = await signedIn.seedMix({ label: 'E2E Letter Rebuild Plan' })
    await signedIn.seedCase({
      mixId: mix.id,
      assignedAdvisorId: signedIn.id,
      clientUserId: SYNTHETIC_CLIENT_ID,
    })
    const areas = new GatedAreasPage(mockedPage)
    await seedSiteState(mockedPage, { language: 'english', theme: 'light' })
    await mockedPage.setViewportSize({ width: 1440, height: 900 })
    await areas.goto('/en/advisor')
    await areas.openFirstCase()

    await areas.createBankLetter('en')
    const subject = `E2E preview ${Date.now()}`
    await areas.fillBankLetter('E2E Bank', subject, 'Custom E2E body text.')
    await areas.openBankLetterPreview()
    await expect(areas.bankLetterPreviewFrame).toBeVisible()
    await expect(areas.bankLetterPreviewBody).toContainText(subject)

    await areas.regenerateFirstBankLetter()
    await expect(areas.bankLetterNotice).toContainText('Draft rebuilt from current data.')
    await expect(areas.bankLetterBodyInput).not.toHaveValue('Custom E2E body text.')

    const regeneratedSubject = `E2E regenerated ${Date.now()}`
    await areas.fillBankLetter('E2E Bank', regeneratedSubject, 'Regenerated body.')
    await expect(areas.bankLetterNotice).toContainText('Letter saved.')

    await areas.approveFirstBankLetter()
    await expect(areas.bankLetterApprovedCards).toHaveCount(1)

    const reopenedSubject = `E2E reopened ${Date.now()}`
    await areas.fillBankLetter('E2E Bank', reopenedSubject, 'Edited after approval.')
    await expect(areas.bankLetterNotice).toContainText(
      'Saved. The letter returned to draft and needs approval again.',
    )
    await expect(areas.bankLetterApprovedCards).toHaveCount(0)
    await expect(areas.bankLetterApprove).toBeVisible()

    await areas.approveFirstBankLetter()
    await expect(areas.bankLetterApprovedCards).toHaveCount(1)
    await expectNoHorizontalOverflow(mockedPage)

    await areas.deleteFirstBankLetter()
    await expect(areas.bankLetterCards).toHaveCount(0)
    await expect(areas.bankLettersEmpty).toBeVisible()

    // Dismissing the rebuild prompt leaves the draft in place.
    await areas.createBankLetter('he')
    await expect(areas.bankLetterCards).toHaveCount(1)
    await areas.regenerateFirstBankLetter(false)
    await expect(areas.bankLetterCards).toHaveCount(1)
    await areas.deleteFirstBankLetter()
    await expect(areas.bankLetterCards).toHaveCount(0)

    await seedSiteState(mockedPage, { language: 'hebrew', theme: 'dark' })
    await mockedPage.setViewportSize({ width: 360, height: 900 })
    await areas.goto('/advisor')
    await areas.openFirstCase()
    await expect(areas.bankLettersEmpty).toBeVisible()
    await expectNoHorizontalOverflow(mockedPage)
  })
})

test.describe('signed-in client case flows', () => {
  test.describe.configure({ timeout: 240_000 })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('a client uploads a requested document, downloads an approved letter and answers a survey', async ({
    browser,
    baseURL,
  }) => {
    const url = baseURL ?? 'http://localhost:3100'
    const client = await openSignedIn(browser, url, 'client')
    try {
      const admin = await openSignedIn(browser, url, 'admin')
      try {
        const mix = await client.account.seedMix({ label: 'E2E Client Flow Plan' })
        await client.account.seedCase({ mixId: mix.id, assignedAdvisorId: admin.account.id })
        const adminAreas = new GatedAreasPage(admin.page)
        await seedSiteState(admin.page, { language: 'english', theme: 'light' })
        await admin.page.setViewportSize({ width: 1440, height: 900 })
        await adminAreas.goto('/en/advisor')
        await adminAreas.openFirstCase()

        const docTitle = `E2E client doc ${Date.now()}`
        await adminAreas.requestDocument(docTitle)
        await expect(adminAreas.documentItems).toHaveCount(1)

        await adminAreas.createBankLetter('en')
        const subject = `E2E client letter ${Date.now()}`
        await adminAreas.fillBankLetter('E2E Bank', subject, 'Approved package body.')
        await adminAreas.approveFirstBankLetter()
        await expect(adminAreas.bankLetterApprovedCards).toHaveCount(1)

        // A second draft stays hidden from the client.
        await adminAreas.createBankLetter('he')
        await expect(adminAreas.bankLetterCards).toHaveCount(2)

        const surveyTitle = `E2E survey ${Date.now()}`
        const prompt = 'How clear was the document request?'
        await adminAreas.createRatingSurvey(surveyTitle, prompt)
        await expect(adminAreas.surveyItemContaining(surveyTitle)).toBeVisible()

        const clientAreas = new GatedAreasPage(client.page)
        await seedSiteState(client.page, { language: 'english', theme: 'light' })
        await client.page.setViewportSize({ width: 768, height: 900 })
        await clientAreas.goto('/en/client')

        await expect(clientAreas.clientDocuments).toBeVisible()
        await expect(clientAreas.documentTitles.first()).toContainText(docTitle)
        await expect(clientAreas.documentDelete).toHaveCount(0)
        await clientAreas.uploadDocumentFile('client-doc-e2e.png', 'image/png', PNG_1X1)
        await expect(clientAreas.documentFilenames.first()).toContainText('client-doc-e2e.png')
        await expect(clientAreas.documentStatuses.first()).toContainText('Received')
        const docDownload = await clientAreas.downloadFirstDocument()
        expect(docDownload.suggestedFilename()).toBe('client-doc-e2e.png')
        const docPath = await docDownload.path()
        if (!docPath) throw new Error('client document download has no local path')
        expect((await readFile(docPath)).equals(PNG_1X1)).toBe(true)

        await expect(clientAreas.clientBankLettersPanel).toBeVisible()
        await expect(clientAreas.bankLetterCards).toHaveCount(1)
        await expect(clientAreas.bankLetterSubjects.first()).toContainText(subject)
        await expect(clientAreas.bankLetterCreate).toHaveCount(0)
        await expect(clientAreas.bankLetterApprove).toHaveCount(0)
        await clientAreas.openBankLetterPreview()
        await expect(clientAreas.bankLetterPreviewBody).toContainText(subject)
        const letterDownload = await clientAreas.downloadFirstBankLetter()
        expect(letterDownload.suggestedFilename()).toMatch(/^bank-package-.*\.html$/)
        const letterPath = await letterDownload.path()
        if (!letterPath) throw new Error('client bank letter download has no local path')
        const letterHtml = await readFile(letterPath, 'utf8')
        expect(letterHtml).toContain(subject)

        await expect(clientAreas.clientSurveys).toBeVisible()
        const surveyItem = clientAreas.clientSurveyItemContaining(surveyTitle)
        await expect(surveyItem).toBeVisible()
        await clientAreas.answerSurveyRating(surveyTitle, 'q1', 5)
        await expect(clientAreas.surveySubmittedNote).toBeVisible()
        await expect(surveyItem).toContainText('Your response was sent.')
        await expectNoHorizontalOverflow(client.page)

        await adminAreas.goto('/en/advisor')
        await adminAreas.openFirstCase()
        await expect(adminAreas.surveyResponseCount).toContainText('1')
        await adminAreas.viewSurveyResults(surveyTitle)
        const adminSurvey = adminAreas.surveyItemContaining(surveyTitle)
        await expect(adminSurvey).toContainText('Average: 5')
        await expect(adminSurvey).toContainText('E2E Buyer')
        await expectNoHorizontalOverflow(admin.page)

        await seedSiteState(client.page, { language: 'hebrew', theme: 'dark' })
        await client.page.setViewportSize({ width: 360, height: 900 })
        await clientAreas.goto('/client')
        await expect(clientAreas.clientDocuments).toBeVisible()
        await expect(clientAreas.clientBankLettersPanel).toBeVisible()
        await expect(clientAreas.clientSurveys).toBeVisible()
        await expect(clientAreas.surveySubmittedNote).toBeVisible()
        await expect(clientAreas.bankLetterSubjects.first()).toContainText(subject)
        await expectNoHorizontalOverflow(client.page)

        await adminAreas.deleteSurvey(surveyTitle)
        await expect(adminAreas.surveyItemContaining(surveyTitle)).toHaveCount(0)
      } finally {
        await closeSignedIn(admin)
      }
    } finally {
      await closeSignedIn(client)
    }
  })
})

test.describe('signed-in admin case creation and partner referrals', () => {
  test.describe.configure({ timeout: 240_000 })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('an admin creates a case for a client and manages a partner referral end to end', async ({
    browser,
    baseURL,
  }) => {
    const url = baseURL ?? 'http://localhost:3100'
    const client = await openSignedIn(browser, url, 'client')
    try {
      const admin = await openSignedIn(browser, url, 'admin')
      try {
        const advisor = await openSignedIn(browser, url, 'advisor')
        try {
          const stamp = Date.now()
          const mix = await client.account.seedMix({ label: `E2E Admin Plan ${stamp}` })
          const adminAreas = new GatedAreasPage(admin.page)
          await seedSiteState(admin.page, { language: 'english', theme: 'light' })
          await admin.page.setViewportSize({ width: 1440, height: 900 })
          await adminAreas.goto('/en/advisor')
          await expect(adminAreas.advisorWorkspace).toBeVisible()

          await adminAreas.createAdminCase(
            client.account.email,
            mix.label,
            advisor.account.email,
          )
          await expect(adminAreas.adminCreateSuccess).toBeVisible()
          await expect(adminAreas.crmCaseDetail).toBeVisible()
          await expectNoHorizontalOverflow(admin.page)

          const originalName = `E2E Partner ${stamp}`
          const editedName = `E2E Partner Edited ${stamp}`
          const partnerName = `E2E Partner Final ${stamp}`
          const partnerEmail = `partner-${stamp}@example.test`
          const specialty = `E2E Specialty ${stamp}`
          await adminAreas.addAdminPartner(originalName, partnerEmail)
          const addedCard = adminAreas.adminPartnerCardContaining(originalName)
          await expect(addedCard).toContainText(partnerEmail)
          await expect(addedCard).toContainText('Enabled')

          // Edit the name and specialty, and disable the partner.
          await adminAreas.editAdminPartner(originalName, {
            name: editedName,
            specialty,
            enabled: false,
          })
          const editedCard = adminAreas.adminPartnerCardContaining(editedName)
          await expect(editedCard).toContainText(partnerEmail)
          await expect(editedCard).toContainText(specialty)
          await expect(editedCard).toContainText('Disabled')
          await expect(adminAreas.adminPartnerCardContaining(originalName)).toHaveCount(0)

          const clientAreas = new GatedAreasPage(client.page)
          await seedSiteState(client.page, { language: 'english', theme: 'light' })
          await client.page.setViewportSize({ width: 768, height: 900 })
          await clientAreas.goto('/en/client')
          await expect(clientAreas.partnerDirectory).toBeVisible()
          await expect(clientAreas.partnerCardContaining(editedName)).toHaveCount(0)

          // Re-enable and rename it again so the client sees the final name.
          await adminAreas.editAdminPartner(editedName, { name: partnerName, enabled: true })
          const finalCard = adminAreas.adminPartnerCardContaining(partnerName)
          await expect(finalCard).toContainText('Enabled')
          await expect(finalCard).toContainText(specialty)
          await clientAreas.goto('/en/client')
          await expect(clientAreas.partnerCardContaining(partnerName)).toBeVisible()

          const phone = '050-1234567'
          const note = 'E2E referral note'
          await clientAreas.requestPartnerReferral(partnerName, phone, note)
          await expect(clientAreas.partnerRequestModal).toHaveCount(0)
          const referralCard = clientAreas.partnerReferralCardContaining(partnerName)
          await expect(referralCard).toContainText('Sent')
          await expect(referralCard).toContainText(phone)
          await expect(referralCard).toContainText(note)
          await expectNoHorizontalOverflow(client.page)

          await adminAreas.goto('/en/advisor')
          const adminReferral = adminAreas.adminReferralCardContaining(partnerName)
          await expect(adminReferral).toContainText(phone)
          await adminAreas.markAdminReferralContacted(partnerName)
          await expect(adminReferral).toContainText('Provider contacted you')

          await clientAreas.goto('/en/client')
          await expect(clientAreas.partnerReferralCardContaining(partnerName)).toContainText(
            'Provider contacted you',
          )
          await clientAreas.withdrawPartnerReferral(partnerName)
          const withdrawnCard = clientAreas.partnerReferralCardContaining(partnerName)
          await expect(withdrawnCard).toContainText('Consent withdrawn')
          await expect(withdrawnCard).not.toContainText(phone)
          await expect(withdrawnCard).toContainText(
            'Consent was withdrawn and the contact details were deleted.',
          )
          await expectNoHorizontalOverflow(client.page)

          await seedSiteState(client.page, { language: 'hebrew', theme: 'dark' })
          await client.page.setViewportSize({ width: 360, height: 900 })
          await clientAreas.goto('/client')
          await expect(clientAreas.partnerReferralCardContaining(partnerName)).toBeVisible()
          await expectNoHorizontalOverflow(client.page)

          await adminAreas.goto('/en/advisor')
          const adminWithdrawn = adminAreas.adminReferralCardContaining(partnerName)
          await expect(adminWithdrawn).toContainText('Consent withdrawn')
          await expect(adminWithdrawn).not.toContainText(client.account.email)
          await adminAreas.deleteAdminPartner(partnerName)
          await expect(adminAreas.adminPartnerCardContaining(partnerName)).toHaveCount(0)
          await expectNoHorizontalOverflow(admin.page)
        } finally {
          await closeSignedIn(advisor)
        }
      } finally {
        await closeSignedIn(admin)
      }
    } finally {
      await closeSignedIn(client)
    }
  })
})

test.describe('signed-in survey close and mixed answers', () => {
  test.describe.configure({ timeout: 240_000 })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('an advisor closes and reopens a survey and a client answers choice and text questions', async ({
    browser,
    baseURL,
  }) => {
    const url = baseURL ?? 'http://localhost:3100'
    const client = await openSignedIn(browser, url, 'client')
    try {
      const admin = await openSignedIn(browser, url, 'admin')
      try {
        const stamp = Date.now()
        const mix = await client.account.seedMix({ label: `E2E Survey Plan ${stamp}` })
        await client.account.seedCase({ mixId: mix.id, assignedAdvisorId: admin.account.id })
        const adminAreas = new GatedAreasPage(admin.page)
        await seedSiteState(admin.page, { language: 'english', theme: 'light' })
        await admin.page.setViewportSize({ width: 1440, height: 900 })
        await adminAreas.goto('/en/advisor')
        await adminAreas.openFirstCase()

        const surveyTitle = `E2E mixed survey ${stamp}`
        const comment = `E2E free text answer ${stamp}`
        await adminAreas.createMixedSurvey(surveyTitle, {
          choicePrompt: 'Which option fits?',
          options: 'Alpha, Beta',
          textPrompt: 'Tell us more',
        })
        const adminSurvey = adminAreas.surveyItemContaining(surveyTitle)
        await expect(adminSurvey).toBeVisible()
        await expect(adminSurvey).toContainText('Open')

        await adminAreas.toggleSurveyStatus(surveyTitle)
        await expect(adminSurvey).toContainText('Closed')

        const clientAreas = new GatedAreasPage(client.page)
        await seedSiteState(client.page, { language: 'english', theme: 'light' })
        await client.page.setViewportSize({ width: 768, height: 900 })
        await clientAreas.goto('/en/client')
        await expect(clientAreas.clientSurveys).toBeVisible()
        const clientSurvey = clientAreas.clientSurveyItemContaining(surveyTitle)
        await expect(clientSurvey).toBeVisible()
        await expect(clientSurvey).toContainText('Closed')
        await expect(clientAreas.clientSurveyClosedNotes).toBeVisible()
        await expect(clientAreas.surveyAnswerForms).toHaveCount(0)

        await adminAreas.goto('/en/advisor')
        await adminAreas.openFirstCase()
        await adminAreas.toggleSurveyStatus(surveyTitle)
        await expect(adminAreas.surveyItemContaining(surveyTitle)).toContainText('Open')

        await clientAreas.goto('/en/client')
        await expect(clientAreas.clientSurveyItemContaining(surveyTitle)).toContainText('Open')
        await expect(clientAreas.surveyAnswerForms).toHaveCount(1)
        await clientAreas.answerSurveyChoice(surveyTitle, 'q1', 'Beta')
        await clientAreas.fillSurveyTextAnswer(surveyTitle, 'q2', comment)
        await clientAreas.submitSurveyAnswer(surveyTitle)
        await expect(clientAreas.surveySubmittedNote).toBeVisible()
        await expect(clientAreas.clientSurveyItemContaining(surveyTitle)).toContainText(
          'Your response was sent.',
        )
        await expectNoHorizontalOverflow(client.page)

        await clientAreas.goto('/en/client')
        await expect(clientAreas.surveySubmittedNote).toBeVisible()
        await expect(clientAreas.surveyAnswerForms).toHaveCount(0)

        await adminAreas.goto('/en/advisor')
        await adminAreas.openFirstCase()
        await expect(adminAreas.surveyResponseCount).toContainText('1')
        await adminAreas.viewSurveyResults(surveyTitle)
        const resultSurvey = adminAreas.surveyItemContaining(surveyTitle)
        await expect(resultSurvey).toContainText('Beta: 1')
        await expect(resultSurvey).toContainText('1 written comments')
        await expect(resultSurvey).toContainText(comment)
        await expect(resultSurvey).toContainText('E2E Buyer')
        await expectNoHorizontalOverflow(admin.page)

        await seedSiteState(client.page, { language: 'hebrew', theme: 'dark' })
        await client.page.setViewportSize({ width: 360, height: 900 })
        await clientAreas.goto('/client')
        await expect(clientAreas.clientSurveys).toBeVisible()
        await expect(clientAreas.surveySubmittedNote).toBeVisible()
        await expectNoHorizontalOverflow(client.page)

        await adminAreas.deleteSurvey(surveyTitle)
        await expect(adminAreas.surveyItemContaining(surveyTitle)).toHaveCount(0)
      } finally {
        await closeSignedIn(admin)
      }
    } finally {
      await closeSignedIn(client)
    }
  })
})

test.describe('signed-in client access after share revocation', () => {
  test.describe.configure({ timeout: 240_000 })

  test.beforeEach(() => {
    requireSeedDatabase()
  })

  test('a client keeps documents and approved letters after revoking the share', async ({
    browser,
    baseURL,
  }) => {
    const url = baseURL ?? 'http://localhost:3100'
    const client = await openSignedIn(browser, url, 'client')
    try {
      const advisor = await openSignedIn(browser, url, 'advisor')
      try {
        const stamp = Date.now()
        const mix = await client.account.seedMix({ label: `E2E Revoke Plan ${stamp}` })
        const seededCase = await client.account.seedCase({
          mixId: mix.id,
          assignedAdvisorId: advisor.account.id,
        })
        const advisorAreas = new GatedAreasPage(advisor.page)
        await seedSiteState(advisor.page, { language: 'english', theme: 'light' })
        await advisor.page.setViewportSize({ width: 1440, height: 900 })
        await advisorAreas.goto('/en/advisor')
        await advisorAreas.openFirstCase()

        const docTitle = `E2E revoke doc ${stamp}`
        await advisorAreas.requestDocument(docTitle)
        await expect(advisorAreas.documentItems).toHaveCount(1)

        await advisorAreas.createBankLetter('en')
        const subject = `E2E revoke letter ${stamp}`
        await advisorAreas.fillBankLetter('E2E Bank', subject, 'Approved package body.')
        await advisorAreas.approveFirstBankLetter()
        await expect(advisorAreas.bankLetterApprovedCards).toHaveCount(1)

        const clientAreas = new GatedAreasPage(client.page)
        await seedSiteState(client.page, { language: 'english', theme: 'light' })
        await client.page.setViewportSize({ width: 768, height: 900 })
        await clientAreas.goto('/en/client')
        await expect(clientAreas.clientDocuments).toBeVisible()
        await expect(clientAreas.documentTitles.first()).toContainText(docTitle)
        await clientAreas.uploadDocumentFile('client-keep-e2e.png', 'image/png', PNG_1X1)
        await expect(clientAreas.documentFilenames.first()).toContainText('client-keep-e2e.png')
        await expect(clientAreas.documentStatuses.first()).toContainText('Received')
        await expect(clientAreas.clientBankLettersPanel).toBeVisible()
        await expect(clientAreas.bankLetterSubjects.first()).toContainText(subject)

        await clientAreas.revokeFirstShare()
        await expect(clientAreas.advisorShareStatuses.first()).toContainText('Revoked')
        await expect(clientAreas.advisorShareRevokeButtons).toHaveCount(0)

        // The client keeps reading and downloading what was shared.
        await clientAreas.goto('/en/client')
        await expect(clientAreas.clientDocuments).toBeVisible()
        await expect(clientAreas.documentTitles.first()).toContainText(docTitle)
        await expect(clientAreas.documentFilenameContaining('client-keep-e2e.png')).toBeVisible()
        const docDownload = await clientAreas.downloadFirstDocument()
        expect(docDownload.suggestedFilename()).toBe('client-keep-e2e.png')
        const docPath = await docDownload.path()
        if (!docPath) throw new Error('revoked client document download has no local path')
        expect((await readFile(docPath)).equals(PNG_1X1)).toBe(true)
        await expect(clientAreas.clientBankLettersPanel).toBeVisible()
        await expect(clientAreas.bankLetterSubjects.first()).toContainText(subject)
        const letterDownload = await clientAreas.downloadFirstBankLetter()
        const letterPath = await letterDownload.path()
        if (!letterPath) throw new Error('revoked client letter download has no local path')
        expect(await readFile(letterPath, 'utf8')).toContain(subject)
        await expectNoHorizontalOverflow(client.page)

        // The advisor loses access on the next request and in the case list.
        await advisorAreas.goto('/en/advisor')
        await expect(advisorAreas.advisorWorkspace).toBeVisible()
        await expect(advisorAreas.crmCaseItem).toHaveCount(0)
        await expect(advisorAreas.crmCasesEmpty).toBeVisible()
        const caseDetail = await advisor.page.request.get(`/api/advisor-cases/${seededCase.id}`)
        expect(caseDetail.status()).toBe(404)
        const advisorChecklist = await advisor.page.request.get(
          `/api/advisor-cases/${seededCase.id}/checklist`,
        )
        expect(advisorChecklist.status()).toBe(404)
        const clientChecklist = await client.page.request.get(
          `/api/advisor-cases/${seededCase.id}/checklist`,
        )
        expect(clientChecklist.status()).toBe(200)

        await seedSiteState(client.page, { language: 'hebrew', theme: 'dark' })
        await client.page.setViewportSize({ width: 360, height: 900 })
        await clientAreas.goto('/client')
        await expect(clientAreas.clientDocuments).toBeVisible()
        await expect(clientAreas.documentFilenameContaining('client-keep-e2e.png')).toBeVisible()
        await expect(clientAreas.clientBankLettersPanel).toBeVisible()
        await expect(clientAreas.bankLetterSubjects.first()).toContainText(subject)
        await expectNoHorizontalOverflow(client.page)
      } finally {
        await closeSignedIn(advisor)
      }
    } finally {
      await closeSignedIn(client)
    }
  })
})
