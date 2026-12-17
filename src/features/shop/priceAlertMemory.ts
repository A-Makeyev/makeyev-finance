export type RememberedPriceAlertStatus = 'pending' | 'active'

const STORAGE_KEY = 'shop_price_alert_status'
const TOKEN_KEY = 'shop_price_alert_unsubscribe_token'
const PROMPT_KEY = 'shop_price_alert_prompt_shown'

/** Subscription state this browser saw for price alerts, if any. */
export function readPriceAlertStatus(): RememberedPriceAlertStatus | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === 'pending' || value === 'active' ? value : null
  } catch {
    return null
  }
}

export function rememberPriceAlertStatus(status: RememberedPriceAlertStatus): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, status)
  } catch {
    // Private mode or full storage: the form still works for this visit.
  }
}

export function forgetPriceAlertStatus(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}

export function rememberPriceAlertUnsubscribeToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_KEY, token)
  } catch {
    // Private mode or full storage: signed-in buyers can still unsubscribe.
  }
}

export function readPriceAlertUnsubscribeToken(): string | null {
  try {
    const value = window.localStorage.getItem(TOKEN_KEY)
    return value && value.length > 0 ? value : null
  } catch {
    return null
  }
}

export function forgetPriceAlertUnsubscribeToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}

/** True once this browser has seen the wishlist price-alert prompt. */
export function hasSeenPriceAlertPrompt(): boolean {
  try {
    return window.localStorage.getItem(PROMPT_KEY) === '1'
  } catch {
    return false
  }
}

export function rememberPriceAlertPromptShown(): void {
  try {
    window.localStorage.setItem(PROMPT_KEY, '1')
  } catch {
    // Private mode or full storage: the prompt still opens on this visit.
  }
}
