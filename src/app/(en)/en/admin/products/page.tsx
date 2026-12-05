import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../../LocaleShell'
import { AdminProducts } from '@/features/shop/AdminProducts'
import type { AdminProductView } from '@/features/shop/adminProduct'
import { requireAdminSession } from '@/server/auth/admin'
import { getAdminProductDocs } from '@/server/shop/products'
import { ilsFromAgorot, saleEndInputValue } from '@/features/shop/pricing'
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
  const products: AdminProductView[] = docs.map((product) => ({
    slug: product.slug,
    name: product.name,
    colour: product.colour,
    theme: product.theme,
    badge: product.badge ?? null,
    featured: product.featured,
    active: product.active,
    gallery: [...product.gallery],
    description: { ...product.description },
    price:
      typeof product.priceAgorot === 'number' ? ilsFromAgorot(product.priceAgorot) : null,
    salePrice:
      typeof product.salePriceAgorot === 'number' ? ilsFromAgorot(product.salePriceAgorot) : null,
    saleEndsAt: saleEndInputValue(product.saleEndsAt) || null,
  }))

  return (
    <LocaleShell>
      <AdminProducts products={products} />
    </LocaleShell>
  )
}
