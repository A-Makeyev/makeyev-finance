'use client'

import { useTranslation } from 'react-i18next'
import { Link } from '@/router'
import { AdminShell } from './AdminShell'
import type { ShopInboxCounts } from './questions'

/**
 * Admin to-do view for shop work. The page stores no state of its own: each
 * count comes from the same query the page it links to uses.
 */
export function AdminInbox({ counts }: { counts: ShopInboxCounts }) {
  const { t, i18n } = useTranslation()
  const prefix = i18n.language.startsWith('en') ? '/en' : ''
  const items: Array<{
    key: keyof ShopInboxCounts
    href: string
  }> = [
    {
      key: 'unansweredQuestions',
      href: `${prefix}/admin/questions?status=published`,
    },
    {
      key: 'stalePaidOrders',
      href: `${prefix}/admin/orders?status=unfulfilled`,
    },
    { key: 'cancellationNotices', href: `${prefix}/admin/orders` },
    { key: 'missingReceipts', href: `${prefix}/admin/orders` },
  ]

  return (
    <AdminShell active="inbox">
      <div>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="admin-inbox-title">
          {t('shop.admin.inbox.title')}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-muted">
          {t('shop.admin.inbox.intro')}
        </p>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2" data-testid="admin-inbox">
        {items.map((item) => (
          <Link
            key={item.key}
            to={item.href}
            className="flex min-w-0 flex-col rounded-xl border border-line-soft bg-surface-card p-4 transition-colors hover:border-line-strong hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
            data-testid={`admin-inbox-${item.key}`}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-semibold text-ink">
                {t(`shop.admin.inbox.items.${item.key}.label`)}
              </p>
              <span className="text-2xl font-bold leading-none tabular-nums text-ink">
                {counts[item.key]}
              </span>
            </div>
            <p className="mt-2 text-sm text-ink-muted">
              {t(`shop.admin.inbox.items.${item.key}.description`)}
            </p>
            <span className="mt-3 text-xs font-semibold text-ink underline underline-offset-4">
              {t('shop.admin.inbox.open')}
            </span>
          </Link>
        ))}
      </div>
    </AdminShell>
  )
}
