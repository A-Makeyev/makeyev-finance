import type { Metadata } from 'next'
import { LocaleShell } from '../LocaleShell'
import { ShopCatalogue } from '@/features/shop/ShopCatalogue'
import { ShopCatalogProvider } from '@/features/shop/ShopCatalogContext'
import { pickShopHeroPool } from '@/features/shop/product'
import { getStorefrontDesigns } from '@/server/shop/products'
import { getPayPalConfig, getShopPricing } from '@/server/shop/config'
import { getStockSnapshot } from '@/server/shop/stock'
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
export default async function Page() {
  const designs = await getStorefrontDesigns()
  // Chosen once on the server so the HTML and hydration show the same shirts.
  const heroDesigns = pickShopHeroPool(designs, 5)
  const pricing = getShopPricing()
  // A stock read failure must not hide the catalogue; cards simply show no
  // stock state and checkout still re-checks it server-side.
  const stock = await getStockSnapshot().catch((error: unknown) => {
    console.error(
      `[shop] catalogue stock lookup failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return null
  })
  return (
    <LocaleShell>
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
    </LocaleShell>
  )
}
