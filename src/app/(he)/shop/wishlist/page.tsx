import type { Metadata } from 'next'
import { LocaleShell } from '../../LocaleShell'
import { ShopWishlist } from '@/features/shop/ShopWishlist'
import { getPayPalConfig, getShopPricing } from '@/server/shop/config'
import { canSendMail } from '@/server/mail/config'
import { getStockSnapshot } from '@/server/shop/stock'
import { he } from '@/i18n/he'

export const metadata: Metadata = {
  title: `${he.translation.shop.wishlistTitle} | Makeyev Finance`,
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function Page() {
  const pricing = getShopPricing()
  const stock = await getStockSnapshot().catch(() => null)
  return (
    <LocaleShell>
      <ShopWishlist
        unitPrice={pricing?.unitPrice ?? null}
        shipping={pricing?.shipping ?? null}
        paypalReady={getPayPalConfig() !== null}
        stock={stock}
        stockNotifyReady={canSendMail()}
      />
    </LocaleShell>
  )
}
