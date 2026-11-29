import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { LocaleShell } from '../../../LocaleShell'
import { ShopProduct } from '@/features/shop/ShopProduct'
import { findShopDesign } from '@/features/shop/product'
import { getPayPalConfig, getShopPricing } from '@/server/shop/config'
import { getStockSnapshot } from '@/server/shop/stock'
import { he } from '@/i18n/he'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const design = findShopDesign(slug)
  if (!design) return {}
  return {
    title: `${design.name} | Makeyev Finance`,
    description: he.translation.shop.productDescription.replace('{{design}}', design.name),
    alternates: {
      canonical: `/shop/products/${design.slug}`,
      languages: {
        he: `/shop/products/${design.slug}`,
        en: `/en/shop/products/${design.slug}`,
      },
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
  const design = findShopDesign(slug)
  if (!design) notFound()
  const query = await searchParams
  const pricing = getShopPricing()
  // A database failure closes checkout instead of showing made-up stock.
  let stock = null
  try {
    stock = await getStockSnapshot()
  } catch (error) {
    console.error(
      `[shop] stock lookup failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    )
  }

  return (
    <LocaleShell>
      <ShopProduct
        design={design}
        unitPrice={pricing?.unitPrice ?? null}
        shipping={pricing?.shipping ?? null}
        stock={stock}
        paypalReady={getPayPalConfig() !== null}
        canceled={query.canceled === '1'}
      />
    </LocaleShell>
  )
}
