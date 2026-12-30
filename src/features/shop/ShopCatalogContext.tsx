'use client'

import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import type { ShopDesign } from './product'
import type { ShopShippingRate } from './shipping'
import { setShopPricing } from './pricingStore'

/**
 * The active designs for the current shop page. The server reads the live
 * catalogue (database plus fallback) and passes it down, so a product added in
 * the admin panel appears without a deploy.
 *
 * The provider also publishes the catalogue, server pricing and PayPal
 * readiness to small module stores. The navbar and its bag drawer render
 * beside the page content rather than inside the provider, so they cannot read
 * this context. They need the designs to show cart lines and the pricing to
 * price them. Everything there is display-only: the order endpoint prices every
 * cart again.
 */
const EMPTY_DESIGNS: readonly ShopDesign[] = []
const EMPTY_SHIPPING_RATES: readonly ShopShippingRate[] = []

let catalogDesigns: readonly ShopDesign[] = EMPTY_DESIGNS
const catalogListeners = new Set<() => void>()

export function setShopCatalogDesigns(designs: readonly ShopDesign[]): void {
  if (catalogDesigns === designs) return
  catalogDesigns = designs
  for (const listener of catalogListeners) listener()
}

function subscribeCatalog(listener: () => void): () => void {
  catalogListeners.add(listener)
  return () => catalogListeners.delete(listener)
}

export function useShopCatalogDesigns(): readonly ShopDesign[] {
  return useSyncExternalStore(
    subscribeCatalog,
    () => catalogDesigns,
    () => EMPTY_DESIGNS,
  )
}

const ShopCatalogContext = createContext<readonly ShopDesign[] | null>(null)

export function ShopCatalogProvider({
  designs,
  unitPrice = null,
  shipping = null,
  shippingRates = EMPTY_SHIPPING_RATES,
  paypalReady = false,
  children,
}: {
  designs: readonly ShopDesign[]
  unitPrice?: number | null
  shipping?: number | null
  shippingRates?: readonly ShopShippingRate[]
  paypalReady?: boolean
  children: ReactNode
}) {
  useEffect(() => {
    setShopCatalogDesigns(designs)
  }, [designs])

  useEffect(() => {
    setShopPricing({ unitPrice, shipping, shippingRates, paypalReady })
  }, [unitPrice, shipping, shippingRates, paypalReady])

  return <ShopCatalogContext.Provider value={designs}>{children}</ShopCatalogContext.Provider>
}

export function useShopDesigns(): readonly ShopDesign[] {
  const contextDesigns = useContext(ShopCatalogContext)
  const publishedDesigns = useShopCatalogDesigns()
  return contextDesigns ?? publishedDesigns
}

export function useFindShopDesign(): (slug: string) => ShopDesign | null {
  const designs = useShopDesigns()
  return (slug) => designs.find((design) => design.slug === slug) ?? null
}
