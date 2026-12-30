import { expect, type Locator, type Page } from '@playwright/test'

export class RefinancePage {
  readonly page: Page
  readonly heading: Locator
  readonly balance: Locator
  readonly rate: Locator
  readonly remaining: Locator
  readonly newTerm: Locator
  readonly newRate: Locator
  readonly fee: Locator
  readonly results: Locator
  readonly comparison: Locator
  readonly breakEven: Locator
  readonly incomplete: Locator
  readonly myRefinancesMenuTrigger: Locator
  readonly savedRefinancesMenu: Locator
  readonly myRefinancesProfileLink: Locator
  readonly loadRefinanceDialog: Locator
  readonly loadRefinanceConfirm: Locator
  readonly loadRefinanceCancel: Locator
  /** Document import and reviewed fields. */
  readonly documentInput: Locator
  readonly documentImport: Locator
  readonly documentName: Locator
  readonly documentField: Locator
  readonly documentValue: Locator
  readonly documentAdd: Locator
  readonly documentApply: Locator
  readonly documentApplied: Locator

  constructor(page: Page) {
    this.page = page
    this.heading = page.getByRole('heading', { name: 'מחזור משכנתא', level: 1 })
    this.balance = page.getByTestId('refinance-balance-1')
    this.rate = page.getByTestId('refinance-rate-1')
    this.remaining = page.getByTestId('refinance-remaining-1')
    this.newTerm = page.getByTestId('refinance-new-term')
    this.newRate = page.getByTestId('refinance-new-rate')
    this.fee = page.getByTestId('refinance-fee')
    this.results = page.getByTestId('refinance-results')
    this.comparison = page.getByTestId('refinance-comparison')
    this.breakEven = page.getByTestId('refinance-break-even')
    this.incomplete = page.getByTestId('refinance-incomplete')
    this.myRefinancesMenuTrigger = page.getByTestId('my-refinances-menu-trigger')
    this.savedRefinancesMenu = page.getByTestId('saved-refinances-menu')
    this.myRefinancesProfileLink = page.getByTestId('my-refinances-link')
    this.loadRefinanceDialog = page.getByTestId('load-refinance-confirm')
    this.loadRefinanceConfirm = page.getByTestId('load-refinance-confirm-yes')
    this.loadRefinanceCancel = page.getByTestId('load-refinance-confirm-cancel')
    this.documentInput = page.getByTestId('refinance-document-input')
    this.documentImport = page.getByTestId('refinance-document-import')
    this.documentName = page.getByTestId('refinance-document-name')
    this.documentField = page.getByTestId('refinance-document-field')
    this.documentValue = page.getByTestId('refinance-document-value')
    this.documentAdd = page.getByTestId('refinance-document-add')
    this.documentApply = page.getByTestId('refinance-document-apply')
    this.documentApplied = page.getByTestId('refinance-document-applied')
    this.unsavedDialog = page.getByTestId('unsaved-refinance-confirm')
    this.unsavedSave = page.getByTestId('unsaved-refinance-save')
    this.unsavedSignIn = page.getByTestId('unsaved-refinance-sign-in')
    this.unsavedStay = page.getByTestId('unsaved-refinance-stay')
    this.unsavedLeave = page.getByTestId('unsaved-refinance-leave')
    this.removeOfferDialog = page.getByTestId('remove-refinance-offer-confirm')
    this.removeOfferCancel = page.getByTestId('remove-refinance-offer-cancel')
    this.removeOfferConfirm = page.getByTestId('remove-refinance-offer-delete')
  }

  async goto(path = '/refinance') {
    await this.page.goto(path)
    await this.page.waitForFunction("document.documentElement.dataset.hydrated === 'true'")
  }

  async fillExisting(balance: string, rate: string, remaining: string) {
    await this.balance.fill(balance)
    await this.rate.fill(rate)
    await this.remaining.fill(remaining)
  }

  /** Uploads one private document file through the real file input. */
  async uploadDocument(name: string, mimeType: string, buffer: Buffer) {
    await this.documentInput.setInputFiles({ name, mimeType, buffer })
    await expect(this.documentName).toHaveText(name)
  }

  /** Adds one reviewed value for the first track and applies the pending list. */
  async applyDocumentValue(field: string, rawValue: string) {
    await this.documentField.selectOption(field)
    await this.documentValue.fill(rawValue)
    await this.documentAdd.click()
    await this.documentApply.click()
  }

  /** Removes the current upload from the session and deletes it server-side. */
  async removeDocument() {
    await this.page.getByTestId('refinance-document-remove').click()
    await expect(this.documentImport).toHaveCount(0)
  }

  /** The provenance block under one existing track, when any value has a source. */
  trackSources(index: number): Locator {
    return this.page.getByTestId(`refinance-track-sources-${index}`)
  }

  /** One applied field line under an existing track. */
  trackSource(index: number, field: string): Locator {
    return this.page.getByTestId(`refinance-track-source-${index}-${field}`)
  }

  async fillProposal(term: string, rate: string, fee: string) {
    await this.newTerm.fill(term)
    await this.newRate.fill(rate)
    await this.fee.fill(fee)
  }

  savedRefinanceMenuItem(id: string): Locator {
    return this.page.getByTestId(`saved-refinance-menu-item-${id}`)
  }

  /** Click-open works on touch and keeps focus while a narrow page scrolls. */
  async openSavedRefinancesMenu() {
    await this.page.mouse.move(0, 0)
    await this.myRefinancesMenuTrigger.click()
    await expect(this.savedRefinancesMenu).toBeVisible()
  }

  get loading() { return this.page.getByTestId('refinance-loading') }
  get save() { return this.page.getByTestId('save-refinance') }
  get loadRefinanceSave() { return this.page.getByTestId('load-refinance-confirm-save') }
  get saveError() { return this.page.getByTestId('save-refinance-error') }
  get saveCancel() { return this.page.getByTestId('save-refinance-cancel') }
  get saveNew() { return this.page.getByTestId('save-refinance-new') }
  get saveModal() { return this.page.getByTestId('save-refinance-modal') }
  get saveSignIn() { return this.page.getByTestId('save-refinance-sign-in') }
  readonly unsavedDialog: Locator
  readonly unsavedSave: Locator
  readonly unsavedSignIn: Locator
  readonly unsavedStay: Locator
  readonly unsavedLeave: Locator
  readonly removeOfferDialog: Locator
  readonly removeOfferCancel: Locator
  readonly removeOfferConfirm: Locator
  /** The save control's document position, unaffected by page scroll. */
  async saveDocumentBox() {
    return this.saveSignIn.evaluate((element) => {
      const rect = element.getBoundingClientRect()
      return { x: rect.x + window.scrollX, y: rect.y + window.scrollY }
    })
  }
  /** Names and saves the current draft as a new plan; returns the saved plan id. */
  async saveNewPlan(label: string): Promise<string> {
    const responsePromise = this.page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith('/api/refinances') &&
        response.request().method() === 'POST',
    )
    await this.save.click()
    await this.saveLabel.fill(label)
    await this.saveConfirm.click()
    const response = await responsePromise
    const body = (await response.json()) as { refinance?: { id?: string } }
    const id = body.refinance?.id
    if (!id) throw new Error(`save did not return a plan id (status ${response.status()})`)
    await expect(this.saved).toBeVisible()
    return id
  }

  /** Saves the loaded plan in place and waits for the PATCH to finish. */
  async saveInPlace(): Promise<void> {
    const responsePromise = this.page.waitForResponse(
      (response) => {
        const pathname = new URL(response.url()).pathname
        return (
          pathname.startsWith('/api/refinances/') &&
          !pathname.startsWith('/api/refinances/documents') &&
          response.request().method() === 'PATCH'
        )
      },
    )
    await this.save.click()
    const response = await responsePromise
    if (!response.ok()) throw new Error(`save failed with status ${response.status()}`)
  }
  get saveLabel() { return this.page.getByTestId('save-refinance-label') }
  get savePlanHint() { return this.page.getByTestId('save-refinance-plan-hint') }
  get saveConfirm() { return this.page.getByTestId('save-refinance-confirm') }
  get saveConfirmSpinner() { return this.page.getByTestId('save-refinance-confirm-spinner') }
  get saved() { return this.page.getByTestId('save-refinance-saved') }
  /** Saved mixes render as one button each, labelled with the mix name. */
  loadMixButton(id: string) { return this.page.getByTestId(`refinance-load-mix-${id}`) }
  get addExistingTrack() { return this.page.getByTestId('refinance-add-track') }
  get addProposed() { return this.page.getByTestId('refinance-add-proposed-track') }
  get addProposalPlan() { return this.page.getByTestId('refinance-add-proposal') }
  /** The proposed-side editor panel, shared by every offer. */
  get proposedPanel() { return this.page.locator('#refinance-proposal-panel') }
  /** The comparison grid's cards, one per ready offer. */
  get proposalResults() { return this.page.locator('[data-testid^="refinance-proposal-result-"]') }
  /** Cards currently carrying the best-value marker (the attribute is on the card). */
  get proposalBestBadges() {
    return this.page.locator('[data-testid^="refinance-proposal-result-"][data-best-proposal="true"]')
  }
  get existingTotalBalance() { return this.page.getByTestId('refinance-existing-total-balance') }
  get activeProposalResult() { return this.page.getByTestId('refinance-active-proposal-result') }
  get activeProposedPayment() { return this.page.getByTestId('refinance-active-proposed-payment') }
  get activeProposedInterest() { return this.page.getByTestId('refinance-active-proposed-interest') }
  /** Wait for the staggered card entrance, so geometry is measured settled. */
  async waitForResultMotion() {
    await this.page.getByTestId('refinance-proposal-comparison').evaluate(async (section) => {
      await Promise.all(
        section
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished.catch(() => undefined)),
      )
    })
  }

  async proposalResultBoxes() {
    return this.proposalResults.evaluateAll((elements) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect()
        return { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width) }
      }),
    )
  }
  proposalTabName(index: number) { return this.page.getByTestId(`refinance-proposal-name-${index}`) }
  proposalTabDate(index: number) { return this.page.getByTestId(`refinance-proposal-date-${index}`) }
  get proposalTabs() { return this.page.getByTestId('refinance-proposal-tabs') }
  get feeLabel() { return this.page.getByTestId('refinance-fee-label') }
  get feeModeLabel() { return this.page.getByTestId('refinance-fee-mode-label') }
  /**
   * The proposal row's boxes in one synchronous read. Reading them with
   * separate boundingBox calls let a page scroll land between measurements and
   * made controls on one line look misaligned.
   */
  async proposalRowBoxes(index: number) {
    return this.page.evaluate((tabIndex) => {
      const rect = (testId: string) => {
        const box = document.querySelector(`[data-testid="${testId}"]`)!.getBoundingClientRect()
        return { x: box.x, y: box.y, width: box.width, height: box.height }
      }
      return {
        remove: rect(`refinance-remove-proposal-${tabIndex}`),
        tab: rect(`refinance-proposal-tab-${tabIndex}`),
        name: rect(`refinance-proposal-name-${tabIndex}`),
        date: rect(`refinance-proposal-date-${tabIndex}`),
      }
    }, index)
  }
  proposalTab(index: number) { return this.page.getByTestId(`refinance-proposal-tab-${index}`) }
  proposalResult(index: number) { return this.page.getByTestId(`refinance-proposal-result-${index}`) }
  removeProposal(index: number) { return this.page.getByTestId(`refinance-remove-proposal-${index}`) }
  get existingPayment() { return this.page.getByTestId('refinance-existing-payment') }
  get existingInterest() { return this.page.getByTestId('refinance-existing-interest') }
  get resetStep() { return this.page.getByTestId('refinance-reset-step') }
  get resetLabel() { return this.page.locator('label[for="refinance-reset-step"] .label-help-row') }
  get feeLabelRow() { return this.feeLabel.locator('xpath=..') }
  get feeModeOptions() { return this.page.getByTestId('refinance-fee-mode-options') }
  get existingType() { return this.page.getByTestId('refinance-type-1') }
  get nextReset() { return this.page.getByTestId('refinance-next-reset-1') }
  get existingBalloon() { return this.page.getByTestId('refinance-balloon-1') }
  get proposedBalloon() { return this.page.getByTestId('refinance-proposed-balloon-1') }
  get existingBalloonDue() { return this.page.getByTestId('refinance-existing-balloon') }
  get proposedBalloonDue() { return this.page.getByTestId('refinance-proposed-balloon-due') }
  get balloonNote() { return this.page.getByTestId('refinance-balloon-note') }
  /** Document-relative box of the existing add-track control, so a click that
   *  scrolls the page does not read as movement in a before/after comparison. */
  async addExistingTrackDocumentBox() {
    return this.addExistingTrack.evaluate((element) => {
      const rect = element.getBoundingClientRect()
      return { y: rect.y + window.scrollY }
    })
  }
  async addExisting() {
    await this.page.getByTestId('refinance-track-1').locator('xpath=ancestor::section').getByRole('button', { name: /^(הוסף מסלול|Add track)$/ }).click()
  }
  async removeExisting(index: number) {
    await this.page
      .getByTestId(`refinance-track-${index}`)
      .getByRole('button', { name: /^(הסר מסלול|Remove track)$/ })
      .click()
  }
  existingBalance(index: number) { return this.page.getByTestId(`refinance-balance-${index}`) }
  async expectAlignedTracks() {
    // The existing column reserves a row for the saved-mixes chips while they
    // load; measuring before it settles compared a loading column against a
    // loaded one and read as track misalignment.
    await expect(this.page.getByTestId('refinance-mix-skeleton')).toHaveCount(0)
    // Read both columns in one synchronous evaluate: page scroll is smooth, so
    // two separate boundingBox calls can sample different scroll positions
    // while the add-track click is still scrolling and report a false offset.
    const trackTops = await this.page.evaluate(() =>
      [1, 2].map((index) => {
        const existing = document.querySelector(`[data-testid="refinance-track-${index}"]`)
        const proposed = document.querySelector(
          `[data-testid="refinance-proposed-track-${index}"]`,
        )
        return {
          existing: existing?.getBoundingClientRect().y ?? null,
          proposed: proposed?.getBoundingClientRect().y ?? null,
        }
      }),
    )
    for (const { existing, proposed } of trackTops) {
      expect(existing).not.toBeNull()
      expect(proposed).not.toBeNull()
      expect(Math.abs(existing! - proposed!)).toBeLessThanOrEqual(1)
    }
    await expect(this.page.getByTestId('refinance-load-mix-empty')).toHaveCount(0)
  }
  /** Both sides' track cards keep the column's full width even when one list is
   *  longer. A shorter list used to spawn an implicit second grid column, which
   *  narrowed its tracks and pushed its add control to the far edge. */
  async expectTrackCardWidthsMatch() {
    const existing = await this.page.getByTestId('refinance-track-1').boundingBox()
    const proposed = await this.page.getByTestId('refinance-proposed-track-1').boundingBox()
    expect(Math.abs(existing!.width - proposed!.width)).toBeLessThanOrEqual(1)
  }
  /** Each add-track control follows its own column's last track, not the
   *  other column's count. */
  async expectAddControlsUnderLists(existingCount: number, proposedCount: number) {
    const lastExisting = await this.page.getByTestId(`refinance-track-${existingCount}`).boundingBox()
    const lastProposed = await this.page
      .getByTestId(`refinance-proposed-track-${proposedCount}`)
      .boundingBox()
    const existing = await this.addExistingTrack.boundingBox()
    const proposed = await this.addProposed.boundingBox()

    expect(existing!.y).toBeGreaterThan(lastExisting!.y + lastExisting!.height - 1)
    // "Just below": one row gap, not a stack of empty shared rows.
    expect(existing!.y - (lastExisting!.y + lastExisting!.height)).toBeLessThanOrEqual(40)
    expect(proposed!.y).toBeGreaterThan(lastProposed!.y + lastProposed!.height - 1)
    // The longer column's button is the lower one; the shorter one does not move.
    expect(existing!.y).toBeLessThan(proposed!.y - 1)
  }
  /** The reset assumption and the payoff fee start on the same desktop line. */
  async expectFooterFieldsAligned() {
    const reset = await this.resetStep.boundingBox()
    const fee = await this.fee.boundingBox()
    expect(Math.abs(reset!.y - fee!.y)).toBeLessThanOrEqual(1)
  }
  /** Each offer card is a two-line block: name above, creation date below. */
  async expectOfferCard(index = 1) {
    const name = await this.proposalTabName(index).boundingBox()
    const date = await this.proposalTabDate(index).boundingBox()
    expect(date!.y).toBeGreaterThan(name!.y + name!.height - 1)
    await expect(this.proposalTabName(index)).not.toHaveText('')
    await expect(this.proposalTabDate(index)).not.toHaveText('')
    const card = await this.proposalTab(index).boundingBox()
    expect(card!.height).toBeGreaterThanOrEqual(60)
  }
  /** The reset and fee labels sit on the same desktop line at the same height. */
  async expectFooterLabelsAligned() {
    const reset = await this.resetLabel.boundingBox()
    const fee = await this.feeLabelRow.boundingBox()
    expect(Math.abs(reset!.y - fee!.y)).toBeLessThanOrEqual(1)
    expect(Math.abs(reset!.height - fee!.height)).toBeLessThanOrEqual(1)
  }
  /** The fee-mode question shares the fee label's line and type size, while
   *  the radio row is vertically centred on the fee amount field. */
  async expectFeeModeOptionsCenteredOnFeeInput() {
    const feeLabel = await this.feeLabel.boundingBox()
    const modeLabel = await this.feeModeLabel.boundingBox()
    expect(Math.abs(feeLabel!.y - modeLabel!.y)).toBeLessThanOrEqual(1)
    const centers = await this.page.evaluate(() => {
      const box = (selector: string) =>
        document.querySelector(selector)!.getBoundingClientRect()
      const input = box('[data-testid="refinance-fee"]')
      const options = box('[data-testid="refinance-fee-mode-options"]')
      return {
        input: input.y + input.height / 2,
        options: options.y + options.height / 2,
      }
    })
    expect(Math.abs(centers.input - centers.options)).toBeLessThanOrEqual(1)
    const sizes = await this.page.evaluate(() => {
      const fee = document.querySelector('[data-testid="refinance-fee-label"]')!
      const mode = document.querySelector('[data-testid="refinance-fee-mode-label"]')!
      return [getComputedStyle(fee).fontSize, getComputedStyle(mode).fontSize]
    })
    expect(sizes[0]).toBe(sizes[1])
  }
  get metrics() { return this.page.getByTestId('refinance-cost-metrics') }
  get metricExistingCost() { return this.page.getByTestId('refinance-metric-existing-cost') }
  get metricProposedCost() { return this.page.getByTestId('refinance-metric-proposed-cost') }
  get metricExistingDuration() { return this.page.getByTestId('refinance-metric-existing-duration') }
  get metricProposedDuration() { return this.page.getByTestId('refinance-metric-proposed-duration') }
  proposalCost(index: number) { return this.page.getByTestId(`refinance-proposal-cost-${index}`) }
  proposalDuration(index: number) { return this.page.getByTestId(`refinance-proposal-duration-${index}`) }
  get drawsPanel() { return this.page.getByTestId('refinance-draws') }
  get addDraw() { return this.page.getByTestId('refinance-add-draw') }
  get drawTotals() { return this.page.getByTestId('refinance-draw-totals') }
  get drawRows() { return this.page.locator('[data-testid^="refinance-draw-row-"]') }
  drawTrack(index: number) { return this.page.getByTestId(`refinance-draw-track-${index}`) }
  drawMonth(index: number) { return this.page.getByTestId(`refinance-draw-month-${index}`) }
  drawAmount(index: number) { return this.page.getByTestId(`refinance-draw-amount-${index}`) }
  drawRemove(index: number) { return this.page.getByTestId(`refinance-draw-row-${index}`).getByRole('button') }
  drawError(index: number) { return this.page.getByTestId(`refinance-draw-error-${index}`) }
  async addStagedDraw(month: string, amount: string) {
    await this.addDraw.click()
    const index = await this.drawRows.count()
    await this.drawMonth(index).fill(month)
    await this.drawAmount(index).fill(amount)
    await this.drawAmount(index).blur()
  }
  proposedShare(index: number) { return this.page.getByTestId(`refinance-proposed-share-${index}`) }
  proposedAmount(index: number) { return this.page.getByTestId(`refinance-proposed-amount-${index}`) }
  async removeProposed(index: number) {
    await this.page
      .getByTestId(`refinance-proposed-track-${index}`)
      .getByRole('button', { name: /^(הסר מסלול|Remove track)$/ })
      .click()
  }
  async expectLayout(direction: string) {
    expect(await this.page.evaluate(() => document.documentElement.dir)).toBe(direction)
    expect(await this.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
  }

  async expectReady() {
    await expect(this.results).toBeVisible()
    await expect(this.comparison).toBeVisible()
  }
}
