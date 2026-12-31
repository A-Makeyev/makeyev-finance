import { describe, expect, it } from 'vitest'
import {
  PURCHASE_TAX_ADDITIONAL_REVIEW_FROM,
  PURCHASE_TAX_ADDITIONAL_VALID_THROUGH,
  PURCHASE_TAX_FIRST_HOME_REVIEW_FROM,
  PURCHASE_TAX_FIRST_HOME_VALID_THROUGH,
  purchaseTaxScheduleStatus,
} from '@/lib/purchaseTaxExpiry'

/**
 * Boundary tests for the purchase-tax schedule expiry guards. The last tests
 * are deliberate time bombs: they pass until the review date, then fail so a
 * scheduled CI run forces someone to verify the brackets against the law.
 */

function localNoon(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day, 12, 0, 0)
}

describe('second-home purchase-tax schedule guard', () => {
  it('uses the statutory dates from the temporary order', () => {
    expect(PURCHASE_TAX_ADDITIONAL_VALID_THROUGH).toBe('2027-02-10')
    expect(PURCHASE_TAX_ADDITIONAL_REVIEW_FROM).toBe('2027-01-15')
  })

  it('is current before the review date, review until expiry, expired after', () => {
    expect(purchaseTaxScheduleStatus('additional', localNoon('2027-01-14'))).toBe('current')
    expect(purchaseTaxScheduleStatus('additional', localNoon('2027-01-15'))).toBe('review')
    expect(purchaseTaxScheduleStatus('additional', localNoon('2027-02-10'))).toBe('review')
    expect(purchaseTaxScheduleStatus('additional', localNoon('2027-02-11'))).toBe('expired')
  })
})

describe('first-home purchase-tax schedule guard', () => {
  it('uses the freeze dates', () => {
    expect(PURCHASE_TAX_FIRST_HOME_VALID_THROUGH).toBe('2028-01-15')
    expect(PURCHASE_TAX_FIRST_HOME_REVIEW_FROM).toBe('2027-12-15')
  })

  it('is current before the review date, review until expiry, expired after', () => {
    expect(purchaseTaxScheduleStatus('firstHome', localNoon('2027-12-14'))).toBe('current')
    expect(purchaseTaxScheduleStatus('firstHome', localNoon('2027-12-15'))).toBe('review')
    expect(purchaseTaxScheduleStatus('firstHome', localNoon('2028-01-15'))).toBe('review')
    expect(purchaseTaxScheduleStatus('firstHome', localNoon('2028-01-16'))).toBe('expired')
  })
})

describe('purchase-tax review time bombs', () => {
  it('second-home brackets need a source check from 2027-01-15', () => {
    expect(
      purchaseTaxScheduleStatus('additional', new Date()),
      'Second-home purchase-tax brackets are due for review. Verify the 8% / 10% order and the expiry constants in src/lib/purchaseTaxExpiry.ts.',
    ).toBe('current')
  })

  it('first-home brackets need a source check from 2027-12-15', () => {
    expect(
      purchaseTaxScheduleStatus('firstHome', new Date()),
      'First-home purchase-tax brackets are due for review. Verify the frozen brackets and the expiry constants in src/lib/purchaseTaxExpiry.ts.',
    ).toBe('current')
  })
})
