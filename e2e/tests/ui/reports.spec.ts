import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { expect, seedSiteState, test } from '../../fixtures'
import { ComparePage } from '../../pages/ComparePage'
import { ReportDialogPage, ReportDocumentPage } from '../../pages/ReportDialogPage'

/**
 * Step 30 report generation browser checks: the dialog in both directions,
 * the module toggles and the downloaded standalone HTML from the calculator
 * and the comparison page.
 */

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow).toBeLessThanOrEqual(1)
}

test.describe('report generation', () => {
  test('calculator report dialog downloads a Hebrew report at 360px', async ({
    mockedPage,
    calc,
  }) => {
    await seedSiteState(mockedPage, { language: 'hebrew', theme: 'dark' })
    await mockedPage.setViewportSize({ width: 360, height: 900 })
    await calc.goto()

    const report = new ReportDialogPage(mockedPage)
    await report.openDialog()
    await expect(report.yearlySchedule).toBeChecked()
    await expect(report.monthlySchedule).not.toBeChecked()
    await expect(report.advisorMetrics).not.toBeChecked()
    await expectNoHorizontalOverflow(mockedPage)

    await report.monthlySchedule.check()
    await report.advisorMetrics.check()
    const download = await report.downloadReport()
    expect(download.suggestedFilename()).toMatch(/^makeyev-report-mix-.*\.html$/)
    const filePath = await download.path()
    expect(filePath).not.toBeNull()
    const html = await readFile(filePath!, 'utf8')
    expect(html).toContain('<!DOCTYPE html>')
    expect(html).toContain('<html lang="he" dir="rtl">')
    expect(html).toContain('דוח תמהיל משכנתא')
    expect(html).toContain('לוח סילוקין שנתי')
    expect(html).toContain('לוח סילוקין חודשי')
    expect(html).toContain('מדדים ליועץ')
    expect(html).toContain('הנחות והסתייגויות')
  })

  test('comparison report dialog downloads an English report at 768px', async ({
    mockedPage,
  }) => {
    await seedSiteState(mockedPage, { language: 'english', theme: 'light' })
    await mockedPage.setViewportSize({ width: 768, height: 900 })
    const compare = new ComparePage(mockedPage)
    await compare.goto()

    const report = new ReportDialogPage(mockedPage)
    await report.openDialog()
    await expect(report.yearlySchedule).toBeChecked()
    await expectNoHorizontalOverflow(mockedPage)

    await report.advisorMetrics.check()
    const download = await report.downloadReport()
    expect(download.suggestedFilename()).toMatch(/^makeyev-report-compare-1on1-.*\.html$/)
    const filePath = await download.path()
    expect(filePath).not.toBeNull()
    const html = await readFile(filePath!, 'utf8')
    expect(html).toContain('<!DOCTYPE html>')
    expect(html).toContain('<html lang="en" dir="ltr">')
    expect(html).toContain('1-on-1 comparison report')
    expect(html).toContain('Report highlights')
    expect(html).toContain('Assumptions and disclaimers')
  })

  test('the opened report renders in a new tab and its print button calls print', async ({
    mockedPage,
  }) => {
    await seedSiteState(mockedPage, { language: 'english', theme: 'light' })
    await mockedPage.setViewportSize({ width: 768, height: 900 })
    const compare = new ComparePage(mockedPage)
    await compare.goto()

    const report = new ReportDialogPage(mockedPage)
    await report.openDialog()
    const tab = await report.openInNewTab()
    const reportDoc = new ReportDocumentPage(tab)

    expect(tab.url()).toMatch(/^blob:/)
    await expect(reportDoc.body).toContainText('1-on-1 comparison report')
    await expect(reportDoc.body).toContainText('Report highlights')
    await expect(reportDoc.body).toContainText('Assumptions and disclaimers')
    await expect(reportDoc.printButton).toBeVisible()
    await expect(reportDoc.printButton).toContainText('Print / save as PDF')

    await reportDoc.stubPrint()
    await reportDoc.clickPrint()
    expect(await reportDoc.wasPrintCalled()).toBe(true)
  })
})
