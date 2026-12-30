import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { LocaleShell } from '../../../LocaleShell'
import { ShopProduct } from '@/features/shop/ShopProduct'
import { ShopCatalogProvider } from '@/features/shop/ShopCatalogContext'
import { SHOP_SIZES } from '@/features/shop/product'
import { getStorefrontDesign, getStorefrontDesigns } from '@/server/shop/products'
import {
  shopBreadcrumbJsonLd,
  shopProductJsonLd,
} from '@/features/shop/structuredData'
import { siteOrigin } from '@/config/siteUrl'
import { getPayPalConfig, getShopPricing } from '@/server/shop/config'
import { getStockSnapshot } from '@/server/shop/stock'
import { listActiveShopShippingRates } from '@/server/shop/shipping'
import { he } from '@/i18n/he'
import { shopDesignDescription } from '@/i18n/shopCopy'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const design = await getStorefrontDesign(slug)
  if (!design) return {}
  const description = design.description?.he || shopDesignDescription('he', design.slug)
  return {
    title: design.name,
    description,
    alternates: {
      canonical: `/shop/products/${design.slug}`,
      languages: {
        he: `/shop/products/${design.slug}`,
        en: `/en/shop/products/${design.slug}`,
      },
    },
    openGraph: {
      title: design.name,
      description,
      type: 'website',
      locale: 'he_IL',
      url: `/shop/products/${design.slug}`,
      images: [{ url: design.gallery[0], width: 1200, height: 1200, alt: design.name }],
    },
  }
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ canceled?: string | string[] }>
}) {
  const { slug } = await params
  const designs = await getStorefrontDesigns()
  const design = designs.find((item) => item.slug === slug)
  if (!design) notFound()
  const query = await searchParams
  const pricing = getShopPricing()
  const shippingRates = await listActiveShopShippingRates().catch(() => [])
  // A database failure closes checkout instead of showing made-up stock.
  let stock = null
  try {
    stock = await getStockSnapshot()
  } catch (error) {
    console.error(
      `[shop] stock lookup failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    )
  }

  const origin = siteOrigin()
  const description = design.description?.he || shopDesignDescription('he', design.slug)
  const totalStock =
    stock === null ? null : SHOP_SIZES.reduce((sum, size) => sum + stock[size], 0)
  const structuredData = [
    shopBreadcrumbJsonLd({
      design,
      shopName: he.translation.shop.catalogueHeading,
      origin,
      locale: 'he',
    }),
    shopProductJsonLd({
      design,
      description,
      origin,
      locale: 'he',
      offer:
        (design.unitPrice ?? pricing?.unitPrice) !== undefined && totalStock !== null
          ? {
              price: (design.unitPrice ?? pricing?.unitPrice) as number,
              currency: 'ILS',
              inStock: totalStock > 0,
            }
          : null,
    }),
  ]

  return (
    <LocaleShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <ShopCatalogProvider
        designs={designs}
        unitPrice={pricing?.unitPrice ?? null}
        shipping={pricing?.shipping ?? null}
        shippingRates={shippingRates}
        paypalReady={getPayPalConfig() !== null}
      >
        <ShopProduct
          design={design}
          unitPrice={pricing?.unitPrice ?? null}
          shipping={pricing?.shipping ?? null}
          stock={stock}
          paypalReady={getPayPalConfig() !== null}
          canceled={query.canceled === '1'}
        />
      </ShopCatalogProvider>
    </LocaleShell>
  )
}
