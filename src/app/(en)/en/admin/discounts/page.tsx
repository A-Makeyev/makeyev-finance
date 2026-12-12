import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../../LocaleShell'
import { AdminDiscounts } from '@/features/shop/AdminDiscounts'
import type { AdminDiscountView } from '@/features/shop/adminDiscount'
import { ilsFromAgorot, saleEndInputValue } from '@/features/shop/pricing'
import { requireAdminSession } from '@/server/auth/admin'
import { listShopDiscounts } from '@/server/shop/discounts'
import { getAdminProductDocs } from '@/server/shop/products'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.shop.admin.discounts.metaTitle,
  robots: { index: false, follow: false },
}

/** Reads the request's session, so it is never prerendered at build time. */
export const dynamic = 'force-dynamic'

export default async function Page() {
  const access = await requireAdminSession()
  if (!access.ok) {
    redirect(access.reason === 'signed_out' ? '/en/login?next=/en/admin/discounts' : '/en/client')
  }

  const docs = await listShopDiscounts().catch((error: unknown) => {
    console.error(
      `[shop] admin discount list failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return []
  })
  const discounts: AdminDiscountView[] = docs.map((doc) => ({
    id: doc._id.toHexString(),
    code: doc.code,
    kind: doc.kind,
    value: doc.kind === 'fixed' ? ilsFromAgorot(doc.value) : doc.value,
    minSubtotal: doc.minSubtotalAgorot > 0 ? ilsFromAgorot(doc.minSubtotalAgorot) : null,
    productIds: Array.isArray(doc.productIds) ? [...doc.productIds] : null,
    startsAt: saleEndInputValue(doc.startsAt),
    endsAt: saleEndInputValue(doc.endsAt),
    maxRedemptions: doc.maxRedemptions,
    perUserLimit: doc.perUserLimit,
    active: doc.active,
    redeemedCount: doc.redeemedCount ?? 0,
    createdAt: doc.createdAt.toISOString(),
  }))

  const products = (await getAdminProductDocs().catch(() => [])).map((product) => ({
    slug: product.slug,
    name: product.name,
    active: product.active,
  }))

  return (
    <LocaleShell>
      <AdminDiscounts discounts={discounts} products={products} />
    </LocaleShell>
  )
}
