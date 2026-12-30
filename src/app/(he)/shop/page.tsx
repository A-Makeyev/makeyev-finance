import { Suspense } from 'react'
import type { Metadata } from 'next'
import { LocaleShell } from '../LocaleShell'
import { ShopCatalogue } from '@/features/shop/ShopCatalogue'
import { ShopCatalogueSkeleton } from '@/features/shop/ShopCatalogueSkeleton'
import { ShopCatalogProvider } from '@/features/shop/ShopCatalogContext'
import { pickShopHeroPool } from '@/features/shop/product'
import { getStorefrontDesigns } from '@/server/shop/products'
import { getShopSoldUnitsByProduct } from '@/server/shop/repo'
import { getPayPalConfig, getShopPricing } from '@/server/shop/config'
import { getStorefrontStock } from '@/server/shop/stock'
import { listActiveShopShippingRates } from '@/server/shop/shipping'
import { he } from '@/i18n/he'

export const metadata: Metadata = {
  title: he.translation.shop.metaTitle,
  description: he.translation.shop.intro,
  alternates: {
    canonical: '/shop',
    languages: { he: '/shop', en: '/en/shop' },
  },
}

/** Price and credentials come from server env, so this page is not baked at build. */
export const dynamic = 'force-dynamic'

/**
 * The shopping page's data. It lives in its own async component so this page
 * can show the catalogue skeleton through a Suspense boundary it owns.
 *
 * The skeleton must not be a loading.tsx: a loading file inside /shop wraps
 * every shop route in a Suspense boundary, and a streamed route has already
 * committed to 200 before the page can answer 404 for an unknown product or
 * print theme. Scoping the boundary to this page keeps the skeleton without
 * costing those 404s.
 */
async function Catalogue() {
  const designs = await getStorefrontDesigns()
  // Chosen once on the server so the HTML and hydration show the same shirts.
  // The most bought design leads; if nothing has sold yet, the editorial
  // fallback picks instead, so the hero is never empty.
  const soldUnits = await getShopSoldUnitsByProduct().catch(() => ({}))
  const heroDesigns = pickShopHeroPool(designs, 5, Math.random, soldUnits)
  const pricing = getShopPricing()
  const shippingRates = await listActiveShopShippingRates().catch(() => [])
  // A stock read failure must not hide the catalogue; cards simply show no
  // stock state and checkout still re-checks it server-side. The read reports
  // a persistent outage once a minute instead of once per page view.
  const stock = await getStorefrontStock()
  return (
    <ShopCatalogProvider
      designs={designs}
      unitPrice={pricing?.unitPrice ?? null}
      shipping={pricing?.shipping ?? null}
      shippingRates={shippingRates}
      paypalReady={getPayPalConfig() !== null}
    >
      <ShopCatalogue
        designs={designs}
        stock={stock}
        unitPrice={pricing?.unitPrice ?? null}
        heroDesigns={heroDesigns}
      />
    </ShopCatalogProvider>
  )
}

export default function Page() {
  return (
    <LocaleShell>
      <Suspense fallback={<ShopCatalogueSkeleton />}>
        <Catalogue />
      </Suspense>
    </LocaleShell>
  )
}
