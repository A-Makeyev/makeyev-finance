import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMediaQuery } from '@/hooks/useScrolled'
import { useMarketQuotes } from '@/services/market'
import { HoverTooltip } from '@/components/ui/HoverTooltip'
import { MARQUEE_COPIES } from '@/lib/marquee'
import type { MarketAssetMeta, MarketQuote } from '@/services/marketTypes'
import {
  formatMarketChangePercent,
  formatMarketQuotePrice,
  marketTrendOf,
  priceTickTrend,
  type PriceTickDirection,
} from '@/lib/marketFormat'

/**
 * Markets section for the top navigation strip, rendered directly below the
 * CBS Indexes section. Follows the .indexes strip conventions: same fixed
 * bar, same type scale, silent degradation - it never blocks the nav.
 *
 * Loading: the strip holds its exact final layout immediately - shimmering
 * bars for both values, plus the trend arrow's own line box - so the height
 * the navbar offset reads (--markets-height) is already correct before any
 * quote lands and nothing pops in.
 * A row without a usable price - a provider failed for that instrument, or
 * the request errored - is dropped rather than shown as a hyphen, and the
 * strip is never empty of chrome: the hook keeps polling and the row fades
 * back in when data arrives. Stale numbers get a title tooltip so they are
 * never presented as current. Row order comes from TRACKER_ASSET_IDS; the
 * server registry may grow (watchlist) without this component changing
 * shape.
 */

export const TRACKER_ASSET_IDS = ['sp500', 'nasdaq', 'ta35', 'gold', 'bitcoin', 'usdils'] as const

/**
 * Trend arrows, matching the CBS Indexes strip's convention (index bar uses
 * ⭡ / ⭣ next to each change). Rendered only for up/down; flat rows show no
 * arrow, like the indexes. Placed after the signed percent ("-0.33% ⭣").
 * Non-selectable via the strip's user-select rule.
 */
const TREND_ARROWS: Record<'up' | 'down' | 'flat', string> = {
  up: '⭡',
  down: '⭣',
  flat: '',
}

/**
 * Movement colors follow the international ticker convention (up green, down
 * red, flat blue) using the shared --strip-* literal palette. The CBS Indexes
 * strip above uses the same green/red/blue values but keeps the Israeli
 * mapping (up red, down green), so only the colours match, not the meaning.
 * The class names stay semantic and the mapping lives in globals.css: names
 * white, the price and the change share the row's movement color.
 */
const TREND_CLASS: Record<'up' | 'down' | 'flat', string> = {
  up: 'market-change-up',
  down: 'market-change-down',
  flat: 'market-change-flat',
}

interface MarketTrackerProps {
  hidden?: boolean
  /**
   * True when the CBS Indexes strip above is absent (feeds failed): the
   * Markets strip then takes the very top slot and the navbar clears only
   * this strip's 35px height.
   */
  atTop?: boolean
}

export function MarketTracker({ hidden = false, atTop = false }: MarketTrackerProps) {
  const { t } = useTranslation()
  const { data, isError, isPending } = useMarketQuotes(TRACKER_ASSET_IDS)
  const stripRef = useRef<HTMLDivElement | null>(null)
  // Below the hamburger breakpoint the strip slides on one line (see the
  // compact marquee block in globals.css) instead of wrapping onto 2-3 lines.
  const compact = useMediaQuery('(max-width: 1200px)')
  // The loop copies assume the compact tier until the viewport is known: the
  // CSS marquee animates the track from the FIRST paint, so the markup must
  // already carry MARQUEE_COPIES groups or a compact viewport animates a
  // single-group track that slides half its width and snaps back as soon as
  // hydration adds the copies (the strip flickering and starting over). Above
  // 1200px the extras are `display: none` (globals.css), so they are invisible
  // there and this drops them once the real query lands.
  const compactFirstPaint = useMediaQuery('(max-width: 1200px)', true)

  // The strip wraps on narrow screens, so its height is NOT the fixed 35px
  // the navbar offset math used to assume - at mid widths six rows flow onto
  // two lines and the frosted navbar slab would slide over the second line.
  // Measure the real rendered height and publish it as a CSS variable that
  // every nav#navbar.adjust-markets margin consumes (with a 35px fallback
  // for first paint). OffsetHeight (not contentRect) keeps the padding.
  useEffect(() => {
    const el = stripRef.current
    if (!el) return
    const publish = () => {
      const height = el.offsetHeight
      // A hidden (menu-open) strip reports 0; keep the last real height so
      // closing the menu never flashes the navbar over the strip.
      if (height > 0) {
        document.documentElement.style.setProperty('--markets-height', `${height}px`)
      }
    }
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const quotesById = new Map<string, MarketQuote>()
  for (const quote of data?.quotes ?? []) quotesById.set(quote.assetId, quote)
  const assetsMeta = data?.assets

  // First fetch (no snapshot yet, not even a failed one): no row has a number,
  // so every ticker holds its slot with skeleton bars. After that, a row with
  // no usable price drops out instead of standing in as a placeholder.
  const loading = isPending

  // Above 1200px the wrappers dissolve (display: contents) and the rows stay
  // direct flex items of .markets, exactly as before. In the compact tier (and
  // until the viewport is known, see compactFirstPaint above) the same group
  // is rendered MARQUEE_COPIES times so the marquee loop is both seamless and
  // still covering the screen at the loop point (with only two copies a group
  // narrower than the viewport let blank space eat in from the right before the
  // loop snapped back); see src/lib/marquee.ts. Copy 0 is the visible one; the
  // loop copies are hidden from assistive tech and carry no test ids.
  const group = (clone: boolean, copy: number) => (
    <div
      key={copy}
      className="markets-group"
      data-marquee-clone={clone ? 'true' : undefined}
      aria-hidden={clone || undefined}
    >
      {TRACKER_ASSET_IDS.map((id) => {
        const quote = quotesById.get(id)
        const hasPrice = quote !== undefined && quote.price !== null && Number.isFinite(quote.price)
        // No snapshot yet: hold the slot with skeleton bars. Snapshot in hand
        // but this instrument has no price (its provider failed, or the whole
        // request did): drop the row rather than stand in for it.
        if (!loading && !hasPrice) return null
        return (
          <MarketRow
            // The state is part of the key so the skeleton -> numbers swap
            // remounts the row, replaying its entry fade exactly once (a row
            // returning after its provider failed mounts the same way). Later
            // polls keep the same key and only patch the text; a price tick
            // still gets its own flash pill.
            key={(hasPrice ? id : `${id}-skeleton`) + (clone ? '-clone' : '')}
            assetId={id}
            name={t(`marketTracker.assets.${id}`)}
            quote={quote}
            meta={assetsMeta?.find((assetMeta) => assetMeta.id === id)}
            skeleton={!hasPrice}
            clone={clone}
          />
        )
      })}
    </div>
  )

  return (
    <div
      ref={stripRef}
      aria-label={t('marketTracker.ariaLabel')}
      className={`markets${atTop ? ' markets-no-indexes' : ''}`}
      data-testid="market-tracker"
      tabIndex={compact && !hidden ? 0 : undefined}
      data-marquee={compact ? 'true' : 'false'}
      data-hidden={hidden ? 'true' : 'false'}
      data-state={loading ? 'loading' : isError ? 'error' : 'ready'}
      aria-busy={loading}
      aria-hidden={hidden}
    >
      <div className="markets-track">
        {Array.from({ length: compactFirstPaint ? MARQUEE_COPIES : 1 }, (_, copy) =>
          group(copy > 0, copy),
        )}
      </div>
    </div>
  )
}

/**
 * How long the price flash lasts on screen. Must stay in sync with the
 * .markets-tick animation duration in globals.css - the timer only removes
 * the already-faded node, so a mistake here delays cleanup, it does not cut
 * the animation short.
 */
const FLASH_MS = 1200

/**
 * The flash pill. A tick renders ONE pill spanning the whole value pair
 * (price + change): the percent is derived from the same move (the server
 * computes it from the price and the previous close), so a tick that lights
 * the price must light the percent with it, as one rectangle rather than
 * two halves that never quite join. The parent passes the seq as the React
 * key, so two moves in the same direction remount and replay the fade
 * instead of inheriting a finished animation.
 *
 * The pill is absolutely positioned behind the digits inside the row's
 * .markets-values wrapper (its positioning context), so it never shifts
 * the row.
 */
function TickPill({
  assetId,
  direction,
  clone = false,
}: {
  assetId: string
  direction: PriceTickDirection
  clone?: boolean
}) {
  return (
    <span
      className={`markets-tick markets-tick-${direction}`}
      data-tick={direction}
      data-testid={clone ? undefined : `market-tick-${assetId}`}
      aria-hidden="true"
    />
  )
}

/**
 * Reports the direction of each visible price move so the row can flash
 * green/red when a poll actually changes the number. Holds the previous
 * price in a ref (first paint has nothing to compare against, so it is
 * silent) and auto-clears the flash, the same shape the calculator's
 * re-balance flash uses. The seq makes a repeat move in the same direction
 * replay instead of inheriting a finished animation.
 */
function usePriceFlash(price: number | null, decimals: number) {
  const previousPrice = useRef<number | null>(null)
  const timer = useRef<number | null>(null)
  const [flash, setFlash] = useState<{ direction: PriceTickDirection; seq: number } | null>(null)

  useEffect(() => {
    const direction = priceTickTrend(previousPrice.current, price, decimals)
    previousPrice.current = price
    if (!direction) return
    setFlash((current) => ({ direction, seq: (current?.seq ?? 0) + 1 }))
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      timer.current = null
      setFlash(null)
    }, FLASH_MS)
  }, [price, decimals])

  // Unmount only: clearing on every dependency change would drop the pending
  // cleanup timer of a flash that is still on screen, leaving it stuck.
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )

  return flash
}

interface MarketRowProps {
  assetId: string
  name: string
  quote: MarketQuote | undefined
  /** Server-provided asset metadata: proxy disclosure + instrument type. */
  meta: MarketAssetMeta | undefined
  /** No usable price yet (first fetch): render shimmering bars, not values. */
  skeleton: boolean
  /** The duplicated (aria-hidden) group that makes the marquee loop seamless. */
  clone?: boolean
}

function MarketRow({ assetId, name, quote, meta, skeleton, clone = false }: MarketRowProps) {
  const { t } = useTranslation()
  const trend = marketTrendOf(quote?.changePercent ?? null)
  // The server owns each instrument's display precision (registry decimals:
  // 4 for FX, 0 for crypto, 2 for ETFs); the client never hard-codes it.
  const decimals = meta?.decimals ?? 2
  const arrow = TREND_ARROWS[trend]
  const flash = usePriceFlash(quote?.price ?? null, decimals)

  const priceText = quote
    ? formatMarketQuotePrice(quote.price, decimals, quote.currency, meta?.type ?? 'etf')
    : '-'
  const changeText = formatMarketChangePercent(quote?.changePercent ?? null)

  const titleParts = [`${name}: ${priceText} (${changeText})`]
  // The strip has no room for a unit suffix, and a bare number next to the
  // dollar-prefixed rows reads as dollars, so an index level names its unit
  // here: index points, never shekels. Driven by the instrument type.
  if (meta?.type === 'index') titleParts.push(t('marketTracker.indexPoints'))
  // Gold is the metal's own price, but the front-month CONTRACT: a few percent
  // above what a bullion dealer quotes, so the row says which one it shows.
  if (meta?.futures) titleParts.push(t('marketTracker.futuresNote'))
  if (meta?.proxyOf) titleParts.push(t('marketTracker.proxyOf', { proxy: meta.proxyOf }))
  if (quote?.stale) titleParts.push(t('marketTracker.staleTooltip'))

  // A row with numbers fades in once (see .markets-row-ready) and carries its
  // movement color plus the stale dimming; a skeleton row holds no values, so
  // it carries none of those. The state is also spelled out as data-skeleton
  // for the tests, which is the strip's convention (see data-state).
  const rowClass = skeleton
    ? 'markets-row'
    : `markets-row markets-row-ready ${TREND_CLASS[trend]}${
        quote?.stale ? ' markets-row-stale' : ''
      }`

  return (
    <HoverTooltip
      className={rowClass}
      data-skeleton={skeleton ? 'true' : undefined}
      data-testid={clone ? undefined : `market-row-${assetId}`}
      content={skeleton ? undefined : titleParts.join(' · ')}
    >
      <span className="markets-name">{name}</span>
      <span className="markets-values">
        {skeleton ? (
          <>
            <span className="markets-skeleton markets-skeleton-price" aria-hidden="true" />
            <span className="markets-skeleton markets-skeleton-change" aria-hidden="true" />
            {/* Strut: the trend arrow the numbers will carry. Every glyph
                here is the REAL one, so the row's line box is identical by
                construction rather than by a measured constant - the arrow
                falls back to a font whose line box is taller than the
                digits', which is what used to make the strip grow when the
                data landed. Zero width (see .markets-skeleton-arrow), so it
                reserves the height without touching the wrap. */}
            <span className="markets-skeleton-arrow" aria-hidden="true">
              {TREND_ARROWS.up}
            </span>
          </>
        ) : (
          <>
            {flash && (
              <TickPill
                key={flash.seq}
                assetId={assetId}
                direction={flash.direction}
                clone={clone}
              />
            )}
            <span className="markets-price">{priceText}</span>
            <span className={`markets-change ${TREND_CLASS[trend]}`}>
              {changeText}
              {arrow && ` ${arrow}`}
            </span>
          </>
        )}
      </span>
    </HoverTooltip>
  )
}
