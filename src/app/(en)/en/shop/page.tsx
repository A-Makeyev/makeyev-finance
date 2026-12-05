import type { Metadata } from 'next'
import { LocaleShell } from '../LocaleShell'
import { ShopCatalogue } from '@/features/shop/ShopCatalogue'
import { ShopCatalogProvider } from '@/features/shop/ShopCatalogContext'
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
export default async function Page() {
  const designs = await getStorefrontDesigns()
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
        />
      </ShopCatalogProvider>
    </LocaleShell>
  )
}
