import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../LocaleShell'
import { ProfilePage } from '@/features/profile/ProfilePage'
import { getServerSession } from '@/server/auth/session'
import { accountHasPassword } from '@/server/auth/accounts'
import { toRole } from '@/server/auth/roles'
import { listShopAddresses } from '@/server/shop/addresses'
import { listBuyerPaidShopOrders } from '@/server/shop/repo'
import { getAdminProductDocs } from '@/server/shop/products'
import type { SavedAddressView } from '@/features/shop/adminAddress'
import { toPurchaseHistoryOrders } from '@/features/profile/purchaseHistoryView'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.auth.profileTitle,
}

/** Reads the request's session, so it is never prerendered at build time. */
export const dynamic = 'force-dynamic'

/** Profile page (English mirror): any signed-in user. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  // Same contract as the Hebrew page: `?verified=1` means the visitor just
  // clicked the verification link, so the card celebrates once. Account
  // deletion is confirmed with a code typed into the profile's own modal, so no
  // link lands here any more.
  const { verified } = await searchParams

  const session = await getServerSession()
  if (!session) {
    redirect(`/en/login?next=${encodeURIComponent('/profile')}`)
  }
  // Same contract as the Hebrew page: the delete modal asks for a password
  // only when the account has one.
  const hasPassword = await accountHasPassword()
  const docs = await listShopAddresses(session.user.id).catch(() => [])
  const orderDocs = await listBuyerPaidShopOrders(session.user.id).catch(() => [])
  const productDocs = await getAdminProductDocs().catch(() => [])
  const productImages = Object.fromEntries(
    productDocs
      .filter((product) => product.gallery.length > 0)
      .map((product) => [product.slug, product.gallery[0]]),
  )
  const purchaseOrders = toPurchaseHistoryOrders(orderDocs, productImages)
  const addresses: SavedAddressView[] = docs.map((address) => ({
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
      <ProfilePage
        name={session.user.name ?? ''}
        email={session.user.email}
        image={session.user.image ?? null}
        role={toRole((session.user as { role?: unknown }).role)}
        hasPassword={hasPassword}
        justVerified={verified === '1'}
        addresses={addresses}
        purchaseOrders={purchaseOrders}
      />
    </LocaleShell>
  )
}
