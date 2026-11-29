import type { Metadata } from 'next'
import { LocaleShell } from '../../LocaleShell'
import { ShopThanks } from '@/features/shop/ShopThanks'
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
  const pricing = getShopPricing()
  return (
    <LocaleShell>
      <ShopThanks
        paid={query.status === 'paid'}
        unitPrice={pricing?.unitPrice ?? null}
        shipping={pricing?.shipping ?? null}
        paypalReady={getPayPalConfig() !== null}
      />
    </LocaleShell>
  )
}
