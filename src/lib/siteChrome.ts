import { isWorkspaceArea, siteAreaForPath } from '@/lib/siteAreas'

/**
 * Routes that deliberately drop the site footer.
 *
 * - `/login`: a self-contained sign-in surface, a single card with nothing to
 *   scroll past.
 * - `/profile` and the client/professional workspaces: full-height product
 *   surfaces that read better without the public site footer underneath.
 *
 * `pathname` is the locale-stripped path (the router reports `/en/profile` as
 * `/profile`), so the rule never needs the locale prefix.
 */
export function shouldHideFooter(pathname: string): boolean {
  return pathname === '/login' || isWorkspaceArea(siteAreaForPath(pathname))
}

/**
 * Routes whose navbar starts in its SCROLLED (solid) treatment, before the
 * visitor scrolls anything.
 *
 * The bar is transparent while it sits over a dark hero: the glass needs
 * something behind it to read as glass, and the light items need the dark
 * backdrop to be legible at all. `/profile`, `/refinance`, every shop page and
 * every admin page open on the plain page surface (a light, hero-less
 * backdrop), so there the transparent state would put white items on
 * near-white and read as a grey panel. Those routes simply start solid,
 * exactly as the bar looks once other pages scroll, which is a colours-only
 * change: the bar's box is identical in both states.
 *
 * RULE FOR FUTURE PAGES: any new route whose first screen is the plain page
 * surface (no dark hero or cover image behind the bar) must be added here.
 * Otherwise its nav renders the transparent treatment and the links are
 * unreadable in light mode.
 *
 * `pathname` is the locale-stripped path (see shouldHideFooter).
 */
export function navStartsSolid(pathname: string): boolean {
  return (
    pathname === '/refinance' ||
    pathname === '/combined' ||
    // Every workspace and shop route opens on the plain page surface.
    siteAreaForPath(pathname) !== 'public'
  )
}
