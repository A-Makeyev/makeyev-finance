import type { Metadata } from 'next'
import { LocaleShell } from './LocaleShell'
import { HomePage } from '@/views/HomePage'
import { pickHomeShopDesigns } from '@/features/home/shopTeaser'
import { getStorefrontDesigns } from '@/server/shop/products'
import { getShopPricing } from '@/server/shop/config'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.meta.homeTitle,
  description: en.translation.meta.homeDescription,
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
