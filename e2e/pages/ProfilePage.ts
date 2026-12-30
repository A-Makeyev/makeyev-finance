import { type Locator, type Page } from '@playwright/test'

/**
 * Page object for /profile (and its /en mirror). Selectors live here, never
 * inline in a spec, so a markup change is one fix.
 *
 * The identity-dependent assertions use the `signedIn` fixture (a throwaway
 * account created through the public sign-up endpoint, see
 * e2e/fixtures/session.ts), so the same object serves both the gate tests and
 * the signed-in profile tests.
 */
export class ProfilePage {
  readonly page: Page
  readonly root: Locator
  /** The page-level wrapper that carries the language direction. */
  readonly shell: Locator
  readonly name: Locator
  readonly email: Locator
  readonly role: Locator
  readonly avatarImg: Locator
  readonly avatarInitials: Locator
  readonly avatarEmpty: Locator
  readonly openChangePassword: Locator
  readonly changePasswordModal: Locator
  readonly currentPassword: Locator
  readonly currentPasswordToggle: Locator
  readonly newPassword: Locator
  readonly newPasswordToggle: Locator
  readonly confirmPassword: Locator
  readonly confirmPasswordToggle: Locator
  readonly revokeOthers: Locator
  readonly changePassword: Locator
  readonly passwordChanged: Locator
  readonly error: Locator
  readonly signOut: Locator
  readonly signOutAll: Locator
  readonly deleteAccount: Locator
  readonly deleteModal: Locator
  readonly deleteWarning: Locator
  readonly deleteConfirm: Locator
  readonly deleteConfirmHint: Locator
  /** The password step: the account proves itself before the code is mailed. */
  readonly deletePassword: Locator
  readonly deleteSubmit: Locator
  readonly deleteSpinner: Locator
  /** The second step: the mailed code is typed back in, one box per character. */
  readonly deleteCodeHeading: Locator
  /** Every box of the code field shares one test id (see CodeInput). */
  readonly deleteCodeInputs: Locator
  readonly deleteCode: Locator
  readonly deleteResend: Locator
  readonly deleteResendSent: Locator
  readonly deleteMailTo: Locator
  readonly deleteCancel: Locator
  readonly deleteError: Locator
  /** The set-a-password flow (accounts created through Google). */
  readonly openSetPassword: Locator
  readonly setPasswordHint: Locator
  /** Saved delivery addresses. */
  readonly addresses: Locator
  readonly addressList: Locator
  readonly addressCreate: Locator
  readonly addressCreateModal: Locator
  readonly addressMessage: Locator
  readonly addressSubmit: Locator
  /** Order-level purchase history. */
  readonly purchaseHistory: Locator
  readonly purchaseSearch: Locator
  readonly purchaseStatusFilter: Locator
  readonly purchaseCards: Locator
  readonly purchaseEmpty: Locator
  readonly purchaseOrderTotal: Locator
  readonly purchaseDiscount: Locator
  readonly purchaseTracking: Locator
  readonly purchaseRefunds: Locator
  readonly purchaseNotice: Locator
  readonly purchaseHelp: Locator
  readonly purchaseCancellationLink: Locator
  /** Rate-change and offer-expiry alerts panel. */
  readonly alerts: Locator
  readonly alertsEmpty: Locator
  readonly alertsForm: Locator
  readonly alertThreshold: Locator
  readonly alertConsent: Locator
  readonly alertSubscribe: Locator
  readonly alertsStatus: Locator
  readonly alertRows: Locator
  readonly alertUnsubscribeButtons: Locator

  constructor(page: Page) {
    this.page = page
    this.root = page.getByTestId('profile-page')
    this.shell = page.locator('div.profile-page')
    this.name = page.getByTestId('profile-name')
    this.email = page.getByTestId('profile-email')
    this.role = page.getByTestId('profile-role')
    this.avatarImg = page.getByTestId('profile-avatar-img')
    this.avatarInitials = page.getByTestId('profile-avatar-initials')
    this.avatarEmpty = page.getByTestId('profile-avatar-empty')
    this.openChangePassword = page.getByTestId('open-change-password')
    this.changePasswordModal = page.getByTestId('change-password-modal')
    this.currentPassword = page.getByTestId('profile-current-password')
    this.currentPasswordToggle = page.getByTestId('profile-current-password-toggle')
    this.newPassword = page.getByTestId('profile-new-password')
    this.newPasswordToggle = page.getByTestId('profile-new-password-toggle')
    this.confirmPassword = page.getByTestId('profile-confirm-password')
    this.confirmPasswordToggle = page.getByTestId('profile-confirm-password-toggle')
    this.revokeOthers = page.getByTestId('profile-revoke-others')
    this.changePassword = page.getByTestId('profile-change-password')
    this.passwordChanged = page.getByTestId('profile-password-changed')
    this.error = page.getByTestId('profile-error')
    this.signOut = page.getByTestId('profile-sign-out')
    this.signOutAll = page.getByTestId('profile-sign-out-all')
    this.deleteAccount = page.getByTestId('profile-delete-account')
    this.deleteModal = page.getByTestId('delete-account-modal')
    this.deleteWarning = page.getByTestId('delete-account-warning')
    this.deleteConfirm = page.getByTestId('profile-delete-confirm')
    this.deleteConfirmHint = page.getByTestId('delete-account-confirm-hint')
    this.deletePassword = page.getByTestId('profile-delete-password')
    this.deleteSubmit = page.getByTestId('profile-delete-submit')
    this.deleteSpinner = page.getByTestId('delete-submit-spinner')
    this.deleteCodeHeading = page.getByTestId('delete-account-code-heading')
    this.deleteCodeInputs = page.getByTestId('profile-delete-code')
    this.deleteCode = this.deleteCodeInputs.first()
    this.deleteResend = page.getByTestId('delete-account-resend')
    this.deleteResendSent = page.getByTestId('delete-account-resend-sent')
    this.deleteMailTo = page.getByTestId('delete-account-mail-to')
    this.deleteCancel = page.getByTestId('delete-account-cancel')
    this.deleteError = page.getByTestId('profile-delete-error')
    this.openSetPassword = page.getByTestId('open-set-password')
    this.setPasswordHint = page.getByTestId('set-password-hint')
    this.addresses = page.getByTestId('profile-addresses')
    this.addressList = page.getByTestId('profile-address-list')
    this.addressCreate = page.getByTestId('profile-address-create').getByRole('button')
    this.addressCreateModal = page.getByTestId('profile-address-create-modal')
    this.addressMessage = this.addressCreateModal.getByTestId('profile-address-message')
    this.addressSubmit = this.addressCreateModal.locator('button[type="submit"]')
    this.purchaseHistory = page.getByTestId('profile-purchase-history')
    this.purchaseSearch = page.getByTestId('profile-purchase-search')
    this.purchaseStatusFilter = page.getByTestId('profile-purchase-status')
    this.purchaseCards = page.getByTestId('profile-purchase-card')
    this.purchaseEmpty = page.getByTestId('profile-purchase-empty')
    this.purchaseOrderTotal = page.getByTestId('profile-purchase-order-total')
    this.purchaseDiscount = page.getByTestId('profile-purchase-discount')
    this.purchaseTracking = page.getByTestId('profile-purchase-tracking')
    this.purchaseRefunds = page.getByTestId('profile-purchase-refunds')
    this.purchaseNotice = page.getByTestId('profile-purchase-notice')
    this.purchaseHelp = page.getByTestId('profile-purchase-help')
    this.purchaseCancellationLink = page.getByTestId('profile-purchase-cancellation-link')
    this.alerts = page.getByTestId('profile-alerts')
    this.alertsEmpty = page.getByTestId('alerts-empty')
    this.alertsForm = page.getByTestId('alerts-subscribe-form')
    this.alertThreshold = page.getByTestId('alert-threshold')
    this.alertConsent = page.getByTestId('alert-consent')
    this.alertSubscribe = page.getByTestId('alert-subscribe')
    this.alertsStatus = page.getByTestId('alerts-status')
    this.alertRows = page.locator('[data-testid^="alert-subscription-"]')
    this.alertUnsubscribeButtons = page.locator('button[data-testid^="alert-unsubscribe-"]')
  }

  async goto(path = '/profile'): Promise<void> {
    await this.page.goto(path)
  }

  /** One field inside the add-address modal. */
  addressField(name: string): Locator {
    return this.addressCreateModal.locator(`[name="${name}"]`)
  }

  /** Opens the add-address modal. */
  async openAddressCreate(): Promise<void> {
    await this.addressCreate.click()
    await this.addressCreateModal.waitFor({ state: 'visible' })
  }

  /** Closes the add-address modal with its close control. */
  async closeAddressCreate(): Promise<void> {
    await this.addressCreateModal.getByTestId('profile-address-create-modal-close').click()
    await this.addressCreateModal.waitFor({ state: 'hidden' })
  }

  /** Fills the add-address modal fields. Omitted fields stay as they are. */
  async fillNewAddress(fields: {
    label?: string
    fullName?: string
    phone?: string
    countryCode?: string
    postalCode?: string
    street?: string
    city?: string
  }): Promise<void> {
    if (fields.label !== undefined) await this.addressField('label').fill(fields.label)
    if (fields.fullName !== undefined) await this.addressField('fullName').fill(fields.fullName)
    if (fields.phone !== undefined) await this.addressField('phone').fill(fields.phone)
    if (fields.countryCode !== undefined) {
      await this.addressField('countryCode').selectOption(fields.countryCode)
    }
    if (fields.postalCode !== undefined) {
      await this.addressField('postalCode').fill(fields.postalCode)
    }
    if (fields.street !== undefined) await this.addressField('street').fill(fields.street)
    if (fields.city !== undefined) await this.addressField('city').fill(fields.city)
  }

  /** Fills the purchase history search box (it filters on each keystroke). */
  async searchPurchases(query: string): Promise<void> {
    await this.purchaseSearch.fill(query)
  }

  /** Submits a rate-change alert subscription with the given threshold. */
  async subscribeRateAlert(threshold: string): Promise<void> {
    await this.alertThreshold.fill(threshold)
    await this.alertConsent.check()
    await this.alertSubscribe.click()
  }

  /**
   * Delivers a whole code to one box in a single change event, the way a
   * clipboard paste or the OS one-time-code autofill does. keyboard.insertText
   * goes through the browser's own input handling, unlike fill(), which sets
   * the value directly and would not exercise the spread-across-boxes rules.
   */
  async insertDeleteCode(code: string, index = 0): Promise<void> {
    await this.deleteCodeInputs.nth(index).click()
    await this.page.keyboard.insertText(code)
  }
}
