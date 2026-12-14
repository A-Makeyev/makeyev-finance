'use client'

import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FaDownload } from 'react-icons/fa'
import { usePathname, useSearchParams } from '@/router'
import type { ShopAnalyticsSummary } from '@/server/shop/analytics'
import type { ShopOrderStats } from '@/server/shop/repo'
import { formatCurrency } from '@/lib/format'
import { arcPath, donutSegments, midAngle, svgRound } from '@/lib/charts'
import { useDonutTooltipClamp } from '@/hooks/useDonutTooltipClamp'
import { useTooltipPresence } from '@/hooks/useTooltipPresence'
import { SHOP_FULFILLMENT_STATUSES, type ShopFulfillmentStatus } from './fulfillment'
import { findShopDesign } from './product'

const RANGES = [7, 30, 90] as const

/** Status colours for the donut. Distinct in both themes and paired with text. */
const STATUS_COLOURS: Record<ShopFulfillmentStatus, string> = {
  unfulfilled: 'var(--admin-accent)',
  packed: '#e0a93a',
  shipped: '#2f9e6f',
}

/** A cool-to-warm ramp for the product donut. Always paired with a text row. */
const PRODUCT_COLOURS = ['#0f766e', '#23aade', '#7c5cd6', '#e0a93a', '#e26d5c'] as const

function percent(numerator: number, denominator: number): string {
  if (denominator <= 0) return '-'
  return `${((numerator / denominator) * 100).toFixed(1)}%`
}

function csvCell(value: string | number): string {
  return `"${String(value).replaceAll('"', '""')}"`
}

const CHART_WIDTH = 600
const CHART_HEIGHT = 190
/** The plot's top and bottom edges inside the viewBox, shared by the line, the
 *  area fill and the grid rules so the axis figures line up with the curve. */
const CHART_TOP = 20
const CHART_BOTTOM = CHART_HEIGHT - 22

/**
 * The revenue series as a smooth-ish polyline. Points are placed on a fixed
 * viewBox so the chart scales with its card, and the caller keeps the same
 * figures in a collapsible table underneath.
 */
function revenuePoints(
  daily: Array<{ day: string; revenue: number; orders: number }>,
  max: number,
): Array<{ x: number; y: number; row: (typeof daily)[number] }> {
  if (daily.length === 0) return []
  // Inset by the same amount on both sides, so the first and last points sit
  // inside the plot instead of being clipped by its edges, and the date labels
  // under the chart start and end where the line does.
  const insetX = 14
  const top = CHART_TOP
  const bottom = CHART_BOTTOM
  const width = CHART_WIDTH - insetX * 2
  return daily.map((row, index) => ({
    x: daily.length === 1 ? CHART_WIDTH / 2 : insetX + (index / (daily.length - 1)) * width,
    y: bottom - (Math.max(0, row.revenue) / max) * (bottom - top),
    row,
  }))
}

/**
 * A smooth line THROUGH every point (a cardinal spline), so the day markers
 * sit on the curve instead of floating beside it. Each segment's control
 * points are clamped to the segment's own y range, so a spiky day bends the
 * line without a fake dip below zero or a bulge above the highest day.
 */
function linePath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M${points[0].x},${points[0].y}`
  const clampY = (value: number, from: number, to: number) =>
    Math.min(Math.max(value, Math.min(from, to)), Math.max(from, to))
  let path = `M${points[0].x},${points[0].y}`
  for (let index = 0; index < points.length - 1; index += 1) {
    const before = points[index - 1] ?? points[index]
    const from = points[index]
    const to = points[index + 1]
    const after = points[index + 2] ?? to
    const control1x = from.x + (to.x - before.x) / 6
    const control1y = clampY(from.y + (to.y - before.y) / 6, from.y, to.y)
    const control2x = to.x - (after.x - from.x) / 6
    const control2y = clampY(to.y - (after.y - from.y) / 6, from.y, to.y)
    path += ` C${control1x},${control1y} ${control2x},${control2y} ${to.x},${to.y}`
  }
  return path
}

function areaPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return ''
  const first = points[0]
  const last = points[points.length - 1]
  const baseline = CHART_BOTTOM
  return `${linePath(points)} L${last.x},${baseline} L${first.x},${baseline} Z`
}

const DONUT_SIZE = 200
const DONUT_CENTER = DONUT_SIZE / 2
const DONUT_R_OUTER = 96
const DONUT_R_INNER = 62
/** Visible gap between slices, in radians. */
const DONUT_GAP = 0.03
/** Distance between the hovered slice and its callout, in viewBox units. */
const DONUT_TIP_MARGIN = 14

type DonutSlice = { key: string; label: string; value: number; colour: string }

/**
 * A donut drawn the same way as the calculator donuts: hovering a slice pops
 * it out and shows a callout with the slice's name, its value and its share,
 * placed just outside the slice on the side it faces. The legend and the table
 * on the page repeat every number, so the ring is never the only source of a
 * figure. Both admin donuts use it: top designs and fulfilment status.
 */
function ProductDonut({
  slices,
  total,
  centreValue,
  centreLabel,
  ariaLabel,
  viewsLabel,
  testId = 'admin-analytics-top-designs-donut',
}: {
  slices: DonutSlice[]
  total: number
  centreValue: string
  centreLabel: string
  ariaLabel: string
  viewsLabel: string
  testId?: string
}) {
  const [active, setActive] = useState<number | null>(null)
  const [hovering, setHovering] = useState(false)
  const tooltipRef = useRef<HTMLDivElement | null>(null)
  const segments = donutSegments(slices.map((slice) => slice.value))
  const showTooltip = useTooltipPresence(hovering && active !== null)
  useDonutTooltipClamp(tooltipRef, showTooltip && active !== null ? active : null)

  const activeSlice = active !== null ? slices[active] : null
  const activeSegment = active !== null ? segments[active] : null
  const activeAngle = activeSegment
    ? midAngle(activeSegment.startAngle, activeSegment.endAngle)
    : null

  let tipSide: 'left' | 'right' | 'top' | 'bottom' = 'top'
  let tipLeft = 50
  let tipTop = 50
  if (activeAngle !== null) {
    const cos = Math.cos(activeAngle)
    const sin = Math.sin(activeAngle)
    const px = DONUT_CENTER + DONUT_R_OUTER * cos
    const py = DONUT_CENTER + DONUT_R_OUTER * sin
    if (Math.abs(cos) >= Math.abs(sin)) {
      if (cos >= 0) {
        tipSide = 'left'
        tipLeft = ((px + DONUT_TIP_MARGIN) / DONUT_SIZE) * 100
        tipTop = (py / DONUT_SIZE) * 100
      } else {
        tipSide = 'right'
        tipLeft = ((px - DONUT_TIP_MARGIN) / DONUT_SIZE) * 100
        tipTop = (py / DONUT_SIZE) * 100
      }
    } else if (sin >= 0) {
      tipSide = 'top'
      tipTop = ((py + DONUT_TIP_MARGIN) / DONUT_SIZE) * 100
      tipLeft = (px / DONUT_SIZE) * 100
    } else {
      tipSide = 'bottom'
      tipTop = ((py - DONUT_TIP_MARGIN) / DONUT_SIZE) * 100
      tipLeft = (px / DONUT_SIZE) * 100
    }
  }

  return (
    <div className="relative h-48 w-48 shrink-0" data-testid={testId}>
      <svg
        viewBox={`0 0 ${DONUT_SIZE} ${DONUT_SIZE}`}
        className="h-full w-full"
        role="img"
        aria-label={ariaLabel}
        direction="ltr"
      >
        {total === 0 && (
          <circle
            cx={DONUT_CENTER}
            cy={DONUT_CENTER}
            r={(DONUT_R_OUTER + DONUT_R_INNER) / 2}
            fill="var(--surface-soft)"
          />
        )}
        {segments.map((segment, index) => {
          const insetStart = segment.startAngle + (segment.fraction > 0 ? DONUT_GAP / 2 : 0)
          const insetEnd = segment.endAngle - (segment.fraction > 0 ? DONUT_GAP / 2 : 0)
          if (insetEnd <= insetStart) return null
          const slice = slices[index]
          const isActive = hovering && active === index
          return (
            <g
              key={slice.key}
              className={`mix-slice${isActive ? ' mix-slice-active' : ''}`}
              style={{ transformOrigin: `${DONUT_CENTER}px ${DONUT_CENTER}px` }}
              onMouseEnter={() => {
                setActive(index)
                setHovering(true)
              }}
              onMouseLeave={() => setHovering(false)}
            >
              <path
                d={arcPath(
                  DONUT_CENTER,
                  DONUT_CENTER,
                  DONUT_R_OUTER,
                  DONUT_R_INNER,
                  insetStart,
                  insetEnd,
                )}
                fill={slice.colour}
              />
            </g>
          )
        })}
        <text
          x={DONUT_CENTER}
          y={DONUT_CENTER}
          dy="-0.5em"
          textAnchor="middle"
          className="text-[15px] font-bold tabular-nums"
          fill="var(--ink)"
        >
          {centreValue}
        </text>
        <text
          x={DONUT_CENTER}
          y={DONUT_CENTER}
          dy="1.1em"
          textAnchor="middle"
          className="text-[10px]"
          fill="var(--ink-muted)"
        >
          {centreLabel}
        </text>
      </svg>

      {showTooltip && activeSlice && activeAngle !== null && (
        <div
          ref={tooltipRef}
          className="chart-tooltip mix-slice-tooltip"
          data-open={hovering}
          role="status"
          data-side={tipSide}
          style={{ left: `${svgRound(tipLeft)}%`, top: `${svgRound(tipTop)}%` }}
        >
          <strong>{activeSlice.label}</strong>
          <span>
            {new Intl.NumberFormat().format(activeSlice.value)} {viewsLabel}
            <span className="tooltip-dot-separator">·</span>
            {percent(activeSlice.value, total)}
          </span>
        </div>
      )}
    </div>
  )
}

/**
 * The shop dashboard. A KPI strip answers "how much and how many", an area
 * chart shows the daily shape, donuts split fulfilment status and product
 * views, and a funnel graph shows where visitors drop off. Every chart states
 * its numbers in text too, so nothing is chart-only.
 *
 * Counters and orders are separate reads: the counters carry views and bag
 * adds, the orders carry revenue and status. Both use the same window, chosen
 * with ordinary links so the range survives a reload.
 */
export function AdminAnalytics({
  summary,
  orderStats,
  productNames,
}: {
  summary: ShopAnalyticsSummary | null
  orderStats: ShopOrderStats | null
  productNames: Record<string, string>
}) {
  const { t, i18n } = useTranslation()
  const pathname = usePathname()
  const [params] = useSearchParams()
  const gradientId = useId().replace(/:/g, '')
  const isEnglish = i18n.language.startsWith('en')
  const dateFormatter = new Intl.DateTimeFormat(isEnglish ? 'en-GB' : 'he-IL', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
  })
  // The window header and the table spell out the year; the chart axis keeps
  // the short form so seven labels still fit.
  const rangeFormatter = new Intl.DateTimeFormat(isEnglish ? 'en-GB' : 'he-IL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  })

  function rangeHref(days: number): string {
    const next = new URLSearchParams(params.toString())
    next.set('days', String(days))
    next.delete('page')
    return `${pathname}?${next.toString()}`
  }

  function exportCsv() {
    if (!summary) return
    const rows: Array<Array<string | number>> = [
      [t('shop.admin.analytics.title'), summary.since, summary.until, `${summary.days}d`],
      [],
      [t('shop.admin.analytics.revenue'), orderStats?.revenue ?? ''],
      [t('shop.admin.analytics.orders'), orderStats?.orders ?? ''],
      [t('shop.admin.analytics.averageOrderValue'), orderStats?.averageOrderValue ?? ''],
      [t('shop.admin.analytics.views'), summary.totals.product_view],
      [t('shop.admin.analytics.addToBag'), summary.totals.add_to_bag],
      [t('shop.admin.analytics.checkouts'), summary.totals.checkout_start],
      [t('shop.admin.analytics.purchases'), summary.totals.purchase],
      [],
      [t('shop.admin.analytics.conversionTitle')],
      [
        t('shop.admin.analytics.viewToBag'),
        percent(summary.totals.add_to_bag, summary.totals.product_view),
      ],
      [
        t('shop.admin.analytics.bagToPurchase'),
        percent(summary.totals.purchase, summary.totals.add_to_bag),
      ],
      [
        t('shop.admin.analytics.viewToPurchase'),
        percent(summary.totals.purchase, summary.totals.product_view),
      ],
      [],
      [t('shop.admin.analytics.statusTitle')],
      ...(orderStats
        ? SHOP_FULFILLMENT_STATUSES.map((status) => [
            t(`shop.admin.statuses.${status}`),
            orderStats.statusCounts[status],
          ])
        : []),
      [],
      [t('shop.admin.analytics.dailyTitle')],
      [
        t('shop.admin.analytics.day'),
        t('shop.admin.analytics.orders'),
        t('shop.admin.analytics.revenue'),
      ],
      ...(orderStats?.daily.map((row) => [row.day, row.orders, row.revenue]) ?? []),
      [],
      [
        t('shop.admin.analytics.design'),
        t('shop.admin.analytics.views'),
        t('shop.admin.analytics.addToBag'),
      ],
      ...summary.topDesigns.map((row) => [
        productNames[row.productId] ?? findShopDesign(row.productId)?.name ?? row.productId,
        row.views,
        row.addToBag,
      ]),
    ]
    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
    // The BOM keeps Hebrew readable when the file opens in Excel.
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `shop-analytics-${summary.since}-${summary.until}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  if (!summary) {
    return (
      <section
        className="mt-6 rounded-xl border border-line-soft bg-surface-card p-5"
        data-testid="admin-analytics"
        data-state="unavailable"
      >
        <h2 className="text-base font-semibold text-ink">{t('shop.admin.analytics.title')}</h2>
        <p className="mt-2 text-sm text-ink-muted" role="status">
          {t('shop.admin.analytics.unavailable')}
        </p>
      </section>
    )
  }

  const metrics = [
    {
      key: 'revenue',
      value: orderStats ? formatCurrency(orderStats.revenue) : '-',
      hint: t('shop.admin.analytics.revenueHint'),
      testid: 'admin-analytics-revenue',
    },
    {
      key: 'orders',
      value: orderStats?.orders ?? '-',
      hint: t('shop.admin.analytics.ordersHint'),
      testid: 'admin-analytics-orders',
    },
    {
      key: 'averageOrderValue',
      value: orderStats ? formatCurrency(orderStats.averageOrderValue) : '-',
      hint: t('shop.admin.analytics.aovHint'),
      testid: 'admin-analytics-aov',
    },
    {
      key: 'views',
      value: summary.totals.product_view,
      hint: t('shop.admin.analytics.viewsHint'),
      testid: 'admin-analytics-views',
    },
  ] as const

  const funnelSteps = [
    {
      key: 'views',
      field: 'product_view',
      value: summary.totals.product_view,
      colour: '#3b82f6',
      tint: 'rgba(59, 130, 246, 0.14)',
    },
    {
      key: 'addToBag',
      field: 'add_to_bag',
      value: summary.totals.add_to_bag,
      colour: '#0f766e',
      tint: 'rgba(15, 118, 110, 0.14)',
    },
    {
      key: 'checkouts',
      field: 'checkout_start',
      value: summary.totals.checkout_start,
      colour: '#d97706',
      tint: 'rgba(217, 119, 6, 0.14)',
    },
    {
      key: 'purchases',
      field: 'purchase',
      value: summary.totals.purchase,
      colour: '#2f9e6f',
      tint: 'rgba(47, 158, 111, 0.14)',
    },
  ] as const
  // One line per stage over the days of the window. All four lines share one y
  // scale, so the height of each line is the volume of that stage and the gap
  // between lines is the drop-off. Time runs the way the text runs: the first
  // day sits on the right in Hebrew and on the left in English.
  const FUNNEL_HEIGHT = 220
  const FUNNEL_PAD = { top: 16, side: 8, bottom: 10 }
  const funnelRightToLeft = i18n.dir() === 'rtl'
  const funnelDays = summary.daily
  // Each line is scaled to its own peak, so a stage with a tenth of the volume
  // of the one above it is still readable instead of a flat line on the floor.
  const funnelPeaks = Object.fromEntries(
    funnelSteps.map((step) => [
      step.field,
      Math.max(1, ...funnelDays.map((row) => row[step.field])),
    ]),
  ) as Record<(typeof funnelSteps)[number]['field'], number>
  const funnelX = (index: number) => {
    const span = CHART_WIDTH - FUNNEL_PAD.side * 2
    const offset =
      FUNNEL_PAD.side +
      (funnelDays.length <= 1 ? span / 2 : (index / (funnelDays.length - 1)) * span)
    return funnelRightToLeft ? CHART_WIDTH - offset : offset
  }
  const funnelY = (value: number, peak: number) =>
    FUNNEL_HEIGHT -
    FUNNEL_PAD.bottom -
    (Math.max(0, value) / peak) * (FUNNEL_HEIGHT - FUNNEL_PAD.top - FUNNEL_PAD.bottom)
  const funnelArea = (series: Array<{ x: number; y: number }>): string => {
    if (series.length === 0) return ''
    const bottom = FUNNEL_HEIGHT - FUNNEL_PAD.bottom
    const first = series[0]
    const last = series[series.length - 1]
    return `${linePath(series)} L${last.x},${bottom} L${first.x},${bottom} Z`
  }
  const funnelLines = funnelSteps.map((step) => {
    const peak = funnelPeaks[step.field]
    const series = funnelDays.map((row, index) => ({
      x: funnelX(index),
      y: funnelY(row[step.field], peak),
      day: row.day,
      value: row[step.field],
    }))
    // The best day of this stage, labelled on the graph: each line has its own
    // scale, so one shared axis figure would be wrong for three of the four.
    const best = series.reduce(
      (winner, point) => (point.value > winner.value ? point : winner),
      series[0],
    )
    return { ...step, series, path: linePath(series), area: funnelArea(series), best }
  })
  const funnelFirstDay = funnelDays[0]?.day
  const funnelLastDay = funnelDays[funnelDays.length - 1]?.day
  const daily = orderStats?.daily ?? []
  const dailyMax = Math.max(1, ...daily.map((row) => row.revenue))
  const points = revenuePoints(daily, dailyMax)
  const totalOrders = orderStats?.orders ?? 0
  const topViews = summary.topDesigns.reduce((sum, row) => sum + row.views, 0)
  const statusSlices: DonutSlice[] = SHOP_FULFILLMENT_STATUSES.map((status) => ({
    key: status,
    label: t(`shop.admin.statuses.${status}`),
    value: orderStats?.statusCounts[status] ?? 0,
    colour: STATUS_COLOURS[status],
  }))
  const designName = (productId: string) =>
    productNames[productId] ?? findShopDesign(productId)?.name ?? productId
  const productSlices: DonutSlice[] = summary.topDesigns.map((row, index) => ({
    key: row.productId,
    label: designName(row.productId),
    value: row.views,
    colour: PRODUCT_COLOURS[index % PRODUCT_COLOURS.length],
  }))

  return (
    <section
      className="mt-6 rounded-2xl border border-line-soft bg-surface-card p-5 shadow-[0_1px_2px_rgba(15,23,42,0.05)] sm:p-6"
      data-testid="admin-analytics"
      data-state="ready"
      data-days={summary.days}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-ink">{t('shop.admin.analytics.title')}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm text-ink-muted" dir="ltr">
            {rangeFormatter.format(new Date(`${summary.since}T00:00:00Z`))} -{' '}
            {rangeFormatter.format(new Date(`${summary.until}T00:00:00Z`))}
          </p>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-raised px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft"
            data-testid="admin-analytics-export"
          >
            <FaDownload className="h-3 w-3" aria-hidden />
            {t('shop.admin.analytics.exportCsv')}
          </button>
        </div>
      </div>

      <nav
        className="mt-4 flex flex-wrap items-center gap-2"
        aria-label={t('shop.admin.analytics.rangeLabel')}
        data-testid="admin-analytics-range"
      >
        {RANGES.map((days) => {
          const active = summary.days === days
          return (
            <a
              key={days}
              href={rangeHref(days)}
              aria-current={active ? 'true' : undefined}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                active
                  ? 'border-ink bg-ink text-surface-card'
                  : 'border-line-strong bg-surface-card text-ink hover:bg-surface-soft'
              }`}
              data-testid={`admin-analytics-range-${days}`}
            >
              {t(`shop.admin.analytics.range${days}`)}
            </a>
          )
        })}
      </nav>

      {/* KPI strip: the four numbers an owner checks first. */}
      <dl className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map((metric, index) => (
          <div
            key={metric.key}
            className="relative overflow-hidden rounded-xl border border-line-soft bg-gradient-to-br from-surface-card to-surface-soft px-4 py-3.5"
            data-testid={metric.testid}
          >
            <span
              aria-hidden
              className="absolute inset-y-0 start-0 w-1"
              style={{
                background:
                  index === 0
                    ? 'var(--admin-accent)'
                    : index === 1
                      ? '#7c5cd6'
                      : index === 2
                        ? '#e0a93a'
                        : '#2f9e6f',
              }}
            />
            <dt className="text-sm text-ink-muted">{t(`shop.admin.analytics.${metric.key}`)}</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums text-ink">{metric.value}</dd>
            <p className="mt-0.5 text-[11px] text-ink-muted">{metric.hint}</p>
          </div>
        ))}
      </dl>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {/* Daily revenue: an area line chart, with the numbers in a table. */}
        <div
          className="rounded-xl border border-line-soft bg-gradient-to-br from-surface-card to-surface-soft p-4"
          data-testid="admin-analytics-daily-chart"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-base font-semibold text-ink">
              {t('shop.admin.analytics.dailyTitle')}
            </h3>
            {daily.length > 0 && (
              <span className="rounded-full border border-line-soft bg-surface-card px-2.5 py-1 text-[11px] font-semibold tabular-nums text-ink">
                max {formatCurrency(dailyMax)}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-muted">{t('shop.admin.analytics.dailyIntro')}</p>
          {daily.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">{t('shop.admin.analytics.noActivity')}</p>
          ) : (
            <>
              <div className="relative mt-3 flex gap-2">
                {/* Money on the axis, so the height of the line means a figure
                    and not only a shape. Numbers stay LTR in both languages. */}
                <div
                  className="flex shrink-0 flex-col justify-between py-1 text-[10px] tabular-nums text-ink-muted"
                  dir="ltr"
                  aria-hidden
                >
                  <span>{formatCurrency(dailyMax)}</span>
                  <span>{formatCurrency(Math.round(dailyMax / 2))}</span>
                  <span>{formatCurrency(0)}</span>
                </div>
                <div className="relative min-w-0 flex-1">
                <svg
                  viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
                  className="h-auto w-full overflow-visible"
                  role="img"
                  aria-label={t('shop.admin.analytics.dailyTitle')}
                >
                  <defs>
                    <linearGradient id={`rev-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--admin-accent)" stopOpacity="0.38" />
                      <stop offset="70%" stopColor="var(--admin-accent)" stopOpacity="0.08" />
                      <stop offset="100%" stopColor="var(--admin-accent)" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {/* Three faint rules at the three axis figures: the top day,
                      half of it, and zero. A full grid made the small chart
                      look like a spreadsheet. */}
                  {[CHART_TOP, (CHART_TOP + CHART_BOTTOM) / 2, CHART_BOTTOM].map((y) => (
                    <line
                      key={y}
                      x1="0"
                      x2={CHART_WIDTH}
                      y1={y}
                      y2={y}
                      stroke="var(--line-soft)"
                      strokeWidth="1"
                      strokeDasharray="1 5"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                  <path d={areaPath(points)} fill={`url(#rev-${gradientId})`} />
                  <path
                    d={linePath(points)}
                    fill="none"
                    stroke="var(--admin-accent)"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  {/* One marker per day, on the line it belongs to. Each one
                      carries its own day, revenue and order count as a title,
                      so the shape is readable without a separate legend. */}
                  {points.map((point) => (
                    <circle
                      key={point.row.day}
                      cx={point.x}
                      cy={point.y}
                      r="2.75"
                      fill="var(--admin-accent)"
                      stroke="var(--surface-card)"
                      strokeWidth="1.5"
                      vectorEffect="non-scaling-stroke"
                    >
                      <title>
                        {`${dateFormatter.format(new Date(`${point.row.day}T00:00:00Z`))} · ${formatCurrency(point.row.revenue)} · ${point.row.orders}`}
                      </title>
                    </circle>
                  ))}
                </svg>
                {/* The amount above every dot, so a day can be read without a
                    hover. A month of daily figures would collide, so longer
                    ranges keep the best day only and leave the rest to the
                    points' titles and the table. */}
                <div className="pointer-events-none absolute inset-0">
                  {points.map((point) => {
                    const isPeak = point.row.revenue === dailyMax
                    if (points.length > 12 && !isPeak) return null
                    return (
                      <span
                        key={point.row.day}
                        className={`absolute -translate-x-1/2 -translate-y-full whitespace-nowrap text-[9px] font-semibold tabular-nums ${
                          isPeak ? 'text-ink' : 'text-ink-muted'
                        }`}
                        style={{
                          left: `${(point.x / CHART_WIDTH) * 100}%`,
                          // A few pixels above the dot, so the amount never
                          // sits on the marker itself.
                          top: `calc(${(point.y / CHART_HEIGHT) * 100}% - 6px)`,
                        }}
                        data-testid="admin-analytics-daily-value"
                      >
                        {formatCurrency(point.row.revenue)}
                      </span>
                    )
                  })}
                </div>
                </div>
              </div>
              <p className="mt-1 flex justify-between px-1.5 text-[11px] text-ink-muted" dir="ltr">
                <span>{dateFormatter.format(new Date(`${daily[0].day}T00:00:00Z`))}</span>
                <span>
                  {dateFormatter.format(new Date(`${daily[daily.length - 1].day}T00:00:00Z`))}
                </span>
              </p>
              <div className="mt-3 text-sm text-ink-muted">
                <p className="font-semibold text-ink">{t('shop.admin.analytics.tableView')}</p>
                <div className="mt-2">
                  {/* One padding pair on every cell, header and body alike, so
                      each figure sits under its own heading. The date keeps
                      LTR digits inside a span: putting dir on the cell flipped
                      that column's alignment away from its header. */}
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="text-ink-muted">
                        <th scope="col" className="px-2 py-1 text-start font-medium">
                          {t('shop.admin.analytics.day')}
                        </th>
                        <th scope="col" className="px-2 py-1 text-end font-medium">
                          {t('shop.admin.analytics.orders')}
                        </th>
                        <th scope="col" className="px-2 py-1 text-end font-medium">
                          {t('shop.admin.analytics.revenue')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {daily.map((row) => (
                        <tr key={row.day} className="border-t border-line-soft">
                          <td className="px-2 py-1 text-start">
                            <span dir="ltr">
                              {rangeFormatter.format(new Date(`${row.day}T00:00:00Z`))}
                            </span>
                          </td>
                          <td className="px-2 py-1 text-end tabular-nums">{row.orders}</td>
                          <td className="px-2 py-1 text-end tabular-nums">
                            {formatCurrency(row.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Fulfilment donut: status split with a text legend. */}
        <div
          className="flex flex-col rounded-xl border border-line-soft bg-gradient-to-br from-surface-card to-surface-soft p-4"
          data-testid="admin-analytics-status-chart"
        >
          <h3 className="text-base font-semibold text-ink">
            {t('shop.admin.analytics.statusTitle')}
          </h3>
          <p className="text-sm text-ink-muted">{t('shop.admin.analytics.statusIntro')}</p>
          <div className="flex flex-1 flex-col items-center gap-4 pt-10">
            {/* The same donut the top designs use, so every slice here answers
                a hover with its status, its order count and its share. */}
            <ProductDonut
              slices={statusSlices}
              total={totalOrders}
              centreValue={String(totalOrders)}
              centreLabel={t('shop.admin.analytics.orders')}
              ariaLabel={t('shop.admin.analytics.statusTitle')}
              viewsLabel={t('shop.admin.analytics.orders')}
              testId="admin-analytics-status-donut"
            />
            <ul className="w-full min-w-0 space-y-4 text-base">
              {SHOP_FULFILLMENT_STATUSES.map((status) => {
                const count = orderStats?.statusCounts[status] ?? 0
                const share = totalOrders > 0 ? (count / totalOrders) * 100 : 0
                return (
                  <li key={status}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2 text-ink">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: STATUS_COLOURS[status] }}
                        />
                        <span className="truncate">{t(`shop.admin.statuses.${status}`)}</span>
                      </span>
                      <span className="inline-flex min-w-24 shrink-0 items-baseline justify-end gap-3 tabular-nums text-ink-muted">
                        <span>{count}</span>
                        <span aria-hidden="true">·</span>
                        <span>{percent(count, totalOrders)}</span>
                      </span>
                    </div>
                    {/* A thin bar per status: the same split as the donut, so
                        the card keeps its height when the table below is long. */}
                    <span
                      aria-hidden="true"
                      className="mt-2 block h-2 overflow-hidden rounded-full bg-line-soft"
                    >
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${share}%`,
                          backgroundColor: STATUS_COLOURS[status],
                        }}
                      />
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
                    {/* A total row in the same shape as the status rows above it. */}
          <div
            className="mt-3 flex items-center justify-between gap-3 border-t border-line-soft pt-3 text-base"
            data-testid="admin-analytics-not-shipped"
          >
            <span className="font-medium text-ink">{t('shop.admin.analytics.notShipped')}</span>
            <span className="font-semibold tabular-nums text-ink-muted">
              {(orderStats?.statusCounts.unfulfilled ?? 0) +
                (orderStats?.statusCounts.packed ?? 0)}
            </span>
          </div>
        </div>
      </div>

      <div
        className="mt-5 overflow-hidden rounded-xl border border-line-soft bg-gradient-to-br from-surface-card to-surface-soft p-4"
        data-testid="admin-analytics-funnel-chart"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-base font-semibold text-ink">
            {t('shop.admin.analytics.funnelTitle')}
          </h3>
          <span className="rounded-full border border-line-strong bg-surface-card px-3.5 py-1.5 text-sm font-semibold tabular-nums text-ink">
            {t('shop.admin.analytics.viewToPurchase')}:{' '}
            {percent(summary.totals.purchase, summary.totals.product_view)}
          </span>
        </div>
        <p className="mt-1 text-sm text-ink-muted">{t('shop.admin.analytics.funnelIntro')}</p>
        {/* One graph, four lines: a line per stage over the days of the window,
            drawn the way the calculator draws its charts, with a light dashed
            grid and a legend. The lines share one y scale, so the height of a
            line is that stage's daily volume and the gap between lines is the
            drop-off. */}
        <div className="mt-4" data-testid="admin-analytics-funnel-shape">
          <div className="flex items-stretch gap-2">
          {/* Each stage's best day is printed on the reading-start side of the
              plot, the way the daily chart keeps its axis figures outside it,
              so no amount sits on top of a line. */}
          <div
            className="relative w-12 shrink-0"
            aria-hidden
            data-testid="admin-analytics-funnel-sums"
          >
            {funnelLines.map((line) => (
              <span
                key={`peak-${line.key}`}
                className="absolute end-0 -translate-y-1/2 text-[10px] font-bold tabular-nums"
                style={{
                  top: `${(line.best.y / FUNNEL_HEIGHT) * 100}%`,
                  color: line.colour,
                }}
                data-testid={`admin-analytics-funnel-peak-${line.key}`}
              >
                {new Intl.NumberFormat(i18n.language).format(line.best.value)}
              </span>
            ))}
          </div>
          <div className="relative min-w-0 flex-1">
          <svg
            viewBox={`0 0 ${CHART_WIDTH} ${FUNNEL_HEIGHT}`}
            className="h-56 w-full"
            role="img"
            aria-label={t('shop.admin.analytics.funnelTitle')}
            preserveAspectRatio="none"
            data-testid="admin-analytics-funnel-line"
          >
            <defs>
              {funnelSteps.map((step) => (
                <linearGradient
                  key={step.key}
                  id={`funnel-${gradientId}-${step.key}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={step.colour} stopOpacity="0.24" />
                  <stop offset="100%" stopColor={step.colour} stopOpacity="0" />
                </linearGradient>
              ))}
            </defs>
            {[0.25, 0.5, 0.75].map((fraction) => (
              <line
                key={fraction}
                x1="0"
                x2={CHART_WIDTH}
                y1={FUNNEL_HEIGHT * fraction}
                y2={FUNNEL_HEIGHT * fraction}
                stroke="var(--line-soft)"
                strokeDasharray="4 6"
              />
            ))}
            {/* A soft area under each line, fading to the card colour, so the
                stages read as tinted bands instead of four bare strokes. All
                of them are drawn before any line so the fills never sit on top
                of a neighbouring stroke. */}
            {funnelLines.map((line) => (
              <path
                key={`area-${line.key}`}
                d={line.area}
                fill={`url(#funnel-${gradientId}-${line.key})`}
                data-testid={`admin-analytics-funnel-area-${line.key}`}
              />
            ))}
            {funnelLines.map((line) => (
              <g key={line.key}>
                <path
                  d={line.path}
                  fill="none"
                  stroke={line.colour}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  data-testid={`admin-analytics-funnel-${line.key}`}
                />
                {/* A wide, invisible point per day: hovering it names the day
                    and its number, which the stretched plot cannot print. */}
                {line.series.map((point) => (
                  <circle key={point.day} cx={point.x} cy={point.y} r="9" fill="transparent">
                    <title>
                      {`${t(`shop.admin.analytics.${line.key}`)} · ${dateFormatter.format(new Date(`${point.day}T00:00:00Z`))} · ${point.value}`}
                    </title>
                  </circle>
                ))}
              </g>
            ))}
          </svg>
          </div>
          </div>
          <p className="mt-1 flex justify-between text-[11px] text-ink-muted" dir="ltr">
            <span>{funnelRightToLeft ? funnelLastDay : funnelFirstDay}</span>
            <span>{funnelRightToLeft ? funnelFirstDay : funnelLastDay}</span>
          </p>
          {/* The legend carries the same colours and the stage totals, so the
              graph is never the only way to read the numbers. */}
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {funnelSteps.map((step, index) => {
              const previous = index > 0 ? funnelSteps[index - 1].value : null
              return (
                <li key={step.key} className="text-center">
                  <span className="flex items-center justify-center gap-1.5 text-sm text-ink-muted">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: step.colour }}
                    />
                    <span className="truncate">{t(`shop.admin.analytics.${step.key}`)}</span>
                  </span>
                  <span className="mt-0.5 block text-lg font-bold tabular-nums text-ink">
                    {step.value}
                  </span>
                  <span className="block text-xs tabular-nums text-ink-muted">
                    {previous === null ? '\u00a0' : percent(step.value, previous)}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      <div className="mt-5" data-testid="admin-analytics-conversions">
        <h3 className="text-base font-semibold text-ink">
          {t('shop.admin.analytics.conversionTitle')}
        </h3>
        <p className="mt-1 text-sm text-ink-muted">{t('shop.admin.analytics.conversionIntro')}</p>
        <dl className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(
            [
              {
                key: 'viewToBag',
                value: percent(summary.totals.add_to_bag, summary.totals.product_view),
              },
              {
                key: 'viewToPurchase',
                value: percent(summary.totals.purchase, summary.totals.product_view),
              },
              // Last on purpose: it is the narrowest step of the funnel, so it
              // reads as the closing figure rather than the middle one.
              {
                key: 'bagToPurchase',
                value: percent(summary.totals.purchase, summary.totals.add_to_bag),
              },
            ] as const
          ).map((row) => (
            <div
              key={row.key}
              className="rounded-xl border border-line-soft bg-gradient-to-br from-surface-card to-surface-soft px-4 py-3"
              data-testid={`admin-analytics-${row.key}`}
            >
              <dt className="text-sm text-ink-muted">{t(`shop.admin.analytics.${row.key}`)}</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-ink">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-5" data-testid="admin-analytics-top-designs-section">
        <h3 className="text-base font-semibold text-ink">{t('shop.admin.analytics.topDesigns')}</h3>
        <p className="mt-1 text-sm text-ink-muted">{t('shop.admin.analytics.topDesignsIntro')}</p>
        {/* The table takes the start column and the donut the end one; the
            order classes keep the two sides swapped without moving the
            markup. */}
        {summary.topDesigns.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">{t('shop.admin.analytics.noActivity')}</p>
        ) : (
          <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-center lg:gap-10">
            <div className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4 lg:order-2">
              <ProductDonut
                slices={productSlices}
                total={topViews}
                centreValue={new Intl.NumberFormat(i18n.language).format(topViews)}
                centreLabel={t('shop.admin.analytics.views')}
                ariaLabel={t('shop.admin.analytics.topDesigns')}
                viewsLabel={t('shop.admin.analytics.views')}
              />
              <ul className="mx-auto w-full min-w-0 space-y-1.5 text-sm sm:mx-0 sm:max-w-xs sm:flex-1">
                {summary.topDesigns.map((row, index) => (
                  <li key={row.productId} className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: PRODUCT_COLOURS[index % PRODUCT_COLOURS.length],
                      }}
                    />
                    <span className="min-w-0 truncate text-ink">{designName(row.productId)}</span>
                    <span className="shrink-0 tabular-nums text-ink-muted">
                      {percent(row.views, topViews)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            {/* No border on the table's container: its bottom edge read as one
                more line under the last row. */}
            <div className="overflow-x-auto rounded-xl bg-surface-card/60 p-2 lg:order-1">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line-soft text-start text-sm text-ink-muted">
                    <th scope="col" className="w-8 py-2 pe-1">
                      <span className="sr-only">#</span>
                    </th>
                    <th scope="col" className="py-2 pe-3 text-start font-medium">
                      {t('shop.admin.analytics.design')}
                    </th>
                    <th scope="col" className="px-3 py-2 text-end font-medium">
                      {t('shop.admin.analytics.views')}
                    </th>
                    <th scope="col" className="ps-3 py-2 text-end font-medium">
                      {t('shop.admin.analytics.addToBag')}
                    </th>
                  </tr>
                </thead>
                <tbody data-testid="admin-analytics-top-designs">
                  {summary.topDesigns.map((row, index) => (
                    <tr
                      key={row.productId}
                      className="border-b border-line-soft transition-colors last:border-0 hover:bg-surface-soft/70"
                    >
                      <td className="py-2.5 pe-1">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface-card text-[11px] font-bold tabular-nums text-ink-muted">
                          {index + 1}
                        </span>
                      </td>
                      <td className="max-w-[10rem] py-2.5 pe-3 text-ink">
                        {/* Wraps rather than truncates: an English design name
                            cut to "… You Gonna Short That" names nothing. */}
                        <span className="block leading-snug">{designName(row.productId)}</span>
                      </td>
                      <td className="px-3 py-2.5 text-end tabular-nums text-ink">
                        <span className="inline-flex min-w-20 items-baseline justify-end gap-2.5">
                          <span className="font-semibold">{row.views}</span>
                          <span className="text-[11px] text-ink-muted">
                            {percent(row.views, topViews)}
                          </span>
                        </span>
                      </td>
                      <td className="ps-3 py-2.5 text-end">
                        <span className="inline-flex min-w-8 justify-center rounded-full bg-surface-card px-2 py-0.5 text-sm font-semibold tabular-nums text-ink">
                          {row.addToBag}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
