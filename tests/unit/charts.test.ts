import { describe, expect, it } from 'vitest'
import {
  alignedDualTicks,
  arcPath,
  donutSegments,
  formatAxisShekel,
  formatAxisShekelDetailed,
  midAngle,
  radialLabelAngle,
  niceRange,
  niceTicks,
  svgRound,
  xAxisTicks,
} from '../../src/lib/charts'

describe('svgRound', () => {
  it('keeps three decimals and drops the rest', () => {
    expect(svgRound(136.84585422025947)).toBe(136.846)
    expect(svgRound(23.848000000000003)).toBe(23.848)
    expect(svgRound(256)).toBe(256)
    expect(svgRound(0)).toBe(0)
  })

  it('makes a last-bit difference render identically on both sides', () => {
    // The reported hydration mismatch: the same bar's y, a ULP apart after the
    // schedule's Math.pow landed differently in Node and the browser. Both must
    // now serialize to the same attribute.
    const server = 136.84585422025947
    const client = 136.8458542202594
    expect(server).not.toBe(client)
    expect(svgRound(server)).toBe(svgRound(client))
  })

  it('leaves non-finite values alone rather than producing NaN', () => {
    expect(svgRound(Number.NaN)).toBeNaN()
    expect(svgRound(Number.POSITIVE_INFINITY)).toBe(Number.POSITIVE_INFINITY)
  })
})

const money = (text: string) => `\u2066${text} ₪\u2069`

describe('formatAxisShekel', () => {
  it('abbreviates millions, thousands and plain shekels', () => {
    expect(formatAxisShekel(1_500_000)).toBe(money('1.5M'))
    expect(formatAxisShekel(1_000_000)).toBe(money('1M'))
    expect(formatAxisShekel(250_000)).toBe(money('250K'))
    expect(formatAxisShekel(750)).toBe(money('750'))
    expect(formatAxisShekel(0)).toBe(money('0'))
  })

  it('rounds thousands away from sub-1000 noise', () => {
    expect(formatAxisShekel(333_333)).toBe(money('333K'))
  })

  it('keeps the sign of a negative tick (a composition below zero)', () => {
    expect(formatAxisShekel(-7_500)).toBe(money('-8K'))
    expect(formatAxisShekel(-300)).toBe(money('-300'))
    expect(formatAxisShekel(-1_500_000)).toBe(money('-1.5M'))
  })

  it('compact mode rounds to whole millions for the donut centre', () => {
    expect(formatAxisShekel(1_000_000, { compact: true })).toBe(money('1M'))
    expect(formatAxisShekel(1_960_000, { compact: true })).toBe(money('2M'))
    expect(formatAxisShekel(2_400_000, { compact: true })).toBe(money('2M'))
    // Below a million it is already short, so it keeps the normal form.
    expect(formatAxisShekel(250_000, { compact: true })).toBe(money('250K'))
  })
})

describe('formatAxisShekelDetailed', () => {
  it('keeps one decimal on the K scale for a zoomed axis', () => {
    expect(formatAxisShekelDetailed(7_600)).toBe(money('7.6K'))
    expect(formatAxisShekelDetailed(7_800)).toBe(money('7.8K'))
    expect(formatAxisShekelDetailed(8_000)).toBe(money('8K'))
    expect(formatAxisShekelDetailed(8_400)).toBe(money('8.4K'))
  })

  it('keeps a 2.5-step gridline honest instead of rounding it away', () => {
    // The bug this guards: formatAxisShekel rounds 2,500 to "3K ₪" and 7,500
    // to "8K ₪", so a 2.5-step axis printed values the gridlines never had.
    expect(formatAxisShekelDetailed(2_500)).toBe(money('2.5K'))
    expect(formatAxisShekelDetailed(7_500)).toBe(money('7.5K'))
    expect(formatAxisShekelDetailed(8_200)).toBe(money('8.2K'))
    expect(niceTicks(8_993).map(formatAxisShekelDetailed)).toEqual([
      money('0'),
      money('2.5K'),
      money('5K'),
      money('7.5K'),
      money('9K'),
    ])
  })

  it('keeps two decimals on the M scale and trims trailing zeros', () => {
    expect(formatAxisShekelDetailed(1_250_000)).toBe(money('1.25M'))
    expect(formatAxisShekelDetailed(1_400_000)).toBe(money('1.4M'))
    expect(formatAxisShekelDetailed(2_000_000)).toBe(money('2M'))
    expect(formatAxisShekelDetailed(750)).toBe(money('750'))
    expect(formatAxisShekelDetailed(0)).toBe(money('0'))
    expect(formatAxisShekelDetailed(Number.NaN)).toBe(money('0'))
  })

  it('keeps the sign of a negative detailed tick', () => {
    expect(formatAxisShekelDetailed(-7_600)).toBe(money('-7.6K'))
    expect(formatAxisShekelDetailed(-1_250_000)).toBe(money('-1.25M'))
    expect(formatAxisShekelDetailed(-400)).toBe(money('-400'))
  })

  it('does not repeat a label across a typical payment band', () => {
    const range = niceRange(7_600, 8_400)
    const labels = range.ticks.map((tick) => formatAxisShekelDetailed(tick))
    expect(new Set(labels).size).toBe(labels.length)
  })
})

describe('niceRange', () => {
  it('rounds a zoomed payment band outward to whole steps', () => {
    expect(niceRange(7_600, 8_400)).toEqual({
      axisMin: 7_600,
      axisMax: 8_400,
      ticks: [7_600, 7_800, 8_000, 8_200, 8_400],
    })
  })

  it('expands a band that starts between steps', () => {
    // 7,700-8,300 still lands on a 200 step, so the bounds grow to 7,600/8,400.
    expect(niceRange(7_700, 8_300)).toEqual({
      axisMin: 7_600,
      axisMax: 8_400,
      ticks: [7_600, 7_800, 8_000, 8_200, 8_400],
    })
  })

  it('handles a range that begins at zero', () => {
    expect(niceRange(0, 1_000, 4)).toEqual({
      axisMin: 0,
      axisMax: 1_000,
      ticks: [0, 250, 500, 750, 1_000],
    })
  })

  it('never returns a zero span for degenerate input', () => {
    const equal = niceRange(5, 5)
    expect(equal.axisMax).toBeGreaterThan(equal.axisMin)
    expect(equal.ticks).toHaveLength(2)
    const inverted = niceRange(10, 5)
    expect(inverted.axisMax).toBeGreaterThan(inverted.axisMin)
    expect(inverted.ticks).toHaveLength(2)
  })
})

describe('niceTicks', () => {
  it('keeps a half-step gap before an extra maximum label', () => {
    expect(niceTicks(46_000)).toEqual([0, 20_000, 40_000])
    expect(niceTicks(115_000)).toEqual([0, 50_000, 100_000])
  })
  it('picks round steps covering the range', () => {
    expect(niceTicks(1_000_000)).toEqual([0, 250_000, 500_000, 750_000, 1_000_000])
    expect(niceTicks(900_000)).toEqual([0, 250_000, 500_000, 750_000, 900_000])
  })

  it('starts at zero and handles a zero max', () => {
    expect(niceTicks(0)).toEqual([0])
    const ticks = niceTicks(100)
    expect(ticks[0]).toBe(0)
    expect(ticks[ticks.length - 1]).toBe(100)
  })

  it('prefers whole steps and lands the max on top', () => {
    expect(niceTicks(5)).toEqual([0, 2, 4, 5])
  })

  it('uses 2.5 steps when the range divides evenly into them', () => {
    expect(niceTicks(10)).toEqual([0, 2.5, 5, 7.5, 10])
  })

  it('drops the max label when it would overlap the last round tick', () => {
    // A 103K max: the round grid ends at 100K (50K step) and appending 103K
    // printed ₪103K directly on top of ₪100K - the axis now ends on the
    // round tick instead.
    expect(niceTicks(103_000)).toEqual([0, 50_000, 100_000])
  })

  it('still shows the true max when it clears the round grid', () => {
    expect(niceTicks(140_000)).toEqual([0, 50_000, 100_000, 140_000])
  })

  it('drops the max tick when its axis label matches the last round tick', () => {
    // A ~8.2K payment max: the round grid ends at 7,500 (2.5K step) and the
    // true max passes the quarter-step overlap check, but ₪7,500 and ₪8,200
    // both print as "₪8K" - the axis showed the same label twice. The max
    // tick only stays when its label differs from the one below it.
    const ticks = niceTicks(8_200)
    expect(ticks).toEqual([0, 2_500, 5_000, 7_500])
    expect(new Set(ticks.map((tick) => formatAxisShekel(tick))).size).toBe(ticks.length)
  })

  it('keeps the max tick when its label differs from the last round tick', () => {
    // 9K clears 7,500 by a full step and prints as ₪9K - a distinct label.
    expect(niceTicks(9_000)).toEqual([0, 2_500, 5_000, 7_500, 9_000])
  })
})

describe('alignedDualTicks', () => {
  it('gives both axes the same gridline rows on a typical loan', () => {
    // 60K yearly payments vs 800K balance: 4 intervals wins (payments step
    // 20K with an 80K top; balance keeps 200K steps) - the alternative
    // counts force one axis into 50%+ headroom.
    const result = alignedDualTicks(60_000, 800_000)
    expect(result).not.toBeNull()
    expect(result!.intervals).toBe(4)
    expect(result!.paymentTicks).toEqual([0, 20_000, 40_000, 60_000, 80_000])
    expect(result!.balanceTicks).toEqual([0, 200_000, 400_000, 600_000, 800_000])
    expect(result!.scaleMaxPayment).toBe(80_000)
    expect(result!.scaleMaxBalance).toBe(800_000)
    // No series clips above the top gridline.
    expect(result!.scaleMaxPayment).toBeGreaterThanOrEqual(60_000)
    expect(result!.scaleMaxBalance).toBeGreaterThanOrEqual(800_000)
  })

  it('places both tick sets at identical fractions of their scale tops', () => {
    // The property the whole alignment is for: tick i sits at i/intervals
    // on both axes, so the solid and dashed gridlines coincide.
    const result = alignedDualTicks(60_000, 800_000)!
    expect(result.paymentTicks).toHaveLength(result.balanceTicks.length)
    result.paymentTicks.forEach((tick, index) => {
      expect(tick / result.scaleMaxPayment).toBeCloseTo(
        result.balanceTicks[index] / result.scaleMaxBalance,
      )
    })
  })

  it('uses a 2.5-family step when that lands both scales exactly on their max', () => {
    // 50K payments / 2.5M balance: 5 intervals gives both axes zero
    // headroom (10K and 500K steps) - no other count comes close.
    const result = alignedDualTicks(50_000, 2_500_000)
    expect(result!.intervals).toBe(5)
    expect(result!.paymentTicks).toEqual([0, 10_000, 20_000, 30_000, 40_000, 50_000])
    expect(result!.balanceTicks).toEqual([0, 500_000, 1_000_000, 1_500_000, 2_000_000, 2_500_000])
    expect(result!.scaleMaxPayment).toBe(50_000)
    expect(result!.scaleMaxBalance).toBe(2_500_000)
  })

  it('skips a count whose axis labels collide (1,500 and 2,000 both print "₪2K")', () => {
    // 1,800 payments / 5,000 balance: 4-7 intervals snap the payments step
    // to 500, whose grid puts 1,500 and 2,000 on the axis - both print
    // "₪2K". Those counts are disqualified, so the search falls back to 2
    // intervals (1K / 2.5K steps), the least-headroom collision-free one.
    const result = alignedDualTicks(1_800, 5_000)
    expect(result!.intervals).toBe(2)
    expect(result!.paymentTicks).toEqual([0, 1_000, 2_000])
    expect(result!.balanceTicks).toEqual([0, 2_500, 5_000])
    // Whatever the inputs, the winner never repeats an axis label.
    const paymentLabels = result!.paymentTicks.map((tick) => formatAxisShekel(tick))
    const balanceLabels = result!.balanceTicks.map((tick) => formatAxisShekel(tick))
    expect(new Set(paymentLabels).size).toBe(paymentLabels.length)
    expect(new Set(balanceLabels).size).toBe(balanceLabels.length)
  })

  it('breaks a headroom tie toward the target count', () => {
    // Equal maxima: 2 and 4 intervals both land exactly on the max; the
    // one closer to the target of 4 wins.
    const result = alignedDualTicks(100_000, 100_000)
    expect(result!.intervals).toBe(4)
    expect(result!.paymentTicks).toEqual([0, 25_000, 50_000, 75_000, 100_000])
    expect(result!.balanceTicks).toEqual([0, 25_000, 50_000, 75_000, 100_000])
  })

  it('returns null for unusable maxima (caller falls back to niceTicks)', () => {
    expect(alignedDualTicks(0, 800_000)).toBeNull()
    expect(alignedDualTicks(60_000, 0)).toBeNull()
    expect(alignedDualTicks(Number.NaN, 800_000)).toBeNull()
    expect(alignedDualTicks(60_000, Number.POSITIVE_INFINITY)).toBeNull()
    expect(alignedDualTicks(-5, 800_000)).toBeNull()
  })
})

describe('donutSegments', () => {
  it('slices clockwise from 12 oclock', () => {
    const segments = donutSegments([1, 1, 2])
    expect(segments.map((segment) => segment.fraction)).toEqual([0.25, 0.25, 0.5])
    // First slice starts at -90° (12 o'clock).
    expect(segments[0].startAngle).toBeCloseTo(-Math.PI / 2)
    // Slices advance clockwise without gaps or overlaps.
    expect(segments[1].startAngle).toBeCloseTo(segments[0].endAngle)
    expect(segments[2].startAngle).toBeCloseTo(segments[1].endAngle)
    expect(segments[2].endAngle).toBeCloseTo((3 * Math.PI) / 2)
  })

  it('returns nothing for an empty or zero total', () => {
    expect(donutSegments([])).toEqual([])
    expect(donutSegments([0, 0])).toEqual([])
  })

  it('clamps negative values to zero share', () => {
    const segments = donutSegments([-5, 10])
    expect(segments[0].fraction).toBe(0)
    expect(segments[1].fraction).toBe(1)
  })
})

describe('radialLabelAngle', () => {
  it('keeps radial slice labels in the readable half of the circle', () => {
    // Text along the radius stays upright: the left-hand half is flipped by
    // 180 degrees instead of rendering the number upside down.
    expect(radialLabelAngle(0)).toBe(0)
    expect(radialLabelAngle(Math.PI / 2)).toBeCloseTo(90)
    expect(radialLabelAngle(Math.PI)).toBeCloseTo(0)
    expect(radialLabelAngle((3 * Math.PI) / 2)).toBeCloseTo(90)
    expect(radialLabelAngle(-Math.PI / 2)).toBeCloseTo(-90)
  })
})

describe('arcPath', () => {
  it('draws a unit donut slice with outer and inner arcs', () => {
    const path = arcPath(0, 0, 10, 5, 0, Math.PI / 2)
    expect(path).toContain('M 10 0')
    expect(path).toContain('A 10 10 0 0 1')
    expect(path).toContain('A 5 5 0 0 0')
    expect(path.trim().endsWith('Z')).toBe(true)
  })

  it('keeps a full-circle slice visible by clamping the sweep', () => {
    const path = arcPath(0, 0, 10, 5, 0, Math.PI * 2)
    // Endpoints differ by the tiny clamp, so the arc renders.
    expect(path).toContain(`A 10 10 0 1 1`)
    expect(path).not.toBe('')
  })

  it('rounds every coordinate, so the server and client paths match byte for byte', () => {
    // Math.cos/sin are not required to be correctly rounded, so an unrounded
    // path can carry a different last bit on Node than in the browser - which
    // React reports as a hydration mismatch even though the shape is identical.
    const path = arcPath(85, 85, 75, 46, 0.1234, 2.3456)
    const decimals = path
      .match(/-?\d+(?:\.\d+)?/g)!
      .map((value) => (value.split('.')[1] ?? '').length)
    expect(Math.max(...decimals)).toBeLessThanOrEqual(3)
  })
})

describe('midAngle', () => {
  it('averages the two angles', () => {
    expect(midAngle(0, Math.PI)).toBeCloseTo(Math.PI / 2)
  })
})

describe('xAxisTicks', () => {
  it('labels every year for typical 15-18 year terms', () => {
    const ticks = xAxisTicks(17, false)
    expect(ticks.map((tick) => tick.label)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '10',
      '11',
      '12',
      '13',
      '14',
      '15',
      '16',
      '17',
    ])
  })

  it('steps to every 2nd year past 18 rows, keeping minor ticks', () => {
    const ticks = xAxisTicks(30, false)
    const labeled = ticks.filter((tick) => tick.label !== null)
    expect(labeled.map((tick) => tick.label)).toEqual([
      '1',
      '3',
      '5',
      '7',
      '9',
      '11',
      '13',
      '15',
      '17',
      '19',
      '21',
      '23',
      '25',
      '27',
      '29',
    ])
    // Minor ticks fill the gaps.
    expect(ticks.length).toBe(30)
  })

  it('monthly view labels year boundaries with half-year minor ticks', () => {
    const ticks = xAxisTicks(24, true)
    const labeled = ticks.filter((tick) => tick.label !== null)
    expect(labeled.map((tick) => tick.label)).toEqual(['1', '2'])
    // Month 6 and 18 are the unlabeled minor ticks.
    expect(ticks.length).toBe(4)
  })

  it('labels every year in the monthly view of a 15-year term', () => {
    const ticks = xAxisTicks(180, true)
    const labeled = ticks.filter((tick) => tick.label !== null)
    expect(labeled.map((tick) => tick.label)).toEqual(
      Array.from({ length: 15 }, (_, index) => String(index + 1)),
    )
    // Year-boundary ticks (15) plus the 6-month marks (15).
    expect(ticks.length).toBe(30)
    for (const tick of ticks) {
      expect(tick.index % 6).toBe(5)
    }
  })

  it('thins the monthly view to every other year exactly like the yearly view', () => {
    // The regression this pins: a 30-year horizon used to be labeled 1..30 in
    // the monthly tab and 1,3,5... in the yearly tab, so switching tabs
    // changed how crowded the same axis was.
    const monthly = xAxisTicks(360, true)
    const yearly = xAxisTicks(30, false)
    const labels = (ticks: Array<{ label: string | null }>) =>
      ticks.filter((tick) => tick.label !== null).map((tick) => tick.label)
    expect(labels(monthly)).toEqual(labels(yearly))
    expect(labels(monthly)).toEqual([
      '1',
      '3',
      '5',
      '7',
      '9',
      '11',
      '13',
      '15',
      '17',
      '19',
      '21',
      '23',
      '25',
      '27',
      '29',
    ])
    // Every year boundary still carries a tick, labeled or not.
    const yearBoundaries = monthly.filter((tick) => (tick.index + 1) % 12 === 0)
    expect(yearBoundaries).toHaveLength(30)
  })

  it('keeps about a dozen labels past 40 years in both granularities', () => {
    // Past the calculator's 30-year maximum (MAX_YEARS), so this only guards
    // the step rule itself: it must stay continuous if that limit ever rises.
    expect(xAxisTicks(45, false).filter((tick) => tick.label !== null)).toHaveLength(12)
    // 45 years = 540 months: labels land on years 1, 5, 9, ... 45.
    const monthlyLabels = xAxisTicks(540, true)
      .filter((tick) => tick.label !== null)
      .map((tick) => tick.label)
    expect(monthlyLabels).toEqual(['1', '5', '9', '13', '17', '21', '25', '29', '33', '37', '41', '45'])
  })
})
