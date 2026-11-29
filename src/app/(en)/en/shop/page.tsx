import type { Metadata } from 'next'
import { LocaleShell } from '../LocaleShell'
import { ShopCatalogue } from '@/features/shop/ShopCatalogue'
import { getPayPalConfig, getShopPricing } from '@/server/shop/config'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.shop.metaTitle,
  description: en.translation.shop.intro,
  alternates: {
    canonical: '/en/shop',
    languages: { he: '/shop', en: '/en/shop' },
  },
}

/** Price and credentials come from server env, so this page is not baked at build. */
export const dynamic = 'force-dynamic'
export default function Page() {
  const pricing = getShopPricing()
  return (
    <LocaleShell>
      <ShopCatalogue
        unitPrice={pricing?.unitPrice ?? null}
        shipping={pricing?.shipping ?? null}
        paypalReady={getPayPalConfig() !== null}
      />
    </LocaleShell>
  )
}
