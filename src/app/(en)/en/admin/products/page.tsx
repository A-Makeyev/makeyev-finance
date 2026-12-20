import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../../LocaleShell'
import { AdminProducts } from '@/features/shop/AdminProducts'
import type { AdminCouponOption, AdminProductView } from '@/features/shop/adminProduct'
import { requireAdminSession } from '@/server/auth/admin'
import { getAdminProductDocs, PRODUCT_TRASH_RETENTION_DAYS } from '@/server/shop/products'
import { ilsFromAgorot, resolveShopPrice, saleEndInputValue } from '@/features/shop/pricing'
import { getShopPricing } from '@/server/shop/config'
import { listShopDiscounts } from '@/server/shop/discounts'
import { getStockSnapshot } from '@/server/shop/stock'
import { getShopSoldUnitsByProduct } from '@/server/shop/repo'
import { getShopReviewSummaries } from '@/server/shop/reviews'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.shop.admin.products.metaTitle,
  robots: { index: false, follow: false },
}

/** Reads the request's session, so it is never prerendered at build time. */
export const dynamic = 'force-dynamic'

export default async function Page() {
  const access = await requireAdminSession()
  if (!access.ok) {
    redirect(access.reason === 'signed_out' ? '/en/login?next=/en/admin/products' : '/en/client')
  }

  const docs = await getAdminProductDocs().catch((error: unknown) => {
    console.error(
      `[shop] admin product list failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return []
  })
  const fallbackUnitPrice = getShopPricing()?.unitPrice ?? null
  const now = new Date()
  const products: AdminProductView[] = docs.map((product) => {
    const resolved = resolveShopPrice(
      fallbackUnitPrice,
      {
        priceAgorot: product.priceAgorot,
        salePriceAgorot: product.salePriceAgorot,
        saleEndsAt: product.saleEndsAt,
      },
      now,
    )
    const deletedAt = product.deletedAt instanceof Date ? product.deletedAt : null
    const trashDaysLeft = deletedAt
      ? Math.max(
          0,
          Math.ceil(
            (deletedAt.getTime() + PRODUCT_TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000 - now.getTime()) /
              (24 * 60 * 60 * 1000),
          ),
        )
      : null
    return {
      slug: product.slug,
      name: product.name,
      colour: product.colour,
      colourHex: product.colourHex ?? null,
      theme: product.theme,
      badge: product.badge ?? null,
      featured: product.featured,
      active: product.active,
      gallery: [...product.gallery],
      createdAt: product.createdAt instanceof Date ? product.createdAt.toISOString() : null,
      position: product.position,
      description: { ...product.description },
      price:
        typeof product.priceAgorot === 'number' ? ilsFromAgorot(product.priceAgorot) : null,
      salePrice:
        typeof product.salePriceAgorot === 'number' ? ilsFromAgorot(product.salePriceAgorot) : null,
      saleEndsAt: saleEndInputValue(product.saleEndsAt) || null,
      displayPrice: resolved?.unitPrice ?? null,
      compareAtPrice: resolved?.compareAtPrice ?? null,
      percentOff: resolved?.percentOff ?? null,
      deletedAt: deletedAt ? deletedAt.toISOString() : null,
      trashDaysLeft,
    }
  })

  const allDiscounts = await listShopDiscounts().catch(() => [])
  const activeCouponCount = allDiscounts.filter((discount) => discount.active).length
  const coupons: AdminCouponOption[] = allDiscounts.map((discount) => ({
    id: discount._id.toHexString(),
    code: discount.code,
    active: discount.active,
    productIds: Array.isArray(discount.productIds) ? [...discount.productIds] : null,
  }))
  const stock = await getStockSnapshot().catch((error: unknown) => {
    console.error(
      `[shop] admin stock lookup failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return null
  })
  // Buyer signals: units across paid orders and the published review average.
  const soldUnits = await getShopSoldUnitsByProduct().catch(() => ({}))
  const summaries = await getShopReviewSummaries(products.map((product) => product.slug)).catch(
    () => null,
  )
  const ratings = Object.fromEntries(
    summaries ? [...summaries].filter(([, summary]) => summary.count > 0) : [],
  )
  return (
    <LocaleShell>
      <AdminProducts
        products={products}
        activeCouponCount={activeCouponCount}
        coupons={coupons}
        stock={stock}
        soldUnits={soldUnits}
        ratings={ratings}
      />
    </LocaleShell>
  )
}
