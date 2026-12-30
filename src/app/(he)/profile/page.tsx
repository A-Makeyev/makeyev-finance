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
import { he } from '@/i18n/he'

export const metadata: Metadata = {
  title: he.translation.auth.profileTitle,
}

/** Reads the request's session, so it is never prerendered at build time. */
export const dynamic = 'force-dynamic'

/**
 * Profile page: any signed-in user, gated exactly like /client. The session is
 * re-checked here (the proxy's cookie test is optimistic and must never be the
 * only guard), and the identity is passed down as props rather than fetched
 * again in the client component.
 */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  // The verification link lands here with `?verified=1` (see the sign-up
  // callbackURL in AuthPage), which is what triggers the one-off confetti.
  // Account deletion no longer lands here: it is confirmed with a code typed
  // into the profile's own modal (see ProfilePage and src/lib/deleteCode).
  const { verified } = await searchParams

  const session = await getServerSession()
  if (!session) {
    redirect(`/login?next=${encodeURIComponent('/profile')}`)
  }
  // Resolved from this request's own session: the delete modal asks for a
  // password only when the account actually has one.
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
