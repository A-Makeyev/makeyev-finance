import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { LocaleShell } from '../../../LocaleShell'
import { ShopCatalogue } from '@/features/shop/ShopCatalogue'
import { ShopCatalogProvider } from '@/features/shop/ShopCatalogContext'
import { getStorefrontDesigns } from '@/server/shop/products'
import { isBuiltInShopTheme, type BuiltInShopTheme } from '@/features/shop/product'
import { getPayPalConfig, getShopPricing } from '@/server/shop/config'
import { getStorefrontStock } from '@/server/shop/stock'
import { listActiveShopShippingRates } from '@/server/shop/shipping'
import { he } from '@/i18n/he'

export const dynamic = 'force-dynamic'

function themeCopy(theme: BuiltInShopTheme) {
  return he.translation.shop.themePages[theme]
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ theme: string }>
}): Promise<Metadata> {
  const { theme } = await params
  if (!isBuiltInShopTheme(theme)) return {}
  const copy = themeCopy(theme)
  return {
    title: copy.metaTitle,
    description: copy.metaDescription,
    alternates: {
      canonical: `/shop/themes/${theme}`,
      languages: {
        he: `/shop/themes/${theme}`,
        en: `/en/shop/themes/${theme}`,
      },
    },
    openGraph: {
      title: copy.metaTitle,
      description: copy.metaDescription,
      type: 'website',
      locale: 'he_IL',
      url: `/shop/themes/${theme}`,
    },
  }
}

/** A crawlable curated page per print theme, reusing the catalogue filters. */
export default async function Page({ params }: { params: Promise<{ theme: string }> }) {
  const { theme } = await params
  if (!isBuiltInShopTheme(theme)) notFound()
  const designs = await getStorefrontDesigns()
  const pricing = getShopPricing()
  const shippingRates = await listActiveShopShippingRates().catch(() => [])
  // A database failure leaves the page browsable but closes checkout.
  const stock = await getStorefrontStock()

  return (
    <LocaleShell>
      <ShopCatalogProvider
        designs={designs}
        unitPrice={pricing?.unitPrice ?? null}
        shipping={pricing?.shipping ?? null}
        shippingRates={shippingRates}
        paypalReady={getPayPalConfig() !== null}
      >
        <ShopCatalogue
          designs={designs}
          lockedTheme={theme}
          stock={stock}
          unitPrice={pricing?.unitPrice ?? null}
        />
      </ShopCatalogProvider>
    </LocaleShell>
  )
}
