/**
 * The four experiences that share this domain and session:
 * public website, signed-in consumer portal, professional workspace and shop.
 * Pure and dependency-free so the route boundaries are unit-tested without a
 * browser or a Next.js request context.
 *
 * `pathname` is always the locale-stripped app path (the router reports
 * "/en/shop" as "/shop"), matching the existing siteChrome helpers.
 */
export const SITE_AREAS = ['public', 'client', 'professional', 'shop'] as const

export type SiteArea = (typeof SITE_AREAS)[number]

export type SiteNavItemId =
  | 'home'
  | 'services'
  | 'calculators'
  | 'articles'
  | 'shop'
  | 'contact'
  | 'client'
  | 'profile'
  | 'advisor'
  | 'admin'

export interface SiteNavItem {
  to: string
  key: string
  id: SiteNavItemId
}

const PUBLIC_NAV_ITEMS: readonly SiteNavItem[] = [
  { to: '/', key: 'nav.home', id: 'home' },
  { to: '/services', key: 'nav.services', id: 'services' },
  { to: '/calculators', key: 'nav.tools', id: 'calculators' },
  { to: '/articles', key: 'nav.articles', id: 'articles' },
  { to: '/shop', key: 'nav.shop', id: 'shop' },
  { to: '/contact', key: 'nav.contact', id: 'contact' },
]

const CLIENT_NAV_ITEMS: readonly SiteNavItem[] = [
  { to: '/client', key: 'nav.clientArea', id: 'client' },
  { to: '/profile', key: 'auth.profileItem', id: 'profile' },
  { to: '/calculators', key: 'nav.tools', id: 'calculators' },
  { to: '/shop', key: 'nav.shop', id: 'shop' },
]

const PROFESSIONAL_NAV_ITEMS: readonly SiteNavItem[] = [
  { to: '/advisor', key: 'nav.professionalWorkspace', id: 'advisor' },
  { to: '/admin/products', key: 'nav.adminConsole', id: 'admin' },
  { to: '/client', key: 'nav.clientArea', id: 'client' },
  { to: '/calculators', key: 'nav.tools', id: 'calculators' },
]

const SHOP_NAV_ITEMS: readonly SiteNavItem[] = [
  { to: '/shop', key: 'nav.shop', id: 'shop' },
  { to: '/calculators', key: 'nav.tools', id: 'calculators' },
  { to: '/contact', key: 'nav.contact', id: 'contact' },
]

function matches(pathname: string, root: string): boolean {
  return pathname === root || pathname.startsWith(`${root}/`)
}

/**
 * Classifies a locale-stripped path into one of the four area shells.
 * Exact/prefix matching keeps lookalike paths ("/profiles", "/shopping",
 * "/administrator") in the public area.
 */
export function siteAreaForPath(pathname: string): SiteArea {
  if (matches(pathname, '/shop')) return 'shop'
  if (matches(pathname, '/client') || matches(pathname, '/profile')) return 'client'
  if (
    matches(pathname, '/advisor') ||
    matches(pathname, '/admin')
  ) {
    return 'professional'
  }
  return 'public'
}

/** Client and professional areas are self-contained workspaces. */
export function isWorkspaceArea(area: SiteArea): boolean {
  return area === 'client' || area === 'professional'
}

/** The public site and the shop keep the market strips; workspaces do not. */
export function areaShowsMarketStrips(area: SiteArea): boolean {
  return area === 'public' || area === 'shop'
}

/** The wishlist/bag controls belong to public browsing and the shop. */
export function areaShowsShopActions(area: SiteArea): boolean {
  return area === 'public' || area === 'shop'
}

/** Navigation items for each area. The admin console entry is admin-only. */
export function navItemsForArea(
  area: SiteArea,
  options: { isAdmin?: boolean } = {},
): readonly SiteNavItem[] {
  if (area === 'client') return CLIENT_NAV_ITEMS
  if (area === 'shop') return SHOP_NAV_ITEMS
  if (area === 'professional') {
    return options.isAdmin
      ? PROFESSIONAL_NAV_ITEMS
      : PROFESSIONAL_NAV_ITEMS.filter((item) => item.id !== 'admin')
  }
  return PUBLIC_NAV_ITEMS
}

/** True when a nav item should render as the current page. */
export function isNavItemActive(item: SiteNavItem, pathname: string): boolean {
  if (item.to === pathname) return true
  // The admin console item owns every admin section.
  if (item.id === 'admin') return matches(pathname, '/admin')
  return false
}
