'use client'

import { useSyncExternalStore } from 'react'

/**
 * The server-computed shop pricing (unit price, flat shipping and whether
 * PayPal is configured), published by the shop catalog provider so the navbar
 * bag drawer can read it. The shop pages are the only writers; every figure is
 * display-only, because the order endpoint recomputes the total server-side.
 *
 * A module store rather than React context: the navbar renders beside the page
 * content, not inside it. It starts null so the first client render matches the
 * server; the provider fills it in on mount.
 */
export interface ShopPricing {
  unitPrice: number | null
  shipping: number | null
  paypalReady: boolean
}

const EMPTY: ShopPricing = { unitPrice: null, shipping: null, paypalReady: false }

let pricing: ShopPricing = EMPTY
const listeners = new Set<() => void>()

export function setShopPricing(next: ShopPricing): void {
  if (
    pricing.unitPrice === next.unitPrice &&
    pricing.shipping === next.shipping &&
    pricing.paypalReady === next.paypalReady
  ) {
    return
  }
  pricing = next
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot(): ShopPricing {
  return pricing
}

export function useShopPricing(): ShopPricing {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
