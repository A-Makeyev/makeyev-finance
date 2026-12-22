import { expect, type Locator, type Page } from '@playwright/test'
import { RESEND_COOLDOWN_MS } from '../../src/lib/timings'

/**
 * Page object for the auth surfaces: the login/register page, the navbar
 * account control, and the gated area body. Selectors live here, never inline
 * in a spec, so a markup change is one fix.
 */
export class AuthPage {
  readonly page: Page
  readonly navbar: Locator
  readonly heading: Locator
  readonly signInTab: Locator
  readonly signUpTab: Locator
  readonly name: Locator
  readonly email: Locator
  readonly password: Locator
  readonly passwordToggle: Locator
  readonly confirmPassword: Locator
  readonly confirmPasswordToggle: Locator
  readonly submit: Locator
  readonly submitSpinner: Locator
  readonly error: Locator
  /** Raw OAuth callback code, shown only when the app has no copy for it. */
  readonly socialErrorCode: Locator
  readonly notice: Locator
  readonly verifyPanel: Locator
  readonly verifyHeading: Locator
  readonly verifyEmail: Locator
  readonly resend: Locator
  readonly resendSent: Locator
  readonly backToSignIn: Locator
  readonly forgot: Locator

  readonly forgotPanel: Locator
  readonly forgotEmail: Locator
  readonly sendCode: Locator
  readonly resetPanel: Locator
  readonly resetHint: Locator
  /** The four square code inputs (same testid on each; index = position). */
  readonly resetCodeInputs: Locator
  readonly resetCode: Locator
  readonly resetNewPassword: Locator
  readonly resetConfirmPassword: Locator
  readonly resetSubmit: Locator
  readonly resetVerify: Locator
  /** Re-sends the reset code while the code step is up (a lost/expired mail). */
  readonly resetResend: Locator
  readonly resetResendSent: Locator
  /** Replaces the re-send action once the flow's re-send ceiling is reached. */
  readonly resetResendExhausted: Locator
  readonly resetDone: Locator
  readonly footer: Locator
  /** The full-bleed sign-in surface itself (not the shell's <main>). */
  readonly surface: Locator
  readonly navLogin: Locator
  readonly navAccount: Locator
  readonly navAvatar: Locator
  readonly navAvatarImg: Locator
  /** Initials fallback circle (no provider photo): e.g. "A" for "Anatoly (Admin)". */
  readonly navAvatarInitials: Locator
  readonly navAvatarEmpty: Locator
  readonly navAccountMenu: Locator
  readonly navAccountTheme: Locator
  readonly navAccountSignin: Locator
  readonly navAccountProfile: Locator
  readonly navAccountSignout: Locator
  readonly socialButtons: Locator
  readonly socialGoogle: Locator
  readonly orEmail: Locator
  readonly gatedTitle: Locator
  readonly gatedSession: Locator
  readonly gatedSignOut: Locator

  constructor(page: Page) {
    this.page = page
    this.navbar = page.getByTestId('navbar')
    this.heading = page.getByRole('heading', { level: 1 })
    this.signInTab = page.getByTestId('auth-tab-signin')
    this.signUpTab = page.getByTestId('auth-tab-signup')
    this.name = page.getByTestId('auth-name')
    this.email = page.getByTestId('auth-email')
    this.password = page.getByTestId('auth-password')
    this.passwordToggle = page.getByTestId('auth-password-toggle')
    this.confirmPassword = page.getByTestId('auth-confirm-password')
    this.confirmPasswordToggle = page.getByTestId('auth-confirm-password-toggle')
    this.submit = page.getByTestId('auth-submit')
    this.submitSpinner = page.getByTestId('auth-submit-spinner')
    this.error = page.getByTestId('auth-error')
    this.socialErrorCode = page.getByTestId('auth-social-error-code')
    this.notice = page.getByTestId('auth-notice')
    this.verifyPanel = page.getByTestId('auth-verify-panel')
    this.verifyHeading = page.getByTestId('auth-verify-heading')
    this.verifyEmail = page.getByTestId('auth-verify-email')
    this.resend = page.getByTestId('auth-resend')
    this.resendSent = page.getByTestId('auth-resend-sent')
    this.backToSignIn = page.getByTestId('auth-back-to-signin')
    this.forgot = page.getByTestId('auth-forgot')

    this.forgotPanel = page.getByTestId('auth-forgot-panel')
    this.forgotEmail = this.forgotPanel.getByTestId('auth-email')
    this.sendCode = page.getByTestId('auth-send-code')
    this.resetPanel = page.getByTestId('auth-reset-panel')
    this.resetHint = page.getByTestId('auth-reset-hint')
    this.resetCodeInputs = page.getByTestId('auth-otp')
    this.resetCode = this.resetCodeInputs.first()
    this.resetNewPassword = page.getByTestId('auth-new-password')
    this.resetConfirmPassword = page.getByTestId('auth-confirm-password')
    this.resetSubmit = page.getByTestId('auth-reset-submit')
    this.resetVerify = page.getByTestId('auth-reset-verify')
    this.resetResend = page.getByTestId('auth-reset-resend')
    this.resetResendSent = page.getByTestId('auth-reset-resend-sent')
    this.resetResendExhausted = page.getByTestId('auth-reset-resend-exhausted')
    this.resetDone = page.getByTestId('auth-reset-done')
    this.footer = page.locator('footer.footer')
    this.surface = page.getByTestId('auth-page')
    this.navLogin = page.getByTestId('nav-login')
    this.navAccount = page.getByTestId('nav-account')
    this.navAvatar = page.getByTestId('nav-avatar')
    this.navAvatarImg = page.getByTestId('nav-avatar-img')
    this.navAvatarInitials = page.locator('[data-testid="nav-avatar"] .nav-avatar-fallback')
    this.navAvatarEmpty = page.getByTestId('nav-avatar-empty')
    this.navAccountMenu = page.getByTestId('nav-account-menu')
    this.navAccountTheme = page.getByTestId('nav-account-theme')
    this.navAccountSignin = page.getByTestId('nav-account-signin')
    this.navAccountProfile = page.getByTestId('nav-account-profile')
    this.navAccountSignout = page.getByTestId('nav-account-signout')
    this.socialButtons = page.getByTestId('auth-social-buttons')
    this.socialGoogle = page.getByTestId('auth-social-google')
    this.orEmail = page.getByTestId('auth-or-email')
    this.gatedTitle = page.getByTestId('gated-title')
    this.gatedSession = page.getByTestId('gated-session')
    this.gatedSignOut = page.getByTestId('gated-sign-out')
  }

  /** Height and backdrop of the sign-in surface, read in the browser. */
  async surfaceMetrics(): Promise<{ height: number; backdrop: string }> {
    return (await this.page.evaluate(`(() => {
      const node = document.querySelector('[data-testid="auth-page"]')
      const box = node.getBoundingClientRect()
      return { height: Math.round(box.height), backdrop: getComputedStyle(node).backgroundImage }
    })()`)) as { height: number; backdrop: string }
  }

  /**
   * Navigates, then waits for React to attach.
   *
   * The waiting is not optional: the server HTML renders every control already,
   * so a click can land on a button whose onClick does not exist yet and
   * silently do NOTHING - the tab never switches, the panel never opens, and
   * the failure reads like a broken feature. It bites hardest when the suite
   * runs as a whole, because the dev server is busier and hydration lands later.
   */
  async goto(path = '/login'): Promise<void> {
    await this.page.goto(path)
    await this.waitForHydration()
  }

  async switchToSignUp(): Promise<void> {
    await this.waitForHydration()
    await this.signUpTab.click()
    await expect(this.name).toBeVisible()
  }

  async switchToSignIn(): Promise<void> {
    await this.waitForHydration()
    await this.signInTab.click()
    await expect(this.name).toHaveCount(0)
  }

  async signUp(name: string, email: string, password: string): Promise<void> {
    await this.name.fill(name)
    await this.email.fill(email)
    await this.password.fill(password)
    await this.confirmPassword.fill(password)
    await this.submit.click()
  }

  /**
   * The computed text-align of a field, read as a string expression because
   * the e2e tsconfig has no DOM lib. Asserts what the reader actually sees:
   * which edge their typed text starts from.
   */
  async textAlignOf(locator: Locator): Promise<string> {
    const testId = await locator.getAttribute('data-testid')
    return this.page.evaluate(
      `(() => getComputedStyle(document.querySelector('[data-testid="${testId}"]')).textAlign)()`,
    )
  }

  async signIn(email: string, password: string): Promise<void> {
    await this.waitForHydration()
    await this.email.fill(email)
    await this.password.fill(password)
    await this.submit.click()
  }

  /** Steps of the password-reset flow, all inside the single login card. */
  async openReset(): Promise<void> {
    await this.waitForHydration()
    await this.forgot.click()
    await expect(this.forgotPanel).toBeVisible()
  }

  /**
   * Waits until React has attached to the server HTML (SiteChrome sets
   * data-hydrated on <html> once its mount effect runs). A click on SSR-only
   * markup silently does nothing, so any step that depends on a handler must
   * come after this.
   */
  async waitForHydration(): Promise<void> {
    await expect(this.page.locator('html')).toHaveAttribute('data-hydrated', 'true')
  }

  async requestResetCode(email: string): Promise<void> {
    await this.forgotEmail.fill(email)
    await this.sendCode.click()
    await expect(this.resetPanel).toBeVisible()
  }

  /**
   * Delivers a whole code to one box in a single change event, the way a
   * clipboard paste or the OS one-time-code autofill does. keyboard.insertText
   * goes through the browser's own input handling (so the box's constraints
   * apply), unlike fill(), which sets the value directly.
   */
  async insertResetCode(code: string, index = 0): Promise<void> {
    await this.resetCodeInputs.nth(index).click()
    await this.page.keyboard.insertText(code)
  }

  /**
   * Runs out the re-send cooldown on the virtual clock, so a spec can reach
   * the unlocked state in milliseconds instead of sleeping RESEND_COOLDOWN_MS
   * of real time. Installs the clock first if the page has not done it yet:
   * the countdown reads Date.now(), which only moves on the faked clock once
   * the clock is installed before navigation.
   */
  async waitOutResendCooldown(): Promise<void> {
    await expect(this.resetResend).toBeDisabled()
    await this.page.clock.fastForward(RESEND_COOLDOWN_MS)
    await expect(this.resetResend).toBeEnabled()
  }

  /**
   * Asks for a fresh code from the code step, waiting out the cooldown first
   * (the action is locked right after any send). The typed boxes are cleared
   * by the component (a re-sent code invalidates the old one), so this asserts
   * the confirmation rather than the clearing.
   */
  async resendResetCode(): Promise<void> {
    await this.waitOutResendCooldown()
    await this.resetResend.click()
    await expect(this.resetResendSent).toBeVisible()
  }

  /**
   * Stage 1: type the code across the four boxes and press verify, which is
   * what swaps them for the password fields.
   */
  async verifyResetCode(code: string): Promise<void> {
    const digits = code.replace(/\D/g, '').slice(0, 4).split('')
    for (const [index, digit] of digits.entries()) {
      await this.resetCodeInputs.nth(index).fill(digit)
    }
    await this.resetVerify.click()
  }

  async submitResetCode(code: string, newPassword: string): Promise<void> {
    // Type the code across the four square inputs the way a user does: a
    // digit per box (typing into the group auto-advances, so a straight
    // pressSequentially on the first box also lands; fill per box is the
    // deterministic path a paste would end in).
    await this.verifyResetCode(code)
    await this.resetNewPassword.fill(newPassword)
    await this.resetConfirmPassword.fill(newPassword)
    await this.resetSubmit.click()
  }

  /**
   * The forgot-password link's edges against the email field's, in CSS pixels:
   * which edge of the card it sits flush with. Measured rather than read off a
   * dir attribute, so it catches a layout that does not actually mirror.
   */
  async forgotLinkAlignment(): Promise<{
    forgotLeft: number
    forgotRight: number
    fieldLeft: number
    fieldRight: number
  }> {
    const measure = async (locator: Locator) => {
      const box = await locator.boundingBox()
      const left = box?.x ?? 0
      return { left, right: left + (box?.width ?? 0) }
    }
    const forgot = await measure(this.forgot)
    const field = await measure(this.email)
    return {
      forgotLeft: forgot.left,
      forgotRight: forgot.right,
      fieldLeft: field.left,
      fieldRight: field.right,
    }
  }

  /** Opens the signed-in account menu (hover, as a desktop user would). */
  async openAccountMenu(): Promise<void> {
    await this.navAvatar.hover()
    await expect(this.navAccountMenu).toBeVisible()
  }
}
