import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../../LocaleShell'
import { AdminShipping } from '@/features/shop/AdminShipping'
import type { AdminShippingRateView } from '@/features/shop/shippingAdmin'
import { ilsFromAgorot } from '@/features/shop/pricing'
import { requireAdminSession } from '@/server/auth/admin'
import { listShopShippingRates } from '@/server/shop/shipping'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.shop.admin.shipping.metaTitle,
  robots: { index: false, follow: false },
}

/** Reads the request's session, so it is never prerendered at build time. */
export const dynamic = 'force-dynamic'

export default async function Page() {
  const access = await requireAdminSession()
  if (!access.ok) {
    redirect(access.reason === 'signed_out' ? '/en/login?next=/en/admin/shipping' : '/en/client')
  }

  const docs = await listShopShippingRates().catch((error: unknown) => {
    console.error(
      `[shop] admin shipping rate list failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return []
  })
  const rates: AdminShippingRateView[] = docs.map((doc) => ({
    id: doc._id.toHexString(),
    countryCode: doc.countryCode,
    rate: ilsFromAgorot(doc.rateAgorot),
    active: doc.active,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  }))

  return (
    <LocaleShell>
      <AdminShipping rates={rates} />
    </LocaleShell>
  )
}
