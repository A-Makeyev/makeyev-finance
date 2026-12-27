export type RememberedMarketingStatus = 'pending' | 'active'

const STATUS_KEY = 'shop_marketing_status'
const TOKEN_KEY = 'shop_marketing_unsubscribe_token'

/** Marketing consent state this browser saw, if any. */
export function readMarketingStatus(): RememberedMarketingStatus | null {
  try {
    const value = window.localStorage.getItem(STATUS_KEY)
    return value === 'pending' || value === 'active' ? value : null
  } catch {
    return null
  }
}

export function rememberMarketingStatus(status: RememberedMarketingStatus): void {
  try {
    window.localStorage.setItem(STATUS_KEY, status)
  } catch {
    // Private mode or full storage: the form still works for this visit.
  }
}

export function forgetMarketingStatus(): void {
  try {
    window.localStorage.removeItem(STATUS_KEY)
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}

export function rememberMarketingUnsubscribeToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_KEY, token)
  } catch {
    // Private mode or full storage: the withdrawal links in the mail still work.
  }
}

export function readMarketingUnsubscribeToken(): string | null {
  try {
    const value = window.localStorage.getItem(TOKEN_KEY)
    return value && value.length > 0 ? value : null
  } catch {
    return null
  }
}

export function forgetMarketingUnsubscribeToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}
