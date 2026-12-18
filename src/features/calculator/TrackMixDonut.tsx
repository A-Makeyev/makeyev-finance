import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatCurrency } from '@/lib/format'
import {
  arcPath,
  donutSegments,
  formatAxisShekel,
  midAngle,
  svgRound,
} from '@/lib/charts'
import { useDonutTooltipClamp } from '@/hooks/useDonutTooltipClamp'
import { useTooltipPresence } from '@/hooks/useTooltipPresence'
import { TRACK_TYPE_COLORS } from './trackColors'
import type { TrackType } from '@/lib/amortization'

/** One donut slice - a configured track, sized by its amount. */
export interface TrackShare {
  trackId: string
  type: TrackType
  amount: number
}

const BASE_SIZE = 320
/** Geometry ratios of the original 320px donut, so any `size` scales it. */
const R_OUTER_RATIO = 150 / BASE_SIZE
const R_INNER_RATIO = 92 / BASE_SIZE
/** Angular gap between slices, in radians. */
const GAP = 0.035
/** Extra distinct colours for repeated track types, so no two slices match. */
const EXTRA_SLICE_COLORS = [
  '#2f9e6f',
  '#b45309',
  '#0f766e',
  '#dc2626',
  '#7c3aed',
  '#be185d',
  '#4d7c0f',
  '#0369a1',
]

/**
 * The track-mix donut: one slice per configured track, sized by amount,
 * colored by track TYPE (a track switching to פריים recolors to פריים
 * everywhere). Hovering a slice scales it out slightly and shows a tooltip
 * with that track's name, amount and share - mirroring the amortization
 * chart's hover. The center shows the total סכום המשכנתא; the legend below
 * lists each slice's amount and share.
 *
 * `size` scales the ring while keeping the original proportions (the saved-mix
 * card renders the SAME chart at a smaller size rather than a second
 * implementation). `showLegend` lets that card drop the legend, since it
 * already lists the tracks as text beside the ring.
 */
export function TrackMixDonut({
  shares,
  size = BASE_SIZE,
  showLegend = true,
  className,
}: {
  shares: TrackShare[]
  size?: number
  showLegend?: boolean
  className?: string
}) {
  const { t } = useTranslation()
  const [active, setActive] = useState<number | null>(null)
  // Whether a slice is under the pointer right now. `active` outlives it so
  // the callout keeps its slice while it fades out.
  const [hovering, setHovering] = useState(false)
  const tooltipRef = useRef<HTMLDivElement | null>(null)
  const showTooltip = useTooltipPresence(hovering && active !== null)
  // Keep the callout on screen at narrow widths, where a ring near the layout
  // edge would otherwise push it out of the viewport.
  useDonutTooltipClamp(tooltipRef, showTooltip && active !== null ? active : null)
  const total = shares.reduce((sum, share) => sum + Math.max(0, share.amount), 0)
  const segments = donutSegments(shares.map((share) => share.amount))
  // A single slice fills the whole ring: no gap, so a 100% donut has no crack.
  const gap = segments.filter((segment) => segment.fraction > 0).length > 1 ? GAP : 0
  const activeShare = active !== null ? shares[active] : null
  // Every slice must be a different colour, even when two tracks share a type
  // (two fixed tracks, say). Keep the type colour when it is still free, then
  // fall back to the next unused palette colour.
  const sliceColors = (() => {
    const used = new Set<string>()
    const palette = [...Object.values(TRACK_TYPE_COLORS), ...EXTRA_SLICE_COLORS]
    return shares.map((share) => {
      const preferred = TRACK_TYPE_COLORS[share.type]
      const color = !used.has(preferred)
        ? preferred
        : (palette.find((candidate) => !used.has(candidate)) ??
          `hsl(${(used.size * 67) % 360} 60% 45%)`)
      used.add(color)
      return color
    })
  })()

  const center = size / 2
  const rOuter = size * R_OUTER_RATIO
  const rInner = size * R_INNER_RATIO

  // Position the callout just OUTSIDE the hovered slice, on the side it faces.
  // Anchor the tooltip's facing edge to the slice's outer-edge point so it
  // always sits beside the circle (not overlapping/centered on it), with a
  // clear margin. data-side names the arrow edge = the side facing the circle.
  const activeSegment = active !== null ? segments[active] : null
  const activeAngle = activeSegment ? midAngle(activeSegment.startAngle, activeSegment.endAngle) : null
  const MARGIN = 16
  let tipSide: 'left' | 'right' | 'top' | 'bottom' = 'top'
  let tipLeft = 50
  let tipTop = 50
  if (activeAngle !== null) {
    const cos = Math.cos(activeAngle)
    const sin = Math.sin(activeAngle)
    const px = center + rOuter * cos // slice outer-edge x (viewBox units)
    const py = center + rOuter * sin // slice outer-edge y (viewBox units)
    if (Math.abs(cos) >= Math.abs(sin)) {
      // Slice is on the left or right of the circle.
      if (cos >= 0) {
        tipSide = 'left' // arrow on tooltip's left edge, pointing toward circle
        tipLeft = ((px + MARGIN) / size) * 100
        tipTop = (py / size) * 100
      } else {
        tipSide = 'right'
        tipLeft = ((px - MARGIN) / size) * 100
        tipTop = (py / size) * 100
      }
    } else {
      // Slice is near the bottom or top of the circle.
      if (sin >= 0) {
        tipSide = 'top' // arrow on tooltip's top edge, pointing up toward circle
        tipTop = ((py + MARGIN) / size) * 100
        tipLeft = (px / size) * 100
      } else {
        tipSide = 'bottom'
        tipTop = ((py - MARGIN) / size) * 100
        tipLeft = (px / size) * 100
      }
    }
  }

  return (
    <div className={`mix-donut${className ? ` ${className}` : ''}`} data-testid="track-mix-donut">
      <div className="mix-donut-plot">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={t('calculator.charts.mixAria')}
          direction="ltr"
          data-testid="track-mix-donut-plot"
        >
          {total === 0 && (
            <circle cx={center} cy={center} r={(rOuter + rInner) / 2} className="donut-empty" />
          )}
          {segments.map((segment, index) => {
            const share = shares[index]
            const insetStart = segment.startAngle + (segment.fraction > 0 ? gap / 2 : 0)
            const insetEnd = segment.endAngle - (segment.fraction > 0 ? gap / 2 : 0)
            if (insetEnd <= insetStart) return null
            const mid = midAngle(insetStart, insetEnd)
            const labelRadius = (rOuter + rInner) / 2
            const labelX = svgRound(center + labelRadius * Math.cos(mid))
            const labelY = svgRound(center + labelRadius * Math.sin(mid))
            const percent = Math.round(segment.fraction * 100)
            const isActive = hovering && active === index
            // The slice and its % label share one animated group, so the
            // number scales out (from the donut center) with the slice.
            return (
              <g
                key={share.trackId}
                className={`mix-slice${isActive ? ' mix-slice-active' : ''}`}
                style={{ transformOrigin: `${center}px ${center}px` }}
                onMouseEnter={() => {
                  setActive(index)
                  setHovering(true)
                }}
                onMouseLeave={() => setHovering(false)}
              >
                <path
                  d={arcPath(center, center, rOuter, rInner, insetStart, insetEnd)}
                  fill={sliceColors[index]}
                />
                {/* Small slices stay true to their size; omit labels that
                    cannot fit clearly inside the ring. */}
                {percent >= 5 && (
                  <text
                    // Rounded like every other chart coordinate: Math.cos/sin
                    // are not required to be correctly rounded, so Node and
                    // the browser can differ in the last bit and React reports
                    // the serialized attribute as a hydration mismatch.
                    x={labelX}
                    y={labelY}
                    className="donut-slice-label"
                  >
                    {percent}%
                  </text>
                )}
              </g>
            )
          })}
          {/* The two centre lines are spaced in em, not viewBox units: the
              pair's 170-unit canvas and the desktop's 320-unit one scale the
              same geometry differently, so fixed offsets rendered them almost
              touching on the wide ring and far apart on the pair. em follows
              each line's own (responsive) font size, which is already tuned
              to render the same px at both sizes. */}
          <text x={center} y={center} dy="-0.6em" className="donut-center-label">
            {t('calculator.charts.mixTotalLabel')}
          </text>
          {/* Compact total: the exact amounts for every track are in the
              legend below, so the centre rounds to whole millions (₪1M
              instead of ₪1,000,000) and can use a larger figure. */}
          <text
            x={center}
            y={center}
            dy="0.75em"
            className="donut-center-value"
            data-compact="true"
          >
            {formatAxisShekel(total, { compact: true })}
          </text>
        </svg>

        {showTooltip && activeShare && activeAngle !== null && (
          <div
            ref={tooltipRef}
            className="chart-tooltip mix-slice-tooltip"
            data-open={hovering}
            role="status"
            data-side={tipSide}
            style={{ left: `${svgRound(tipLeft)}%`, top: `${svgRound(tipTop)}%` }}
          >
            <strong>{t(`calculator.trackTypes.${activeShare.type}`)}</strong>
            <span>
              {/* Same zero-guard as the legend below: with no slices there is
                  nothing to hover, but a 0 total must never print "NaN%". */}
              {formatCurrency(activeShare.amount)}
              <span className="tooltip-dot-separator">·</span>
              {total > 0 ? Math.round((Math.max(0, activeShare.amount) / total) * 100) : 0}%
            </span>
          </div>
        )}
      </div>

      {showLegend && (
        <ul className="mix-legend">
          {shares.map((share, index) => {
            const percent = total > 0 ? Math.round((Math.max(0, share.amount) / total) * 100) : 0
            return (
              <li key={share.trackId} className="mix-legend-item">
                <i className="chart-swatch" style={{ background: sliceColors[index] }} />
                <div className="mix-legend-text">
                  <span className="mix-legend-name">{t(`calculator.trackTypes.${share.type}`)}</span>
                  <span className="mix-legend-amount">
                    {formatCurrency(share.amount)} · {percent}%
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
