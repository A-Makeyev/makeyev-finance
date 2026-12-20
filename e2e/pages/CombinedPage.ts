import { expect, type Locator, type Page } from '@playwright/test'

/** Page Object for the combined-loan view (/combined, /en/combined). */
export class CombinedPage {
  readonly page: Page
  readonly root: Locator
  readonly signIn: Locator
  readonly loading: Locator
  readonly error: Locator
  readonly empty: Locator
  readonly goToCalculator: Locator
  readonly selectedCount: Locator
  readonly needTwo: Locator
  readonly summary: Locator
  readonly invalid: Locator
  readonly firstPayment: Locator
  readonly totalPrincipal: Locator
  readonly totalPaid: Locator
  readonly totalInterest: Locator
  readonly totalIndexation: Locator
  readonly maxTerm: Locator
  readonly tableWrap: Locator
  readonly loans: Locator

  constructor(page: Page) {
    this.page = page
    this.root = page.getByTestId('combined-page')
    this.signIn = page.getByTestId('combined-sign-in')
    this.loading = page.getByTestId('combined-loading')
    this.error = page.getByTestId('combined-error')
    this.empty = page.getByTestId('combined-go-calculator')
    this.goToCalculator = page.getByTestId('combined-go-calculator')
    this.selectedCount = page.getByTestId('combined-selected-count')
    this.needTwo = page.getByTestId('combined-need-two')
    this.summary = page.getByTestId('combined-summary')
    this.invalid = page.getByTestId('combined-invalid')
    this.firstPayment = page.getByTestId('combined-first-payment')
    this.totalPrincipal = page.getByTestId('combined-total-principal')
    this.totalPaid = page.getByTestId('combined-total-paid')
    this.totalInterest = page.getByTestId('combined-total-interest')
    this.totalIndexation = page.getByTestId('combined-total-indexation')
    this.maxTerm = page.getByTestId('combined-max-term')
    this.tableWrap = page.getByTestId('combined-table-wrap')
    this.loans = page.getByTestId('combined-loans')
  }

  async goto(language: 'hebrew' | 'english' = 'hebrew'): Promise<void> {
    await this.page.goto(language === 'english' ? '/en/combined' : '/combined')
    await expect(this.root).toBeVisible()
  }

  source(id: string): Locator {
    return this.page.getByTestId(`combined-source-${id}`)
  }

  checkbox(id: string): Locator {
    return this.page.getByTestId(`combined-source-checkbox-${id}`)
  }

  loan(id: string): Locator {
    return this.page.getByTestId(`combined-loan-${id}`)
  }

  openSource(id: string): Locator {
    return this.page.getByTestId(`combined-open-source-${id}`)
  }

  yearRow(year: number): Locator {
    return this.page.getByTestId(`combined-year-${year}`)
  }

  async selectSources(...ids: string[]): Promise<void> {
    for (const id of ids) {
      await this.checkbox(id).check()
    }
  }

  async pageOverflow(): Promise<number> {
    return this.page.evaluate(
      'document.documentElement.scrollWidth - document.documentElement.clientWidth',
    ) as Promise<number>
  }

  async documentDir(): Promise<string | null> {
    return this.page.evaluate('document.documentElement.getAttribute("dir")')
  }

  async documentLang(): Promise<string | null> {
    return this.page.evaluate('document.documentElement.getAttribute("lang")')
  }
}
