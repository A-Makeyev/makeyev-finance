import type { Metadata } from 'next'
import { LocaleShell } from '../../LocaleShell'
import { ShopWishlist } from '@/features/shop/ShopWishlist'
import { ShopCatalogProvider } from '@/features/shop/ShopCatalogContext'
import { getStorefrontDesigns } from '@/server/shop/products'
import { getPayPalConfig, getShopPricing } from '@/server/shop/config'
import { canSendMail } from '@/server/mail/config'
import { getStockSnapshot } from '@/server/shop/stock'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: `${en.translation.shop.wishlistTitle} | Makeyev Finance`,
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function Page() {
  const designs = await getStorefrontDesigns()
  const pricing = getShopPricing()
  const stock = await getStockSnapshot().catch(() => null)
  return (
    <LocaleShell>
      <ShopCatalogProvider
        designs={designs}
        unitPrice={pricing?.unitPrice ?? null}
        shipping={pricing?.shipping ?? null}
        paypalReady={getPayPalConfig() !== null}
      >
        <ShopWishlist
          unitPrice={pricing?.unitPrice ?? null}
          stock={stock}
          stockNotifyReady={canSendMail()}
        />
      </ShopCatalogProvider>
    </LocaleShell>
  )
}
