import { describe, expect, it } from 'vitest'
import {
  ORDER_LATE_AFTER_MS,
  ORDER_URGENT_AFTER_MS,
  orderUrgency,
} from '@/features/shop/fulfillment'

const NOW = Date.parse('2026-12-10T12:00:00Z')
const ago = (ms: number) => new Date(NOW - ms).toISOString()
const HOUR = 60 * 60 * 1000

describe('order urgency', () => {
  it('uses one day for urgent and two days for late', () => {
    expect(ORDER_URGENT_AFTER_MS).toBe(24 * HOUR)
    expect(ORDER_LATE_AFTER_MS).toBe(48 * HOUR)
  })

  it('is normal until a full day has passed', () => {
    expect(orderUrgency('unfulfilled', ago(0), NOW)).toBe('normal')
    expect(orderUrgency('unfulfilled', ago(23 * HOUR), NOW)).toBe('normal')
    expect(orderUrgency('unfulfilled', ago(ORDER_URGENT_AFTER_MS - 1), NOW)).toBe('normal')
  })

  it('is urgent at exactly one day and late at exactly two', () => {
    expect(orderUrgency('unfulfilled', ago(24 * HOUR), NOW)).toBe('urgent')
    expect(orderUrgency('unfulfilled', ago(47 * HOUR), NOW)).toBe('urgent')
    expect(orderUrgency('unfulfilled', ago(48 * HOUR), NOW)).toBe('late')
    expect(orderUrgency('unfulfilled', ago(24 * 30 * HOUR), NOW)).toBe('late')
  })

  it('treats a missing status as unfulfilled and a packed or shipped order as moving', () => {
    expect(orderUrgency(undefined, ago(50 * HOUR), NOW)).toBe('late')
    expect(orderUrgency(null, ago(50 * HOUR), NOW)).toBe('late')
    expect(orderUrgency('packed', ago(50 * HOUR), NOW)).toBe('normal')
    expect(orderUrgency('shipped', ago(50 * HOUR), NOW)).toBe('normal')
  })

  it('stays normal on a date it cannot read', () => {
    expect(orderUrgency('unfulfilled', 'not-a-date', NOW)).toBe('normal')
  })
})
