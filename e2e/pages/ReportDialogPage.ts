import { expect, type Download, type Locator, type Page } from '@playwright/test'

/** Page object for the calculator and comparison report dialog. */
export class ReportDialogPage {
  readonly page: Page
  readonly button: Locator
  readonly dialog: Locator
  readonly yearlySchedule: Locator
  readonly monthlySchedule: Locator
  readonly advisorMetrics: Locator
  readonly download: Locator
  readonly open: Locator
  readonly error: Locator

  constructor(page: Page) {
    this.page = page
    this.button = page.getByTestId('report-button')
    this.dialog = page.getByTestId('report-dialog')
    this.yearlySchedule = page.getByTestId('report-yearly-schedule')
    this.monthlySchedule = page.getByTestId('report-monthly-schedule')
    this.advisorMetrics = page.getByTestId('report-advisor-metrics')
    this.download = page.getByTestId('report-download')
    this.open = page.getByTestId('report-open')
    this.error = page.getByTestId('report-error')
  }

  async openDialog(): Promise<void> {
    await expect(this.button).toBeVisible()
    await expect(this.button).toBeEnabled()
    await this.button.click()
    await expect(this.dialog).toBeVisible()
  }

  async downloadReport(): Promise<Download> {
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      this.download.click(),
    ])
    return download
  }

  /** Clicks "Open and print" and returns the new tab that shows the report. */
  async openInNewTab(): Promise<Page> {
    const [popup] = await Promise.all([
      this.page.context().waitForEvent('page'),
      this.open.click(),
    ])
    await popup.waitForLoadState('load')
    return popup
  }
}

/** Page object for the report document opened in the new tab. */
export class ReportDocumentPage {
  readonly page: Page
  readonly body: Locator
  readonly printButton: Locator

  constructor(page: Page) {
    this.page = page
    this.body = page.locator('body')
    this.printButton = page.locator('.print-button')
  }

  /** Replaces window.print with a recorder so the click can be checked headless. */
  async stubPrint(): Promise<void> {
    await this.page.evaluate(() => {
      const target = window as unknown as { print: () => void; __printed?: boolean }
      target.__printed = false
      target.print = () => {
        target.__printed = true
      }
    })
  }

  /** Clicks the report's own print button. */
  async clickPrint(): Promise<void> {
    await this.printButton.click()
  }

  /** Whether the stubbed window.print ran. */
  async wasPrintCalled(): Promise<boolean> {
    return this.page.evaluate(() =>
      Boolean((window as unknown as { __printed?: boolean }).__printed),
    )
  }
}
