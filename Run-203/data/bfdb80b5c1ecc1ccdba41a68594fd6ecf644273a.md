# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/crmWrites.spec.ts >> signed-in case document writes >> an advisor requests, uploads, downloads and verifies a case document
- Location: e2e/tests/ui/crmWrites.spec.ts:77:7

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByTestId('case-documents-empty').first()
Expected: visible
Timeout: 12000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByTestId('case-documents-empty').first() with timeout 12000ms
  - waiting for getByTestId('case-documents-empty').first()

```

```yaml
- navigation:
  - checkbox "Navigation menu"
  - link "Home":
    - /url: /en
  - list:
    - listitem:
      - link "Advisor workspace":
        - /url: "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')"
    - listitem:
      - link "Manage shop":
        - /url: /en/admin/products
    - listitem:
      - link "Client area":
        - /url: /en/client
    - listitem:
      - button "Mortgage tools"
    - listitem:
      - list:
        - listitem:
          - link "Call us":
            - /url: tel:0527729974
        - listitem:
          - link "Message us on WhatsApp":
            - /url: https://wa.me/972527729974?text=What's%20up%3F
        - listitem:
          - link "Open directions in Waze":
            - /url: https://ul.waze.com/ul?place=ChIJp9fIOZ9MHRURg5L4vD_YK1c&ll=32.05632250%2C34.76931260&navigate=yes&utm_campaign=default&utm_source=waze_website&utm_medium=lm_share_location
        - listitem:
          - link "Send us an email":
            - /url: mailto:anatoly.makeyev@gmail.com?subject=I%20need%20financial%20advice!
  - list:
    - listitem:
      - button "E2E Buyer"
- main:
  - heading "Advisor area" [level=1]
  - paragraph: This page is available to advisors and admins only
  - paragraph: Signed in as e2e-9d805882-260b-44ce-b134-5afc61847091@example.test
  - button "Sign out"
  - heading "Advisor workspace" [level=2]
  - paragraph: Shared client cases, pipeline stages, next actions and controlled sharing with other advisors.
  - paragraph: e2e-9d805882-260b-44ce-b134-5afc61847091@example.test
  - heading "Quick links" [level=3]
  - paragraph: Bank portals, the Bank of Israel and government pages. Links open the official site.
  - list:
    - listitem:
      - link "Bank of Israel ~ mortgage information":
        - /url: https://www.boi.org.il/information/interestrates/mortgage/
    - listitem:
      - link "Bank of Israel ~ effective interest calculator":
        - /url: https://www.boi.org.il/en/information-and-service-to-the-public/tools-and-calculators/nominal-effective-interest-rate-calculator/
    - listitem:
      - link "gov.il ~ family mortgage":
        - /url: https://www.gov.il/he/pages/old_and_new_family_mortgage
    - listitem:
      - link "gov.il ~ mortgage assistance":
        - /url: https://www.gov.il/he/Departments/General/mortgage_help_individuals
    - listitem:
      - link "Leumi Mortgages":
        - /url: https://mortgage.leumi.co.il/
    - listitem:
      - link "Bank Hapoalim ~ mortgages":
        - /url: https://www.bankhapoalim.co.il/mortgage
    - listitem:
      - link "Israel Discount Bank ~ mortgages":
        - /url: https://mortgage.discountbank.co.il/
  - heading "My tasks" [level=2]
  - paragraph: Your own open work across the cases you can access. Counts come from the task records.
  - term: Open
  - definition: "0"
  - term: Overdue
  - definition: "0"
  - term: Due soon
  - definition: "0"
  - term: Completed in 30 days
  - definition: "0"
  - group "My tasks":
    - button "All" [pressed]
    - button "Overdue"
    - button "Due in 7 days"
    - button "Open"
    - button "Done"
  - paragraph: No tasks match this filter.
  - list
  - paragraph: 0 tasks
  - button "Previous" [disabled]
  - text: Page 1 of 1
  - button "Next" [disabled]
  - heading "Workload report" [level=2]
  - paragraph: Counts only, from task records. No client names or task titles appear here.
  - paragraph: You see every advisor account.
  - table:
    - rowgroup:
      - row "Advisor Open Overdue Due soon Completed (30 days)":
        - columnheader "Advisor"
        - columnheader "Open"
        - columnheader "Overdue"
        - columnheader "Due soon"
        - columnheader "Completed (30 days)"
    - rowgroup:
      - row "E2E Buyer 0 0 0 0":
        - cell "E2E Buyer"
        - cell "0"
        - cell "0"
        - cell "0"
        - cell "0"
      - row "E2E Buyer 0 0 0 0":
        - cell "E2E Buyer"
        - cell "0"
        - cell "0"
        - cell "0"
        - cell "0"
      - row "E2E Buyer 0 0 0 0":
        - cell "E2E Buyer"
        - cell "0"
        - cell "0"
        - cell "0"
        - cell "0"
      - row "E2E Buyer((you)) 0 0 0 0":
        - cell "E2E Buyer((you))"
        - cell "0"
        - cell "0"
        - cell "0"
        - cell "0"
  - heading "Workflow templates" [level=3]
  - paragraph: Reusable task lists for one advisor. Applying a template to a case creates independent tasks due a number of days after the apply date.
  - button "New template"
  - paragraph: You have no templates yet.
  - list
  - heading "Business reports" [level=2]
  - paragraph: Metrics from the cases, tasks and surveys inside your permission scope. Figures are computed from stored records only.
  - link "Export CSV":
    - /url: /api/advisor-reports/export
  - paragraph: "Scope: all active cases on the platform ~ Computed on 31 Dec 2026, 15:02"
  - paragraph: Every number on screen and in the CSV export comes from the same computation and the same permission scope.
  - heading "Cases by stage" [level=3]
  - paragraph: "Total cases: 2"
  - table:
    - rowgroup:
      - row "Stage Cases":
        - columnheader "Stage"
        - columnheader "Cases"
    - rowgroup:
      - row "New 2":
        - cell "New"
        - cell "2"
  - heading "Tasks" [level=3]
  - term: Open tasks
  - definition: "0"
  - term: Overdue tasks
  - definition: "0"
  - heading "Workflow durations" [level=3]
  - term: Accepted cases
  - definition: "2"
  - term: Average time to acceptance
  - definition: 0 days
  - paragraph: Stage duration uses only completed transitions between consecutive stages from the case history.
  - paragraph: No stage transitions to show yet.
  - heading "Survey outcomes" [level=3]
  - paragraph: A small sample is not representative. Outcomes with fewer than five responses are marked and never shown as representative.
  - term: Surveys
  - definition: "0"
  - term: Surveys answered
  - definition: "0"
  - term: Response rate
  - definition: Not available
  - text: Small sample
  - term: Total responses
  - definition: "0"
  - term: Average rating
  - definition: Not available
  - text: Small sample
  - term: Choice and text answers
  - definition: 0 choices, 0 text comments
  - heading "Pipeline stages" [level=2]
  - paragraph: Rename, add, reorder or remove stages. A stage with an active case cannot be removed.
  - button "Edit stages"
  - heading "Official document library" [level=3]
  - paragraph: Official links maintained by the site team. Links open the publisher site; files are not hosted here.
  - paragraph: No official links yet.
  - list
  - button "Add link"
  - heading "Provider and referral management" [level=2]
  - paragraph: An admin manages the provider directory. Referrals stay tied to the account owner and explicit consent.
  - button "Add provider"
  - heading "Providers in the directory" [level=3]
  - paragraph: No providers have been added yet.
  - heading "Referral requests" [level=3]
  - paragraph: Only the contact details the client chose to share are shown here. A withdrawn request shows no contact details.
  - paragraph: There are no referral requests.
  - heading "Create a case for a client" [level=2]
  - paragraph: An admin can create an active case for a client and assign it to an advisor.
  - text: Client email
  - textbox "Client email":
    - /placeholder: advisor@example.com
  - button "Load client mixes" [disabled]
  - heading "Cases" [level=3]
  - text: Search cases
  - searchbox "Search cases"
  - button "Search"
  - text: Filter by stage
  - combobox "Filter by stage":
    - option "All stages" [selected]
    - option "New"
    - option "Collecting documents"
    - option "Comparing offers"
    - option "Submitted to bank"
    - option "Approved"
    - option "Closed"
  - list:
    - listitem:
      - button "Client Active E2E Docs Plan New ~ E2E next action" [pressed]
    - listitem:
      - button "Client Active E2E Correction Plan New ~ E2E next action"
  - paragraph: 2 cases
  - button "Previous" [disabled]
  - text: Page 1 of 1
  - button "Next" [disabled]
  - paragraph: Case details
  - heading "Client" [level=2]
  - paragraph: E2E Docs Plan
  - text: Active Admin view
  - heading "Deal figures" [level=3]
  - alert: The client saved mix no longer exists.
  - heading "Case workflow" [level=3]
  - text: Stage
  - combobox "Stage":
    - option "New" [selected]
    - option "Collecting documents"
    - option "Comparing offers"
    - option "Submitted to bank"
    - option "Approved"
    - option "Closed"
  - text: Next action
  - textbox "Next action":
    - /placeholder: What is the next action on this case?
    - text: E2E next action
  - button "Save changes" [disabled]
  - heading "Reassign to another advisor" [level=4]
  - paragraph: Moving the case to another advisor removes the previous advisor access.
  - text: New advisor email
  - textbox "New advisor email":
    - /placeholder: advisor@example.com
  - button "Reassign case" [disabled]
  - heading "Case collaborators" [level=3]
  - paragraph: Explicit sharing gives another advisor read access and notes on this case only. You can remove the share at any time.
  - paragraph: No collaborators on this case yet.
  - text: Share with advisor
  - textbox "Share with advisor":
    - /placeholder: Advisor email
  - button "Add collaborator" [disabled]
  - heading "Case history" [level=3]
  - list:
    - listitem:
      - text: Case createdAdmin ~
      - time: Dec 31, 2026, 3:02 PM
  - heading "Case tasks" [level=3]
  - paragraph: Tasks belong to this case only. The assigned advisor and admins can add and change them; collaborators can view them.
  - paragraph: There are no tasks on this case yet.
  - list
  - button "Add task"
  - heading "Apply template" [level=4]
  - paragraph: Create a template first to apply it to a case.
  - heading "Case documents" [level=3]
  - paragraph: Private document requests for this case. Only the client, the assigned advisor, admins and collaborators with case access can open files.
  - list:
    - listitem:
      - paragraph: E2E Correction 1798729324902
      - paragraph: Payslip ~ Received ~ Required ~ No due date
      - button "Request correction"
      - button "Mark verified"
      - button "Reopen"
      - button "Cancel request"
      - button "Delete request"
      - paragraph: Files
      - list:
        - listitem:
          - paragraph: draft-e2e.png
          - paragraph: 68 B
          - link "Download":
            - /url: /api/case-documents/6b366e6ddb3dfe1845eab69b
          - button "Delete file"
      - text: Upload file
      - button "Upload file PDF, PNG, JPEG or WebP, up to 10 MB"
      - text: PDF, PNG, JPEG or WebP, up to 10 MB
  - paragraph: Files
  - paragraph: No files uploaded yet.
  - text: Upload file
  - button "Upload file PDF, PNG, JPEG or WebP, up to 10 MB"
  - text: PDF, PNG, JPEG or WebP, up to 10 MB
  - button "Request a document"
  - heading "Bank letters" [level=3]
  - paragraph: Bank letter drafts for this case. Create a draft from known deal values, edit it, review it and approve it before export. Missing values are flagged, never guessed.
  - paragraph: No bank letters yet.
  - text: Letter language
  - combobox "Letter language":
    - option "Hebrew" [selected]
    - option "English"
  - button "Create draft"
  - heading "Submission log (advisor-reported)" [level=4]
  - paragraph: "Record how and when you sent the package to the bank. This is your own note: it is not a bank confirmation, and the UI never shows the bank received or approved it."
  - paragraph: No submission events recorded.
  - text: Channel
  - combobox "Channel":
    - option "Bank website" [selected]
    - option "Email"
    - option "Branch"
    - option "Other"
  - text: Date sent
  - textbox "Date sent": 2026-12-31
  - text: Related approved letter (optional)
  - combobox "Related approved letter (optional)":
    - option "No letter selected" [selected]
  - text: Reference (optional)
  - textbox "Reference (optional)":
    - /placeholder: Application or confirmation number
  - text: Note (optional)
  - textbox "Note (optional)":
    - /placeholder: What was sent and to whom...
  - button "Record submission"
  - heading "Case feedback surveys" [level=3]
  - paragraph: Short client surveys for a chosen case milestone. Configure up to ten questions, choose how long responses are kept and view aggregate results.
  - button "New survey"
  - paragraph: No survey has been sent for this case yet.
  - list
  - heading "Case notes" [level=3]
  - paragraph: Dated notes shared between the client and advisors on this case.
  - text: Add note
  - textbox "Add note":
    - /placeholder: Write a note about this case...
  - button "Add note" [disabled]
  - alert: The notes could not be loaded.
  - list
- alert
```

# Test source

```ts
  1   | import { readFile } from 'node:fs/promises'
  2   | import type { Browser, BrowserContext, Page } from '@playwright/test'
  3   | import { expect, e2eSeedDbStatus, seedSiteState, test } from '../../fixtures'
  4   | import {
  5   |   createSignedInAccount,
  6   |   type SeededRole,
  7   |   type SignedInAccount,
  8   | } from '../../fixtures/session'
  9   | import { installExternalMocks } from '../../support/mocks'
  10  | import { GatedAreasPage } from '../../pages/GatedAreasPage'
  11  | 
  12  | /**
  13  |  * Signed-in browser checks for the CRM write flows that were still only unit
  14  |  * or route checked: private case documents and reviewed bank letters. Each
  15  |  * test uses the guarded `_e2e` database (see e2e/fixtures/session.ts) and skips
  16  |  * with its reason when unavailable.
  17  |  */
  18  | 
  19  | function requireSeedDatabase(): void {
  20  |   const status = e2eSeedDbStatus()
  21  |   if (!status.ok) test.skip(true, `crm writes spec skipped: ${status.reason}`)
  22  | }
  23  | 
  24  | async function expectNoHorizontalOverflow(page: Page) {
  25  |   const overflow = await page.evaluate(
  26  |     () => document.documentElement.scrollWidth - window.innerWidth,
  27  |   )
  28  |   expect(overflow).toBeLessThanOrEqual(1)
  29  | }
  30  | 
  31  | interface TestAccount {
  32  |   context: BrowserContext
  33  |   page: Page
  34  |   account: SignedInAccount
  35  | }
  36  | 
  37  | async function openSignedIn(
  38  |   browser: Browser,
  39  |   baseURL: string,
  40  |   role: SeededRole,
  41  | ): Promise<TestAccount> {
  42  |   const context = await browser.newContext({ baseURL })
  43  |   const created = await createSignedInAccount(context, baseURL, role)
  44  |   if (!created.ok) {
  45  |     await context.close()
  46  |     test.skip(true, `signed-in fixture skipped: ${created.reason}`)
  47  |     throw new Error(created.reason)
  48  |   }
  49  |   const page = await context.newPage()
  50  |   await installExternalMocks(page, { boiKeyRate: 4.5 })
  51  |   return { context, page, account: created.account }
  52  | }
  53  | 
  54  | async function closeSignedIn(entry: TestAccount): Promise<void> {
  55  |   await entry.account.cleanup()
  56  |   await entry.context.close()
  57  | }
  58  | 
  59  | // A valid 1x1 transparent PNG. The server sniffs magic bytes, not the name.
  60  | const PNG_1X1 = Buffer.from(
  61  |   'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  62  |   'base64',
  63  | )
  64  | 
  65  | // A task or document owner cannot be the case client, so these cases link a
  66  | // separate synthetic client id to the signed-in admin advisor.
  67  | const SYNTHETIC_CLIENT_ID = '000000000000000000000001'
  68  | 
  69  | test.describe('signed-in case document writes', () => {
  70  |   test.describe.configure({ timeout: 180_000 })
  71  |   test.use({ sessionRole: 'admin' })
  72  | 
  73  |   test.beforeEach(() => {
  74  |     requireSeedDatabase()
  75  |   })
  76  | 
  77  |   test('an advisor requests, uploads, downloads and verifies a case document', async ({
  78  |     mockedPage,
  79  |     signedIn,
  80  |   }) => {
  81  |     expect(signedIn.role).toBe('admin')
  82  |     const mix = await signedIn.seedMix({ label: 'E2E Docs Plan' })
  83  |     await signedIn.seedCase({
  84  |       mixId: mix.id,
  85  |       assignedAdvisorId: signedIn.id,
  86  |       clientUserId: SYNTHETIC_CLIENT_ID,
  87  |     })
  88  |     const areas = new GatedAreasPage(mockedPage)
  89  |     await seedSiteState(mockedPage, { language: 'english', theme: 'light' })
  90  |     await mockedPage.setViewportSize({ width: 1440, height: 900 })
  91  |     await areas.goto('/en/advisor')
  92  |     await areas.openFirstCase()
  93  | 
  94  |     await expect(areas.crmCaseDocuments).toBeVisible()
> 95  |     await expect(areas.documentEmpty).toBeVisible()
      |                                       ^ Error: expect(locator).toBeVisible() failed
  96  | 
  97  |     // The general upload input is usable before any general file exists.
  98  |     await expect(areas.documentGeneralUpload).toBeVisible()
  99  |     await areas.uploadGeneralDocumentFile('general-e2e.png', 'image/png', PNG_1X1)
  100 |     await expect(areas.documentFilenameContaining('general-e2e.png')).toBeVisible()
  101 | 
  102 |     const title = `E2E Payslip ${Date.now()}`
  103 |     await areas.requestDocument(title)
  104 |     await expect(areas.documentItems).toHaveCount(1)
  105 |     await expect(areas.documentTitles.first()).toContainText(title)
  106 |     await expect(areas.documentStatuses.first()).toContainText('Requested')
  107 | 
  108 |     await areas.uploadDocumentFile('payslip-e2e.png', 'image/png', PNG_1X1)
  109 |     await expect(areas.documentFilenames.first()).toContainText('payslip-e2e.png')
  110 |     await expect(areas.documentStatuses.first()).toContainText('Received')
  111 | 
  112 |     const download = await areas.downloadFirstDocument()
  113 |     expect(download.suggestedFilename()).toBe('payslip-e2e.png')
  114 |     const downloadPath = await download.path()
  115 |     if (!downloadPath) throw new Error('document download has no local path')
  116 |     const downloaded = await readFile(downloadPath)
  117 |     expect(downloaded.equals(PNG_1X1)).toBe(true)
  118 | 
  119 |     await areas.verifyFirstDocument()
  120 |     await expect(areas.documentStatuses.first()).toContainText('Verified')
  121 |     await expect(areas.documentNotice).toBeVisible()
  122 |     await expect(areas.documentUploadInput).toHaveCount(0)
  123 | 
  124 |     // The same verified document renders on the narrow RTL dark layout.
  125 |     await seedSiteState(mockedPage, { language: 'hebrew', theme: 'dark' })
  126 |     await mockedPage.setViewportSize({ width: 360, height: 900 })
  127 |     await areas.goto('/advisor')
  128 |     await areas.openFirstCase()
  129 |     await expect(areas.crmCaseDocuments).toBeVisible()
  130 |     await expect(areas.documentTitles.first()).toContainText(title)
  131 |     await expect(areas.documentFilenameContaining('payslip-e2e.png')).toBeVisible()
  132 |     await expect(areas.documentFilenameContaining('general-e2e.png')).toBeVisible()
  133 |     await expectNoHorizontalOverflow(mockedPage)
  134 |   })
  135 | })
  136 | 
  137 | test.describe('signed-in case document management', () => {
  138 |   test.describe.configure({ timeout: 180_000 })
  139 |   test.use({ sessionRole: 'admin' })
  140 | 
  141 |   test.beforeEach(() => {
  142 |     requireSeedDatabase()
  143 |   })
  144 | 
  145 |   test('an advisor requests a correction, deletes a document and manages the library', async ({
  146 |     mockedPage,
  147 |     signedIn,
  148 |   }) => {
  149 |     expect(signedIn.role).toBe('admin')
  150 |     const mix = await signedIn.seedMix({ label: 'E2E Correction Plan' })
  151 |     await signedIn.seedCase({
  152 |       mixId: mix.id,
  153 |       assignedAdvisorId: signedIn.id,
  154 |       clientUserId: SYNTHETIC_CLIENT_ID,
  155 |     })
  156 |     const areas = new GatedAreasPage(mockedPage)
  157 |     await seedSiteState(mockedPage, { language: 'english', theme: 'light' })
  158 |     await mockedPage.setViewportSize({ width: 1440, height: 900 })
  159 |     await areas.goto('/en/advisor')
  160 |     await areas.openFirstCase()
  161 | 
  162 |     const title = `E2E Correction ${Date.now()}`
  163 |     await areas.requestDocument(title)
  164 |     await expect(areas.documentItems).toHaveCount(1)
  165 | 
  166 |     await areas.uploadDocumentFile('draft-e2e.png', 'image/png', PNG_1X1)
  167 |     await expect(areas.documentStatuses.first()).toContainText('Received')
  168 |     await expect(areas.documentFilenames.first()).toContainText('draft-e2e.png')
  169 | 
  170 |     await areas.deleteFirstDocumentFile()
  171 |     await expect(areas.documentFilenames).toHaveCount(0)
  172 |     await expect(areas.documentNotice).toContainText('File deleted.')
  173 | 
  174 |     await areas.requestCorrectionForFirstDocument('Please upload a clearer copy')
  175 |     await expect(areas.documentStatuses.first()).toContainText('Needs correction')
  176 |     await expect(areas.documentItems.first()).toContainText('Please upload a clearer copy')
  177 |     await expect(areas.documentUploadInput).toBeVisible()
  178 |     await expectNoHorizontalOverflow(mockedPage)
  179 | 
  180 |     await areas.deleteFirstDocumentItem()
  181 |     await expect(areas.documentItems).toHaveCount(0)
  182 |     await expect(areas.documentEmpty).toBeVisible()
  183 | 
  184 |     const stamp = Date.now()
  185 |     const libTitle = `E2E Link ${stamp}`
  186 |     const libTitleEdited = `E2E Updated Link ${stamp}`
  187 |     await areas.addDocumentLibraryItem({
  188 |       title: libTitle,
  189 |       publisher: 'E2E Publisher',
  190 |       url: 'https://example.test/e2e-library',
  191 |       version: 'v1',
  192 |     })
  193 |     await expect(areas.documentLibraryItemContaining(libTitle)).toContainText('E2E Publisher')
  194 |     await expect(areas.documentLibraryItemContaining(libTitle)).toContainText('v1')
  195 |     await expect(areas.documentLibraryNotice).toContainText('Link saved.')
```