import { describe, expect, it } from 'vitest'
import {
  MAX_REFUND_AMOUNT_ILS,
  isRefundAttemptId,
  parseRefundAmount,
  refundProgress,
  refundRequestId,
} from '@/features/shop/refund'

describe('refund helpers', () => {
  it('parses positive ILS amounts up to two decimals', () => {
    expect(parseRefundAmount('50')).toBe(50)
    expect(parseRefundAmount('50.5')).toBe(50.5)
    expect(parseRefundAmount('50.50')).toBe(50.5)
    expect(parseRefundAmount('0.01')).toBe(0.01)
    expect(parseRefundAmount(' 19.99 ')).toBe(19.99)
    expect(parseRefundAmount(String(MAX_REFUND_AMOUNT_ILS))).toBe(MAX_REFUND_AMOUNT_ILS)
  })

  it('rejects zero, negative, malformed and out-of-range amounts', () => {
    for (const raw of [
      '',
      ' ',
      '0',
      '0.00',
      '-1',
      '-0.01',
      '.5',
      '5.',
      '1,50',
      '1e2',
      '50.123',
      '1000000.01',
      '1000001',
      'abc',
      null,
      undefined,
      50,
    ]) {
      expect(parseRefundAmount(raw)).toBeNull()
    }
  })

  it('sums refunds in agorot without floating-point drift and clamps at zero', () => {
    expect(refundProgress(148, [])).toEqual({
      refunded: 0,
      remaining: 148,
      fullyRefunded: false,
    })
    expect(
      refundProgress(148, [{ amount: 50 }, { amount: 20.5 }]),
    ).toEqual({
      refunded: 70.5,
      remaining: 77.5,
      fullyRefunded: false,
    })
    expect(refundProgress(0.3, [{ amount: 0.1 }, { amount: 0.2 }])).toEqual({
      refunded: 0.3,
      remaining: 0,
      fullyRefunded: true,
    })
    expect(refundProgress(148, [{ amount: 73.99 }, { amount: 74.01 }])).toEqual({
      refunded: 148,
      remaining: 0,
      fullyRefunded: true,
    })
    expect(refundProgress(100, [{ amount: 60 }, { amount: 50 }])).toEqual({
      refunded: 110,
      remaining: 0,
      fullyRefunded: true,
    })
    expect(refundProgress(0, [])).toEqual({
      refunded: 0,
      remaining: 0,
      fullyRefunded: false,
    })
  })

  it('accepts bounded idempotency attempt ids and builds the PayPal request id', () => {
    expect(isRefundAttemptId('attempt-12345678')).toBe(true)
    expect(isRefundAttemptId('550e8400-e29b-41d4-a716-446655440000')).toBe(true)
    expect(isRefundAttemptId('short')).toBe(false)
    expect(isRefundAttemptId('bad_attempt_id')).toBe(false)
    expect(isRefundAttemptId('x'.repeat(65))).toBe(false)
    expect(isRefundAttemptId(null)).toBe(false)
    expect(refundRequestId('CAPTURE-1', 'attempt-12345678')).toBe(
      'refund-CAPTURE-1-attempt-12345678',
    )
  })
})
