import { Suspense } from 'react'
import type { Metadata } from 'next'
import { LocaleShell } from '../LocaleShell'
import { ShopCatalogue } from '@/features/shop/ShopCatalogue'
import { ShopCatalogueSkeleton } from '@/features/shop/ShopCatalogueSkeleton'
import { ShopCatalogProvider } from '@/features/shop/ShopCatalogContext'
import { pickShopHeroPool } from '@/features/shop/product'
import { getStorefrontDesigns } from '@/server/shop/products'
import { getPayPalConfig, getShopPricing } from '@/server/shop/config'
import { getStockSnapshot } from '@/server/shop/stock'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.shop.metaTitle,
  description: en.translation.shop.intro,
  alternates: {
    canonical: '/en/shop',
    languages: { he: '/shop', en: '/en/shop' },
  },
}

/** Price and credentials come from server env, so this page is not baked at build. */
export const dynamic = 'force-dynamic'

/**
 * Same split as the Hebrew catalogue page: the skeleton is a Suspense boundary
 * owned by this page rather than a loading.tsx, because a loading file under
 * /shop would wrap every shop route and fix a streamed 404 at 200.
 */
async function Catalogue() {
  const designs = await getStorefrontDesigns()
  // Chosen once on the server so the HTML and hydration show the same shirts.
  const heroDesigns = pickShopHeroPool(designs, 5)
  const pricing = getShopPricing()
  const stock = await getStockSnapshot().catch((error: unknown) => {
    console.error(
      `[shop] catalogue stock lookup failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return null
  })
  return (
    <ShopCatalogProvider
      designs={designs}
      unitPrice={pricing?.unitPrice ?? null}
      shipping={pricing?.shipping ?? null}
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
