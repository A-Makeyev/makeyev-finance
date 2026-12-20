/**
 * Pure chart geometry - axis ticks, donut arc paths and axis label
 * formatting. No DOM, no dependencies; see tests/unit/charts.test.ts.
 */

/**
 * Rounds a pixel coordinate for the DOM, to three decimals (a thousandth of a
 * pixel: invisible at any zoom).
 *
 * This exists to keep server and client renders byte-identical. The schedule
 * behind the charts runs Math.pow with fractional and negative exponents, which
 * neither the IEEE spec nor V8 requires to be correctly rounded, so Node and
 * the browser can end up a last bit apart (e.g. a bar's y as
 * 136.84585422025947 on one side and 136.8458542202594 on the other). The
 * difference cannot be seen, but React compares the attributes as written and
 * reports it as a hydration mismatch. Rounding only the geometry keeps the
 * financial figures themselves untouched.
 */
export function svgRound(value: number): number {
  if (!Number.isFinite(value)) return value
  return Math.round(value * 1000) / 1000
}

/** One chart-axis money label: sign before the digits, ₪ after them, all in
 * an LTR isolate so RTL charts cannot flip the sign to the far end. */
function axisShekel(text: string): string {
  return `\u2066${text} ₪\u2069`
}

/**
 * Short ₪ label for chart axes: 1.5M ₪ / 250K ₪ / 750 ₪ - never full digits.
 * A negative tick (the composition chart below zero) keeps its sign in front
 * of the number.
 */
export function formatAxisShekel(
  value: number,
  opts?: { compact?: boolean },
): string {
  if (!Number.isFinite(value) || value === 0) return axisShekel('0')
  const sign = value < 0 ? '-' : ''
  const magnitude = Math.abs(value)
  if (magnitude >= 1_000_000) {
    const millions = magnitude / 1_000_000
    if (opts?.compact) {
      // Whole millions only: the donut centre shows the total in a small
      // hole, and "1M ₪" / "2M ₪" already conveys the magnitude there (the
      // exact figure is in the legend below). Round, so 1.96M does not
      // print as "1.96M ₪".
      return axisShekel(`${sign}${Math.round(millions)}M`)
    }
    const text = Number.isInteger(millions) ? String(millions) : millions.toFixed(1)
    return axisShekel(`${sign}${text}M`)
  }
  if (magnitude >= 1_000) return axisShekel(`${sign}${Math.round(magnitude / 1_000)}K`)
  return axisShekel(`${sign}${Math.round(magnitude)}`)
}

/**
 * Detailed axis label for a ZOOMED axis: keeps one decimal on the K scale
 * (7.6K ₪ / 8K ₪ / 8.4K ₪). The default `formatAxisShekel` rounds every value in
 * a 7.6K-8.4K window to "8K ₪", which makes a payment-reset chart unreadable.
 */
export function formatAxisShekelDetailed(value: number): string {
  if (!Number.isFinite(value) || value === 0) return axisShekel('0')
  const sign = value < 0 ? '-' : ''
  const magnitude = Math.abs(value)
  // Trim trailing zeros so a round tick still reads "8K ₪", not "8.0K ₪",
  // while a 2.5-step tick keeps its half: "2.5K ₪" / "7.5K ₪". Without the
  // half, formatAxisShekel rounds 2,500 to "3K ₪" and 7,500 to "8K ₪", which
  // misstates the gridline by ₪500.
  if (magnitude >= 1_000_000) {
    const millions = (magnitude / 1_000_000).toFixed(2).replace(/\.?0+$/, '')
    return axisShekel(`${sign}${millions}M`)
  }
  if (magnitude >= 1_000) {
    const thousands = (magnitude / 1_000).toFixed(1).replace(/\.?0+$/, '')
    return axisShekel(`${sign}${thousands}K`)
  }
  return axisShekel(`${sign}${Math.round(magnitude)}`)
}

/**
 * Round ticks for an axis that does NOT start at zero (a zoomed payment
 * chart). Picks a nice 1/2/2.5/5×10ⁿ step for the range, then expands the
 * bounds outward to whole steps so both end labels are round. A degenerate
 * range still returns two distinct bounds, so a caller can never divide by a
 * zero span.
 */
export function niceRange(
  min: number,
  max: number,
  targetCount = 4,
): { axisMin: number; axisMax: number; ticks: number[] } {
  if (!Number.isFinite(min) || !Number.isFinite(max) || !(max > min)) {
    const upper = Number.isFinite(min) ? min + Math.max(1, Math.abs(min) * 0.01) : 1
    const lower = Number.isFinite(min) ? min : 0
    return { axisMin: lower, axisMax: upper, ticks: [lower, upper] }
  }
  const rawStep = (max - min) / Math.max(1, targetCount)
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)))
  const residual = rawStep / magnitude
  const factor = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 2.5 ? 2.5 : residual <= 5 ? 5 : 10
  const step = factor * magnitude
  const axisMin = Math.floor(min / step) * step
  const axisMax = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let tick = axisMin; tick <= axisMax + step * 1e-9; tick += step) {
    ticks.push(Number(tick.toFixed(6)))
  }
  return { axisMin, axisMax, ticks }
}

/**
 * "Nice" axis ticks from 0 to `max` (inclusive): picks a step from the
 * 1/2/2.5/5×10ⁿ families so labels stay round. Always returns 0 first, plus
 * `max` itself only when it sits on the grid or clears the last round tick
 * by at least half a step (closer labels crowd the compact chart panels).
 */
export function niceTicks(max: number, targetCount = 4): number[] {
  if (!Number.isFinite(max) || max <= 0) return [0]
  const rawStep = max / Math.max(1, targetCount)
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)))
  const residual = rawStep / magnitude
  const factor =
    residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 2.5 ? 2.5 : residual <= 5 ? 5 : 10
  const step = factor * magnitude
  const ticks: number[] = []
  for (let tick = 0; tick <= max + step * 1e-9; tick += step) {
    ticks.push(Number(tick.toFixed(6)))
  }
  // The axis can end above the last round tick - show the true max too,
  // but only when it stays legible: it must clear the last round tick by
  // at least half a step (any closer and its label crowds the
  // round one below), and its abbreviated label must differ from that
  // tick's (₪7,500 and ₪8,200 both print "₪8K", which read as the same
  // payment shown twice). Failing either check, the round tick stays the
  // top label, just shy of the plot's top edge.
  const last = ticks[ticks.length - 1]
  if (max - last >= step * 0.5 && formatAxisShekel(max) !== formatAxisShekel(last)) {
    ticks.push(Number(max.toFixed(6)))
  }
  return ticks
}

/** Smallest "nice" step (1/2/2.5/5×10ⁿ) that is >= value. */
function niceStepUp(value: number): number {
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)))
  const residual = value / magnitude
  const factor =
    residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 2.5 ? 2.5 : residual <= 5 ? 5 : 10
  return factor * magnitude
}

/** Evenly stepped gridline values 0..step × intervals (`intervals` slices). */
function axisTicks(step: number, intervals: number): number[] {
  const ticks: number[] = []
  for (let index = 0; index <= intervals; index++) {
    ticks.push(Number((index * step).toFixed(6)))
  }
  return ticks
}

/** True when any two ticks on the axis print the same abbreviated label. */
function hasDuplicateLabels(ticks: number[]): boolean {
  const labels = new Set(ticks.map((tick) => formatAxisShekel(tick)))
  return labels.size !== ticks.length
}

export interface DualAxisTicks {
  /** Left (payments) axis gridline values: 0 .. scaleMaxPayment, evenly stepped. */
  paymentTicks: number[]
  /** Right (balance) axis gridline values: same count, same row fractions. */
  balanceTicks: number[]
  /** Plot-top of the payments scale: step × intervals (>= the data max). */
  scaleMaxPayment: number
  /** Plot-top of the balance scale: step × intervals (>= the data max). */
  scaleMaxBalance: number
  /** Shared gridline interval count (each ticks array is intervals + 1 long). */
  intervals: number
}

/**
 * Grid-aligned dual-axis ticks for the amortization chart: the payments
 * scale (left) and the balance scale (right) are both cut into the same
 * number of equal intervals with round steps, and each scale top extends
 * to step × intervals, so the solid payments grid and the dashed balance
 * grid draw on the same rows instead of crossing mid-plot. The shared
 * interval count is searched around `targetCount` (2..7) and ranked by: no
 * duplicated axis labels first (e.g. step-500 grids print 1,500 and 2,000
 * both as "₪2K"), then the worse axis' headroom (scale top / data max - keeps the data filling
 * the plot), then closeness to the target, then fewer gridlines. Every
 * candidate guarantees scaleMax >= its data max, so no series clips above
 * the top gridline. Returns null when either max is unusable; the caller
 * then falls back to two independent niceTicks scales (grids may cross,
 * as before).
 */
export function alignedDualTicks(
  maxPayment: number,
  maxBalance: number,
  targetCount = 4,
): DualAxisTicks | null {
  const usable = (max: number) => Number.isFinite(max) && max > 0
  if (!usable(maxPayment) || !usable(maxBalance)) return null
  let best: DualAxisTicks | null = null
  let bestHeadroom = Number.POSITIVE_INFINITY
  let bestDistance = Number.POSITIVE_INFINITY
  for (let intervals = 2; intervals <= 7; intervals++) {
    const stepPayment = niceStepUp(maxPayment / intervals)
    const stepBalance = niceStepUp(maxBalance / intervals)
    const scaleMaxPayment = stepPayment * intervals
    const scaleMaxBalance = stepBalance * intervals
    const paymentTicks = axisTicks(stepPayment, intervals)
    const balanceTicks = axisTicks(stepBalance, intervals)
    if (hasDuplicateLabels(paymentTicks) || hasDuplicateLabels(balanceTicks)) continue
    // Headroom is bounded (< 2) because a nice step is under 2× the value
    // it was snapped from, so an absolute epsilon is a safe tie window.
    const headroom = Math.max(scaleMaxPayment / maxPayment, scaleMaxBalance / maxBalance)
    const distance = Math.abs(intervals - targetCount)
    const better =
      headroom < bestHeadroom - 1e-9 || (headroom <= bestHeadroom + 1e-9 && distance < bestDistance)
    if (better) {
      bestHeadroom = headroom
      bestDistance = distance
      best = { paymentTicks, balanceTicks, scaleMaxPayment, scaleMaxBalance, intervals }
    }
  }
  return best
}

export interface DonutSegmentInput {
  value: number
}

export interface DonutSegment {
  /** Slice share of the total, 0-1 (0 when the total is 0). */
  fraction: number
  startAngle: number
  endAngle: number
}

/**
 * Slices a donut into angular segments (radians, starting at 12 o'clock,
 * clockwise). Angles are already gap-ready: the component insets each slice
 * when drawing. A total of 0 yields no segments.
 */
export function donutSegments(values: number[]): DonutSegment[] {
  const total = values.reduce((sum, value) => sum + Math.max(0, value), 0)
  if (total <= 0) return []
  let cursor = -Math.PI / 2 // start at 12 o'clock
  return values.map((value) => {
    const fraction = Math.max(0, value) / total
    const sweep = fraction * Math.PI * 2
    const segment = { fraction, startAngle: cursor, endAngle: cursor + sweep }
    cursor += sweep
    return segment
  })
}

/**
 * SVG path for a donut slice between two radii. `endAngle - startAngle` is
 * clamped just under a full turn so a 100% slice still renders (a full-circle
 * arc with equal endpoints would draw nothing).
 */
export function arcPath(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startAngle: number,
  endAngle: number,
): string {
  const sweep = endAngle - startAngle
  const clampedEnd = sweep >= Math.PI * 2 ? startAngle + Math.PI * 2 - 1e-4 : endAngle
  // Every point goes through svgRound for the same reason as svgRound itself:
  // cos/sin are not required to be correctly rounded, so a path built from them
  // can differ in the last bit between the Node render and the browser one.
  const x0 = svgRound(cx + rOuter * Math.cos(startAngle))
  const y0 = svgRound(cy + rOuter * Math.sin(startAngle))
  const x1 = svgRound(cx + rOuter * Math.cos(clampedEnd))
  const y1 = svgRound(cy + rOuter * Math.sin(clampedEnd))
  const x2 = svgRound(cx + rInner * Math.cos(clampedEnd))
  const y2 = svgRound(cy + rInner * Math.sin(clampedEnd))
  const x3 = svgRound(cx + rInner * Math.cos(startAngle))
  const y3 = svgRound(cy + rInner * Math.sin(startAngle))
  const largeArc = clampedEnd - startAngle > Math.PI ? 1 : 0
  return [
    `M ${x0} ${y0}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x1} ${y1}`,
    `L ${x2} ${y2}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${x3} ${y3}`,
    'Z',
  ].join(' ')
}

/** Mid-angle of a slice - used to place percentage labels. */
export function midAngle(startAngle: number, endAngle: number): number {
  return (startAngle + endAngle) / 2
}

/**
 * Rotation (degrees) for a share printed along a slice's radius. Normalising
 * into the readable half of the circle keeps the number from rendering upside
 * down on the left-hand slices while its baseline still follows the radius.
 * Thin slices use this because a flat label would spill past their narrow arc.
 */
export function radialLabelAngle(mid: number): number {
  let degrees = (mid * 180) / Math.PI
  while (degrees > 90) degrees -= 180
  while (degrees < -90) degrees += 180
  return degrees
}

export interface XTick {
  /** Row index the tick sits on. */
  index: number
  /** Axis label text, or null for a small unlabeled (minor) tick. */
  label: string | null
}

/**
 * Evenly spaced x-axis ticks: every period when there is room (up to 18
 * rows), otherwise every 2nd row with minor ticks between; monthly rows
 * label the year boundaries (every 12th month) with minor ticks at the
 * half-year. Labels are bare numbers - "שנה" lives in the tooltip/title.
 */
/**
 * How many periods between labeled ticks: every one up to 18, every 2nd up to
 * 40, then roughly a dozen labels across the horizon. Shared by both
 * granularities, so the same term gets the same label density whichever tab
 * the reader is on.
 */
function labelStep(count: number): number {
  return count <= 18 ? 1 : count <= 40 ? 2 : Math.ceil(count / 12)
}

export function xAxisTicks(count: number, monthly: boolean): XTick[] {
  const ticks: XTick[] = []
  if (monthly) {
    // Points are months, but only year boundaries can carry a label: month
    // numbers 1-360 would be unreadable, and the table already has its own
    // "total months" column. The step is the YEARS one, so a 30-year horizon
    // is labeled 1, 3, 5... in either tab instead of 30 crowded labels here
    // and 15 there. Every 6th month keeps an unlabeled tick.
    const yearStep = labelStep(Math.ceil(count / 12))
    for (let index = 0; index < count; index++) {
      const month = index + 1
      if (month % 12 === 0) {
        const year = month / 12
        ticks.push({ index, label: (year - 1) % yearStep === 0 ? String(year) : null })
      } else if (month % 6 === 0) {
        ticks.push({ index, label: null })
      }
    }
    return ticks
  }
  const step = labelStep(count)
  for (let index = 0; index < count; index++) {
    if (index % step === 0) ticks.push({ index, label: String(index + 1) })
    else if (step > 1) ticks.push({ index, label: null })
  }
  return ticks
}
