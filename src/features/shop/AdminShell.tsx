'use client'

import type { ComponentType, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FiPackage, FiStar, FiTag, FiTruck } from 'react-icons/fi'
import { Link } from '@/router'

export type AdminSection = 'orders' | 'products' | 'discounts' | 'reviews'

type NavItem = {
  key: AdminSection
  href: string
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
}

const NAV_ITEMS: NavItem[] = [
  { key: 'orders', href: '/admin/orders', icon: FiTruck },
  { key: 'products', href: '/admin/products', icon: FiPackage },
  { key: 'discounts', href: '/admin/discounts', icon: FiTag },
  { key: 'reviews', href: '/admin/reviews', icon: FiStar },
]

/**
 * The shop admin console frame: a deliberately dark navigation rail (dark in
 * both themes, like the rest of the site chrome) plus the page content on the
 * normal theme surfaces. Order, products, coupons and reviews share it so the
 * admin reads as one place instead of four standalone pages.
 */
export function AdminShell({
  active,
  children,
}: {
  active: AdminSection
  children: ReactNode
}) {
  const { t, i18n } = useTranslation()
  const isEnglish = i18n.language.startsWith('en')

  const href = (item: NavItem) => (isEnglish ? `/en${item.href}` : item.href)

  return (
    // The admin sets its own direction from the active language, so every
    // field, label and button row inside follows Hebrew RTL or English LTR
    // even before the document-level switch finishes hydrating.
    <div className="below-chrome min-h-screen bg-surface-page" dir={i18n.dir()}>
      <div className="mx-auto flex w-full max-w-[1320px] gap-6 px-4 pb-20 pt-8">
        <aside className="hidden w-[230px] shrink-0 lg:block">
          <div className="admin-rail-card">
            <p className="admin-rail-eyebrow">{t('shop.admin.nav.console')}</p>
            <p className="admin-rail-title">{t('shop.admin.profileLink')}</p>
            <nav className="mt-4 grid gap-1" aria-label={t('shop.admin.nav.label')}>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const isActive = item.key === active
                return (
                  <Link
                    key={item.key}
                    to={href(item)}
                    className="admin-nav-link"
                    aria-current={isActive ? 'page' : undefined}
                    data-testid={`admin-nav-${item.key}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                    <span>{t(`shop.admin.nav.${item.key}`)}</span>
                  </Link>
                )
              })}
            </nav>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <nav className="admin-mobile-nav lg:hidden" aria-label={t('shop.admin.nav.label')}>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const isActive = item.key === active
              return (
                <Link
                  key={item.key}
                  to={href(item)}
                  className="admin-nav-link"
                  aria-current={isActive ? 'page' : undefined}
                  data-testid={`admin-nav-${item.key}`}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  <span>{t(`shop.admin.nav.${item.key}`)}</span>
                </Link>
              )
            })}
          </nav>

          {children}
        </div>
      </div>
    </div>
  )
}

/** A compact KPI row shared by the admin pages. */
export function AdminStatGrid({
  stats,
}: {
  stats: Array<{ label: string; value: string | number; testid?: string }>
}) {
  return (
    <dl
      className={`grid grid-cols-2 gap-3 ${
        stats.length > 4 ? 'xl:grid-cols-5' : 'xl:grid-cols-4'
      }`}
    >
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="rounded-2xl border border-line-soft bg-surface-card p-4"
          data-testid={stat.testid}
        >
          <dt className="text-xs font-medium text-ink-muted">{stat.label}</dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums text-ink">{stat.value}</dd>
        </div>
      ))}
    </dl>
  )
}
