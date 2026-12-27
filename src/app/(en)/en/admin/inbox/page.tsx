import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../../LocaleShell'
import { AdminInbox } from '@/features/shop/AdminInbox'
import { EMPTY_SHOP_INBOX_COUNTS } from '@/features/shop/questions'
import { requireAdminSession } from '@/server/auth/admin'
import { getShopInboxCounts } from '@/server/shop/inbox'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.shop.admin.inbox.metaTitle,
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function Page() {
  const access = await requireAdminSession()
  if (!access.ok) {
    redirect(access.reason === 'signed_out' ? '/en/login?next=/admin/inbox' : '/en/client')
  }

  const counts = await getShopInboxCounts().catch((error: unknown) => {
    console.error(
      `[shop] inbox counts failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return { ...EMPTY_SHOP_INBOX_COUNTS }
  })

  return (
    <LocaleShell>
      <AdminInbox counts={counts} />
    </LocaleShell>
  )
}
