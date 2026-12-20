import type { Metadata } from 'next'
import { LocaleShell } from './LocaleShell'
import { HomePage } from '@/views/HomePage'
import { pickHomeShopDesigns } from '@/features/home/shopTeaser'
import { getStorefrontDesigns } from '@/server/shop/products'
import { getShopPricing } from '@/server/shop/config'
import { he } from '@/i18n/he'

export const metadata: Metadata = {
  title: he.translation.meta.homeTitle,
  description: he.translation.meta.homeDescription,
}

/** Teaser products, prices and badges come from the live catalogue. */
export const dynamic = 'force-dynamic'

export default async function Page() {
  const designs = await getStorefrontDesigns()
  const pricing = getShopPricing()
  return (
    <LocaleShell>
      <HomePage
        shopDesigns={pickHomeShopDesigns(designs, 4)}
        shopUnitPrice={pricing?.unitPrice ?? null}
      />
    </LocaleShell>
  )
}
