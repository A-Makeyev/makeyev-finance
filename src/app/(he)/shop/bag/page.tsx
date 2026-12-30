import type { Metadata } from 'next'
import { LocaleShell } from '../../LocaleShell'
import { ShopBag } from '@/features/shop/ShopBag'
import { ShopCatalogProvider } from '@/features/shop/ShopCatalogContext'
import { getStorefrontDesigns } from '@/server/shop/products'
import { getPayPalConfig, getShopPricing } from '@/server/shop/config'
import { getServerSession } from '@/server/auth/session'
import { listShopAddresses } from '@/server/shop/addresses'
import { listActiveShopShippingRates } from '@/server/shop/shipping'
import { getPriceSubscriberStatus } from '@/server/shop/priceAlerts'
import { canSendMail } from '@/server/mail/config'
import type { SavedAddressView } from '@/features/shop/adminAddress'
import { he } from '@/i18n/he'

export const metadata: Metadata = {
  title: `${he.translation.shop.bagTitle} | Makeyev Finance`,
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function Page() {
  const designs = await getStorefrontDesigns()
  const pricing = getShopPricing()
  const shippingRates = await listActiveShopShippingRates().catch(() => [])
  const session = await getServerSession()
  const addressDocs = session
    ? await listShopAddresses(session.user.id).catch(() => [])
    : []
  const priceAlertStatus = session
    ? await getPriceSubscriberStatus(session.user.email).catch(() => null)
    : null
  const savedAddresses: SavedAddressView[] = addressDocs.map((address) => ({
    id: address._id.toHexString(),
    label: address.label,
    fullName: address.fullName,
    phone: address.phone,
    street: address.street,
    apartment: address.apartment,
    city: address.city,
    postalCode: address.postalCode,
    countryCode: address.countryCode || 'IL',
    isDefault: address.isDefault,
  }))
  return (
    <LocaleShell>
      <ShopCatalogProvider
        designs={designs}
        unitPrice={pricing?.unitPrice ?? null}
        shipping={pricing?.shipping ?? null}
        shippingRates={shippingRates}
        paypalReady={getPayPalConfig() !== null}
      >
        <ShopBag
          unitPrice={pricing?.unitPrice ?? null}
          shipping={pricing?.shipping ?? null}
          shippingRates={shippingRates}
          paypalReady={getPayPalConfig() !== null}
          buyerEmail={session?.user.email ?? null}
          savedAddresses={savedAddresses}
          canSaveAddress={Boolean(session)}
          priceAlertStatus={priceAlertStatus}
          priceNotifyReady={canSendMail()}
        />
      </ShopCatalogProvider>
    </LocaleShell>
  )
}
