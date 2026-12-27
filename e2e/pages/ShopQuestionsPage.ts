import { type Locator, type Page } from '@playwright/test'

/** Page object for the product-page questions section. */
export class ShopQuestionsPage {
  readonly page: Page
  readonly section: Locator
  readonly askButton: Locator
  readonly form: Locator
  readonly bodyInput: Locator
  readonly submit: Locator
  readonly cancel: Locator
  readonly questionCards: Locator
  readonly answers: Locator
  readonly openHint: Locator
  readonly signInHint: Locator

  constructor(page: Page) {
    this.page = page
    this.section = page.getByTestId('shop-questions')
    this.askButton = page.getByTestId('shop-question-ask')
    this.form = page.getByTestId('shop-question-form')
    this.bodyInput = page.getByTestId('shop-question-body')
    this.submit = page.getByTestId('shop-question-submit')
    this.cancel = page.getByTestId('shop-question-cancel')
    this.questionCards = page.getByTestId('shop-question')
    this.answers = page.getByTestId('shop-question-answer')
    this.openHint = page.getByTestId('shop-question-open-hint')
    this.signInHint = page.getByTestId('shop-question-signin')
  }

  async goto(path: string): Promise<void> {
    await this.page.goto(path)
  }

  /** Opens the ask form, fills it and submits. */
  async ask(body: string): Promise<void> {
    await this.askButton.click()
    await this.bodyInput.fill(body)
    await this.submit.click()
  }

  /** The question card whose text includes the given body. */
  cardContaining(text: string): Locator {
    return this.questionCards.filter({ hasText: text })
  }

  /** The store answer inside the card for the given question body. */
  answerFor(questionText: string): Locator {
    return this.cardContaining(questionText).getByTestId('shop-question-answer')
  }
}
