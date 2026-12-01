'use client'

import type { ShopAnalyticsEvent } from '@/server/shop/analytics'

/**
 * Fire-and-forget shop analytics. Never blocks or changes a purchase: a failed
 * request is swallowed, and the endpoint only counts aggregate events.
 */
export function trackShopEvent(
  event: ShopAnalyticsEvent,
  productId?: string,
): void {
  if (typeof window === 'undefined') return
  try {
    void fetch('/api/shop/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(productId ? { event, productId } : { event }),
      keepalive: true,
    }).catch(() => undefined)
  } catch {
    // Analytics must never break the page.
  }
}
