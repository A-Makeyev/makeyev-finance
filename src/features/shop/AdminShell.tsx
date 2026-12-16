'use client'

import { useState, type ComponentType, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FiBarChart2, FiChevronLeft, FiChevronRight, FiMail, FiPackage, FiStar, FiTag, FiTruck } from 'react-icons/fi'
import { Link } from '@/router'

export type AdminSection =
  | 'analytics'
  | 'orders'
  | 'products'
  | 'discounts'
  | 'reviews'
  | 'subscribers'

type NavItem = {
  key: AdminSection
  href: string
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
}

const NAV_ITEMS: NavItem[] = [
  { key: 'analytics', href: '/admin/analytics', icon: FiBarChart2 },
  { key: 'orders', href: '/admin/orders', icon: FiTruck },
  { key: 'products', href: '/admin/products', icon: FiPackage },
  { key: 'discounts', href: '/admin/discounts', icon: FiTag },
  { key: 'reviews', href: '/admin/reviews', icon: FiStar },
  { key: 'subscribers', href: '/admin/subscribers', icon: FiMail },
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
  // The console docks to the page edge. It starts open so the names are there
  // on first look; the button at its top folds it back to a strip of icons.
  const [open, setOpen] = useState(true)
  const toggleLabel = open ? t('shop.admin.nav.close') : t('shop.admin.nav.open')
  // The arrow points the way the rail will move: toward the page edge to fold
  // it in, away from the edge to unfold it. RTL mirrors both directions.
  const rtl = i18n.dir() === 'rtl'
  const ToggleIcon = rtl
    ? open
      ? FiChevronRight
      : FiChevronLeft
    : open
      ? FiChevronLeft
      : FiChevronRight

  const href = (item: NavItem) => (isEnglish ? `/en${item.href}` : item.href)

  return (
    // The admin sets its own direction from the active language, so every
    // field, label and button row inside follows Hebrew RTL or English LTR
    // even before the document-level switch finishes hydrating.
    <div className="admin-scope below-chrome min-h-screen bg-surface-page" dir={i18n.dir()}>
        {/* Docked to the page edge: a column of icons that opens to the full
            names. max-xl:hidden keeps the chip row below 1280px, where the
            side rail would leave too little room for the page to sit
            centred. */}
        <aside className="admin-dock max-xl:hidden" data-open={open ? 'true' : 'false'}>
          <div className="admin-dock-head">
            {open && (
              <p className="admin-dock-title">{t('shop.admin.profileLink')}</p>
            )}
            {/* The toggle sits right next to the title: pushed to the far edge
                of the open rail it read as a separate control. */}
            <button
              type="button"
              onClick={() => setOpen((previous) => !previous)}
              className="admin-dock-toggle"
              aria-expanded={open}
              aria-label={toggleLabel}
              title={toggleLabel}
              data-testid="admin-nav-toggle"
            >
              <ToggleIcon className="h-4 w-4 shrink-0" aria-hidden />
            </button>
          </div>
          <nav className="grid gap-1" aria-label={t('shop.admin.nav.label')}>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const isActive = item.key === active
              const label = t(`shop.admin.nav.${item.key}`)
              return (
                <Link
                  key={item.key}
                  to={href(item)}
                  className="admin-nav-link"
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={label}
                  title={label}
                  data-testid={`admin-nav-${item.key}`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden />
                  {open && <span className="admin-dock-label">{label}</span>}
                </Link>
              )
            })}
          </nav>
        </aside>

      {/* The inline-start room matches the OPEN rail, always, not only while
          it is open: folding the rail then cannot shift the page under it,
          which is what used to move every element when the nav opened. The
          same room on the end side keeps the page itself centred in the
          viewport; below xl the rail becomes the top chip row, so the page
          is centred there too. */}
      <div className="pb-20 pt-8 xl:ps-64 xl:pe-64">
        <div className="mx-auto w-full max-w-[1320px] px-4">
          <nav className="admin-mobile-nav xl:hidden" aria-label={t('shop.admin.nav.label')}>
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

/**
 * A compact KPI row shared by the admin pages. `compact` shrinks the cards to
 * one short row for pages whose numbers are small counts (reviews), where a
 * full-height tile left a lot of empty card around a two-digit value.
 */
export function AdminStatGrid({
  stats,
  compact = false,
}: {
  stats: Array<{ label: string; value: string | number; testid?: string }>
  compact?: boolean
}) {
  if (compact) {
    return (
            <dl
        className="grid max-w-xl grid-cols-3 gap-2"
        data-testid="admin-stat-grid-compact"
      >
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="flex min-w-0 flex-col gap-0.5 rounded-xl border border-line-soft bg-surface-card px-2.5 py-2"
            data-testid={stat.testid}
          >
            <dd className="text-lg font-bold leading-none tabular-nums text-ink">
              {stat.value}
            </dd>
            <dt className="text-[11px] font-medium leading-tight text-ink-muted">
              {stat.label}
            </dt>
          </div>
        ))}
      </dl>
    )
  }

  // Six-stat rows wrap to two rows of three well before the card gets tight:
  // six across only once the desktop rail is present and the row has room.
  return (
    <dl
      className={`grid grid-cols-2 gap-3 ${
        stats.length > 5
          ? 'sm:grid-cols-3 min-[1700px]:grid-cols-6'
          : stats.length > 4
            ? 'xl:grid-cols-5'
            : 'xl:grid-cols-4'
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
