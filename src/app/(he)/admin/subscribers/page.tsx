import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../../LocaleShell'
import { AdminSubscribers } from '@/features/shop/AdminSubscribers'
import { requireAdminSession } from '@/server/auth/admin'
import {
  getPriceSubscriberCounts,
  listPriceSubscribers,
} from '@/server/shop/priceAlerts'
import { getMarketingConsentCounts, listMarketingConsents } from '@/server/shop/marketing'
import { he } from '@/i18n/he'

export const metadata: Metadata = {
  title: he.translation.shop.admin.subscribers.metaTitle,
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function Page() {
  const access = await requireAdminSession()
  if (!access.ok) {
    redirect(access.reason === 'signed_out' ? '/login?next=/admin/subscribers' : '/client')
  }

  // A missing database reads as an empty list instead of breaking the console.
  const counts = await getPriceSubscriberCounts().catch(() => ({
    active: 0,
    pending: 0,
    unsubscribed: 0,
  }))
  const subscribers = await listPriceSubscribers(500).catch(() => [])
  const marketingCounts = await getMarketingConsentCounts().catch(() => ({
    active: 0,
    pending: 0,
    withdrawn: 0,
  }))
  const marketingSubscribers = await listMarketingConsents(500).catch(() => [])

  return (
    <LocaleShell>
      <AdminSubscribers
        counts={counts}
        subscribers={subscribers}
        marketingCounts={marketingCounts}
        marketingSubscribers={marketingSubscribers}
      />
    </LocaleShell>
  )
}
