import { type Locator, type Page } from '@playwright/test'

/** Page object for /admin/questions. */
export class AdminQuestionsPage {
  readonly page: Page
  readonly title: Locator
  readonly tabs: Locator
  readonly search: Locator
  readonly cards: Locator
  readonly empty: Locator

  constructor(page: Page) {
    this.page = page
    this.title = page.getByTestId('admin-questions-title')
    this.tabs = page.getByTestId('admin-questions-tabs')
    this.search = page.getByTestId('admin-questions-search')
    this.cards = page.getByTestId('admin-question')
    this.empty = page.getByTestId('admin-questions-empty')
  }

  async goto(path: string): Promise<void> {
    await this.page.goto(path)
  }

  /** The question card whose text includes the given body. */
  cardContaining(text: string): Locator {
    return this.cards.filter({ hasText: text })
  }

  /** Writes and submits the store answer on a question card. */
  async answer(card: Locator, body: string): Promise<void> {
    await card.getByTestId('admin-question-answer-body').fill(body)
    await card.getByTestId('admin-question-answer-submit').click()
  }
}
