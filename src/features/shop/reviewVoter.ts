const STORAGE_KEY = 'shop_review_voter_id'
const PATTERN = /^[A-Za-z0-9-]{8,64}$/

/** A stable anonymous id for review votes, kept in this browser. */
export function getReviewVoterId(): string {
  if (typeof window === 'undefined') return ''
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY)
    if (existing && PATTERN.test(existing)) return existing
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `anon-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
    const value = PATTERN.test(created) ? created : created.slice(0, 64)
    window.localStorage.setItem(STORAGE_KEY, value)
    return value
  } catch {
    return ''
  }
}
