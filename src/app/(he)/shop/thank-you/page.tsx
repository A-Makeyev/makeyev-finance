import type { Metadata } from 'next'
import { LocaleShell } from '../../LocaleShell'
import { ShopThanks } from '@/features/shop/ShopThanks'
import { ShopCatalogProvider } from '@/features/shop/ShopCatalogContext'
import { getStorefrontDesigns } from '@/server/shop/products'
import { getPayPalConfig, getShopPricing } from '@/server/shop/config'
import { he } from '@/i18n/he'

export const metadata: Metadata = {
  title: he.translation.shop.thankYou.metaTitle,
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>
}) {
  const query = await searchParams
  const designs = await getStorefrontDesigns()
  const pricing = getShopPricing()
  return (
    <LocaleShell>
      <ShopCatalogProvider
        designs={designs}
        unitPrice={pricing?.unitPrice ?? null}
        shipping={pricing?.shipping ?? null}
        paypalReady={getPayPalConfig() !== null}
      >
        <ShopThanks
          paid={query.status === 'paid'}
        />
      </ShopCatalogProvider>
    </LocaleShell>
  )
}
