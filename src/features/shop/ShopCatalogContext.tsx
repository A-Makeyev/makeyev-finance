'use client'

import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { SHOP_DESIGNS, type ShopDesign } from './product'
import { setShopPricing } from './pricingStore'

/**
 * The active designs for the current shop page. The server reads the live
 * catalogue (database plus fallback) and passes it down, so a product added in
 * the admin panel appears without a deploy.
 *
 * The provider also publishes the server pricing and PayPal readiness to the
 * small module store the navbar drawer reads. It is display-only: the order
 * endpoint prices every cart again.
 */
const ShopCatalogContext = createContext<readonly ShopDesign[]>(SHOP_DESIGNS)

export function ShopCatalogProvider({
  designs,
  unitPrice = null,
  shipping = null,
  paypalReady = false,
  children,
}: {
  designs: readonly ShopDesign[]
  unitPrice?: number | null
  shipping?: number | null
  paypalReady?: boolean
  children: ReactNode
}) {
  useEffect(() => {
    setShopPricing({ unitPrice, shipping, paypalReady })
  }, [unitPrice, shipping, paypalReady])

  return <ShopCatalogContext.Provider value={designs}>{children}</ShopCatalogContext.Provider>
}

export function useShopDesigns(): readonly ShopDesign[] {
  return useContext(ShopCatalogContext)
}

export function useFindShopDesign(): (slug: string) => ShopDesign | null {
  const designs = useShopDesigns()
  return (slug) => designs.find((design) => design.slug === slug) ?? null
}
