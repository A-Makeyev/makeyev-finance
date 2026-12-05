import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { LocaleShell } from '../../../LocaleShell'
import { ShopCatalogue } from '@/features/shop/ShopCatalogue'
import { ShopCatalogProvider } from '@/features/shop/ShopCatalogContext'
import { getStorefrontDesigns } from '@/server/shop/products'
import { isShopTheme, type ShopTheme } from '@/features/shop/product'
import { getPayPalConfig, getShopPricing } from '@/server/shop/config'
import { getStockSnapshot } from '@/server/shop/stock'
import { en } from '@/i18n/en'

export const dynamic = 'force-dynamic'

function themeCopy(theme: ShopTheme) {
  return en.translation.shop.themePages[theme]
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ theme: string }>
}): Promise<Metadata> {
  const { theme } = await params
  if (!isShopTheme(theme)) return {}
  const copy = themeCopy(theme)
  return {
    title: copy.metaTitle,
    description: copy.metaDescription,
    alternates: {
      canonical: `/en/shop/themes/${theme}`,
      languages: {
        he: `/shop/themes/${theme}`,
        en: `/en/shop/themes/${theme}`,
      },
    },
    openGraph: {
      title: copy.metaTitle,
      description: copy.metaDescription,
      type: 'website',
      locale: 'en_GB',
      url: `/en/shop/themes/${theme}`,
    },
  }
}

/** English mirror of the curated theme landing pages. */
export default async function Page({ params }: { params: Promise<{ theme: string }> }) {
  const { theme } = await params
  if (!isShopTheme(theme)) notFound()
  const designs = await getStorefrontDesigns()
  const pricing = getShopPricing()
  const stock = await getStockSnapshot().catch((error: unknown) => {
    console.error(
      `[shop] theme stock lookup failed: ${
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
          lockedTheme={theme}
          stock={stock}
          unitPrice={pricing?.unitPrice ?? null}
        />
      </ShopCatalogProvider>
    </LocaleShell>
  )
}
