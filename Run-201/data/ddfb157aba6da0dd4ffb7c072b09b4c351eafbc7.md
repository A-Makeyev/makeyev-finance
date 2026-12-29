# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/crmWrites.spec.ts >> signed-in client case flows >> a client uploads a requested document, downloads an approved letter and answers a survey
- Location: e2e/tests/ui/crmWrites.spec.ts:364:7

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: getByTestId('case-document-title').first()
Expected substring: "E2E client doc 1798582051371"
Timeout: 12000ms
Error: element(s) not found

Call log:
  - Expect "toContainText" getByTestId('case-document-title').first() with timeout 12000ms
  - waiting for getByTestId('case-document-title').first()

```

```yaml
- navigation:
  - checkbox
  - link "Home":
    - /url: /en
  - list:
    - listitem:
      - link "Client area":
        - /url: "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')"
    - listitem:
      - link "Profile":
        - /url: /en/profile
    - listitem:
      - button "Mortgage tools"
    - listitem:
      - link "Shop":
        - /url: /en/shop
    - listitem:
      - link:
        - /url: tel:0527729974
    - listitem:
      - link:
        - /url: https://wa.me/972527729974?text=What's%20up%3F
    - listitem:
      - link:
        - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
    - listitem:
      - link:
        - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
  - list:
    - listitem:
      - button "E2E Buyer"
- main:
  - heading "Client area" [level=1]
  - paragraph: This page is available to signed-in users only
  - paragraph: Signed in as e2e-0c52c21b-6161-453a-a1fc-9ad097ce44ac@example.test
  - button "Sign out"
  - heading "Deal overview" [level=2]
  - paragraph: "One view of the deal from a saved mix: property value, equity, income and loan summary. Notes and support tickets live here too."
  - text: Choose a case
  - combobox "Choose a case":
    - option "E2E Client Flow Plan" [selected]
  - paragraph: The figures come from the saved mix. Updating the mix updates this view.
  - term: Property value
  - definition: ⁦2,000,000 ₪⁩
  - term: Equity
  - definition: ⁦500,000 ₪⁩
  - term: Net monthly income
  - definition: ⁦25,000 ₪⁩
  - term: Mortgage amount
  - definition: ⁦750,000 ₪⁩
  - term: First monthly payment
  - definition: ⁦4,297 ₪⁩
  - term: Property purpose
  - definition: First home (75% financing)
  - heading "Mortgage tracks" [level=3]
  - list:
    - listitem: Fixed non-indexed · ⁦750,000 ₪⁩ · rate 4.8% · 25 years
  - heading "Case notes" [level=2]
  - paragraph: Notes are dated and shared with advisors you share the case with.
  - text: Add note
  - textbox "Add note":
    - /placeholder: Write a note about this deal...
  - button "Add note" [disabled]
  - paragraph: There are no notes for this case yet.
  - list
  - heading "Share with a mortgage advisor" [level=2]
  - paragraph: Share the selected mix with an advisor who has an account here. The advisor will see the mix data, add notes and manage the case. You can revoke the share at any time.
  - paragraph: "Mix: E2E Client Flow Plan"
  - text: Advisor email
  - textbox "Advisor email":
    - /placeholder: advisor@example.com
  - checkbox "I agree to share this mix with this advisor"
  - text: I agree to share this mix with this advisor
  - button "Share with advisor" [disabled]
  - heading "Shares for this mix" [level=3]
  - list:
    - listitem:
      - paragraph: e2e-6c8003b1-6024-4ac3-8b0d-ff33b591de20@example.test
      - paragraph: Active
      - button "Revoke share"
  - paragraph: e2e-6c8003b1-6024-4ac3-8b0d-ff33b591de20@example.test
  - heading "Case tasks" [level=3]
  - paragraph: These are the advisor tasks on your case. You can view them but cannot change them.
  - paragraph: There are no tasks on this case yet.
  - list
  - paragraph: e2e-6c8003b1-6024-4ac3-8b0d-ff33b591de20@example.test
  - heading "Case documents" [level=3]
  - paragraph: Documents the advisor asked for. Files stay private to this case; only PDF, PNG, JPEG or WebP files up to 10 MB are accepted.
  - paragraph: No document requests yet.
  - list
  - paragraph: Files
  - paragraph: No files uploaded yet.
  - text: Upload file
  - button "Upload file PDF, PNG, JPEG or WebP, up to 10 MB"
  - text: PDF, PNG, JPEG or WebP, up to 10 MB
  - paragraph: e2e-6c8003b1-6024-4ac3-8b0d-ff33b591de20@example.test
  - heading "Bank letters" [level=3]
  - paragraph: Approved bank letters for your case. You can view and download the package; drafts and edits stay with the advisor.
  - paragraph: No bank letters yet.
  - heading "Feedback surveys" [level=2]
  - paragraph: Your advisor sent a short feedback survey for the shared case. You can answer once, choosing named or anonymous attribution with explicit consent.
  - heading "Official document library" [level=3]
  - paragraph: Official links maintained by the site team. Links open the publisher site; files are not hosted here.
  - paragraph: No official links yet.
  - list
  - heading "Support tickets" [level=2]
  - paragraph: Open a ticket without case data, or choose to share the saved case. The exact data to be sent is shown before you send it.
  - button "Open a ticket"
  - paragraph: There are no tickets yet.
  - list
  - heading "Service provider directory" [level=2]
  - paragraph: Approved providers in real estate, insurance and finance. A referral can be requested only after explicit consent is checked.
  - note:
    - heading "Referral and fee disclosure" [level=3]
    - paragraph: The directory is ordered alphabetically and does not depend on commission, payment or a referral agreement. A provider marked as an affiliate shows its referral terms.
  - paragraph: No providers are available right now.
  - heading "My referral requests" [level=2]
  - paragraph: Requests you sent from the directory. You can withdraw consent at any time; withdrawal deletes the contact details you shared.
  - paragraph: You have not requested a referral yet.
- alert
```

# Test source

```ts
  306 |     await areas.createBankLetter('en')
  307 |     const subject = `E2E preview ${Date.now()}`
  308 |     await areas.fillBankLetter('E2E Bank', subject, 'Custom E2E body text.')
  309 |     await areas.openBankLetterPreview()
  310 |     await expect(areas.bankLetterPreviewFrame).toBeVisible()
  311 |     await expect(areas.bankLetterPreviewBody).toContainText(subject)
  312 | 
  313 |     await areas.regenerateFirstBankLetter()
  314 |     await expect(areas.bankLetterNotice).toContainText('Draft rebuilt from current data.')
  315 |     await expect(areas.bankLetterBodyInput).not.toHaveValue('Custom E2E body text.')
  316 | 
  317 |     const regeneratedSubject = `E2E regenerated ${Date.now()}`
  318 |     await areas.fillBankLetter('E2E Bank', regeneratedSubject, 'Regenerated body.')
  319 |     await expect(areas.bankLetterNotice).toContainText('Letter saved.')
  320 | 
  321 |     await areas.approveFirstBankLetter()
  322 |     await expect(areas.bankLetterApprovedCards).toHaveCount(1)
  323 | 
  324 |     const reopenedSubject = `E2E reopened ${Date.now()}`
  325 |     await areas.fillBankLetter('E2E Bank', reopenedSubject, 'Edited after approval.')
  326 |     await expect(areas.bankLetterNotice).toContainText(
  327 |       'Saved. The letter returned to draft and needs approval again.',
  328 |     )
  329 |     await expect(areas.bankLetterApprovedCards).toHaveCount(0)
  330 |     await expect(areas.bankLetterApprove).toBeVisible()
  331 | 
  332 |     await areas.approveFirstBankLetter()
  333 |     await expect(areas.bankLetterApprovedCards).toHaveCount(1)
  334 |     await expectNoHorizontalOverflow(mockedPage)
  335 | 
  336 |     await areas.deleteFirstBankLetter()
  337 |     await expect(areas.bankLetterCards).toHaveCount(0)
  338 |     await expect(areas.bankLettersEmpty).toBeVisible()
  339 | 
  340 |     // Dismissing the rebuild prompt leaves the draft in place.
  341 |     await areas.createBankLetter('he')
  342 |     await expect(areas.bankLetterCards).toHaveCount(1)
  343 |     await areas.regenerateFirstBankLetter(false)
  344 |     await expect(areas.bankLetterCards).toHaveCount(1)
  345 |     await areas.deleteFirstBankLetter()
  346 |     await expect(areas.bankLetterCards).toHaveCount(0)
  347 | 
  348 |     await seedSiteState(mockedPage, { language: 'hebrew', theme: 'dark' })
  349 |     await mockedPage.setViewportSize({ width: 360, height: 900 })
  350 |     await areas.goto('/advisor')
  351 |     await areas.openFirstCase()
  352 |     await expect(areas.bankLettersEmpty).toBeVisible()
  353 |     await expectNoHorizontalOverflow(mockedPage)
  354 |   })
  355 | })
  356 | 
  357 | test.describe('signed-in client case flows', () => {
  358 |   test.describe.configure({ timeout: 240_000 })
  359 | 
  360 |   test.beforeEach(() => {
  361 |     requireSeedDatabase()
  362 |   })
  363 | 
  364 |   test('a client uploads a requested document, downloads an approved letter and answers a survey', async ({
  365 |     browser,
  366 |     baseURL,
  367 |   }) => {
  368 |     const url = baseURL ?? 'http://localhost:3100'
  369 |     const client = await openSignedIn(browser, url, 'client')
  370 |     try {
  371 |       const admin = await openSignedIn(browser, url, 'admin')
  372 |       try {
  373 |         const mix = await client.account.seedMix({ label: 'E2E Client Flow Plan' })
  374 |         await client.account.seedCase({ mixId: mix.id, assignedAdvisorId: admin.account.id })
  375 |         const adminAreas = new GatedAreasPage(admin.page)
  376 |         await seedSiteState(admin.page, { language: 'english', theme: 'light' })
  377 |         await admin.page.setViewportSize({ width: 1440, height: 900 })
  378 |         await adminAreas.goto('/en/advisor')
  379 |         await adminAreas.openFirstCase()
  380 | 
  381 |         const docTitle = `E2E client doc ${Date.now()}`
  382 |         await adminAreas.requestDocument(docTitle)
  383 |         await expect(adminAreas.documentItems).toHaveCount(1)
  384 | 
  385 |         await adminAreas.createBankLetter('en')
  386 |         const subject = `E2E client letter ${Date.now()}`
  387 |         await adminAreas.fillBankLetter('E2E Bank', subject, 'Approved package body.')
  388 |         await adminAreas.approveFirstBankLetter()
  389 |         await expect(adminAreas.bankLetterApprovedCards).toHaveCount(1)
  390 | 
  391 |         // A second draft stays hidden from the client.
  392 |         await adminAreas.createBankLetter('he')
  393 |         await expect(adminAreas.bankLetterCards).toHaveCount(2)
  394 | 
  395 |         const surveyTitle = `E2E survey ${Date.now()}`
  396 |         const prompt = 'How clear was the document request?'
  397 |         await adminAreas.createRatingSurvey(surveyTitle, prompt)
  398 |         await expect(adminAreas.surveyItemContaining(surveyTitle)).toBeVisible()
  399 | 
  400 |         const clientAreas = new GatedAreasPage(client.page)
  401 |         await seedSiteState(client.page, { language: 'english', theme: 'light' })
  402 |         await client.page.setViewportSize({ width: 768, height: 900 })
  403 |         await clientAreas.goto('/en/client')
  404 | 
  405 |         await expect(clientAreas.clientDocuments).toBeVisible()
> 406 |         await expect(clientAreas.documentTitles.first()).toContainText(docTitle)
      |                                                          ^ Error: expect(locator).toContainText(expected) failed
  407 |         await expect(clientAreas.documentDelete).toHaveCount(0)
  408 |         await clientAreas.uploadDocumentFile('client-doc-e2e.png', 'image/png', PNG_1X1)
  409 |         await expect(clientAreas.documentFilenames.first()).toContainText('client-doc-e2e.png')
  410 |         await expect(clientAreas.documentStatuses.first()).toContainText('Received')
  411 |         const docDownload = await clientAreas.downloadFirstDocument()
  412 |         expect(docDownload.suggestedFilename()).toBe('client-doc-e2e.png')
  413 |         const docPath = await docDownload.path()
  414 |         if (!docPath) throw new Error('client document download has no local path')
  415 |         expect((await readFile(docPath)).equals(PNG_1X1)).toBe(true)
  416 | 
  417 |         await expect(clientAreas.clientBankLettersPanel).toBeVisible()
  418 |         await expect(clientAreas.bankLetterCards).toHaveCount(1)
  419 |         await expect(clientAreas.bankLetterSubjects.first()).toContainText(subject)
  420 |         await expect(clientAreas.bankLetterCreate).toHaveCount(0)
  421 |         await expect(clientAreas.bankLetterApprove).toHaveCount(0)
  422 |         await clientAreas.openBankLetterPreview()
  423 |         await expect(clientAreas.bankLetterPreviewBody).toContainText(subject)
  424 |         const letterDownload = await clientAreas.downloadFirstBankLetter()
  425 |         expect(letterDownload.suggestedFilename()).toMatch(/^bank-package-.*\.html$/)
  426 |         const letterPath = await letterDownload.path()
  427 |         if (!letterPath) throw new Error('client bank letter download has no local path')
  428 |         const letterHtml = await readFile(letterPath, 'utf8')
  429 |         expect(letterHtml).toContain(subject)
  430 | 
  431 |         await expect(clientAreas.clientSurveys).toBeVisible()
  432 |         const surveyItem = clientAreas.clientSurveyItemContaining(surveyTitle)
  433 |         await expect(surveyItem).toBeVisible()
  434 |         await clientAreas.answerSurveyRating(surveyTitle, 'q1', 5)
  435 |         await expect(clientAreas.surveySubmittedNote).toBeVisible()
  436 |         await expect(surveyItem).toContainText('Your response was sent.')
  437 |         await expectNoHorizontalOverflow(client.page)
  438 | 
  439 |         await adminAreas.goto('/en/advisor')
  440 |         await adminAreas.openFirstCase()
  441 |         await expect(adminAreas.surveyResponseCount).toContainText('1')
  442 |         await adminAreas.viewSurveyResults(surveyTitle)
  443 |         const adminSurvey = adminAreas.surveyItemContaining(surveyTitle)
  444 |         await expect(adminSurvey).toContainText('Average: 5')
  445 |         await expect(adminSurvey).toContainText('E2E Buyer')
  446 |         await expectNoHorizontalOverflow(admin.page)
  447 | 
  448 |         await seedSiteState(client.page, { language: 'hebrew', theme: 'dark' })
  449 |         await client.page.setViewportSize({ width: 360, height: 900 })
  450 |         await clientAreas.goto('/client')
  451 |         await expect(clientAreas.clientDocuments).toBeVisible()
  452 |         await expect(clientAreas.clientBankLettersPanel).toBeVisible()
  453 |         await expect(clientAreas.clientSurveys).toBeVisible()
  454 |         await expect(clientAreas.surveySubmittedNote).toBeVisible()
  455 |         await expect(clientAreas.bankLetterSubjects.first()).toContainText(subject)
  456 |         await expectNoHorizontalOverflow(client.page)
  457 | 
  458 |         await adminAreas.deleteSurvey(surveyTitle)
  459 |         await expect(adminAreas.surveyItemContaining(surveyTitle)).toHaveCount(0)
  460 |       } finally {
  461 |         await closeSignedIn(admin)
  462 |       }
  463 |     } finally {
  464 |       await closeSignedIn(client)
  465 |     }
  466 |   })
  467 | })
  468 | 
  469 | test.describe('signed-in admin case creation and partner referrals', () => {
  470 |   test.describe.configure({ timeout: 240_000 })
  471 | 
  472 |   test.beforeEach(() => {
  473 |     requireSeedDatabase()
  474 |   })
  475 | 
  476 |   test('an admin creates a case for a client and manages a partner referral end to end', async ({
  477 |     browser,
  478 |     baseURL,
  479 |   }) => {
  480 |     const url = baseURL ?? 'http://localhost:3100'
  481 |     const client = await openSignedIn(browser, url, 'client')
  482 |     try {
  483 |       const admin = await openSignedIn(browser, url, 'admin')
  484 |       try {
  485 |         const advisor = await openSignedIn(browser, url, 'advisor')
  486 |         try {
  487 |           const stamp = Date.now()
  488 |           const mix = await client.account.seedMix({ label: `E2E Admin Plan ${stamp}` })
  489 |           const adminAreas = new GatedAreasPage(admin.page)
  490 |           await seedSiteState(admin.page, { language: 'english', theme: 'light' })
  491 |           await admin.page.setViewportSize({ width: 1440, height: 900 })
  492 |           await adminAreas.goto('/en/advisor')
  493 |           await expect(adminAreas.advisorWorkspace).toBeVisible()
  494 | 
  495 |           await adminAreas.createAdminCase(
  496 |             client.account.email,
  497 |             mix.label,
  498 |             advisor.account.email,
  499 |           )
  500 |           await expect(adminAreas.adminCreateSuccess).toBeVisible()
  501 |           await expect(adminAreas.crmCaseDetail).toBeVisible()
  502 |           await expectNoHorizontalOverflow(admin.page)
  503 | 
  504 |           const originalName = `E2E Partner ${stamp}`
  505 |           const editedName = `E2E Partner Edited ${stamp}`
  506 |           const partnerName = `E2E Partner Final ${stamp}`
```