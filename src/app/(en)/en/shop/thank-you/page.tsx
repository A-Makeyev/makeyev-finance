import type { Metadata } from 'next'
import { LocaleShell } from '../../LocaleShell'
import { ShopThanks } from '@/features/shop/ShopThanks'
import { getPayPalConfig, getShopPricing } from '@/server/shop/config'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.shop.thankYou.metaTitle,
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
