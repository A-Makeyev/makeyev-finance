import { describe, expect, it } from 'vitest'
import {
  RATE_ALERT_EXPIRED_WINDOW_DAYS,
  dueRateExpiryAlerts,
  evaluateRateWatchOffer,
  rateAlertDedupeKey,
  revalidateRateExpiryAlert,
  type RateWatchOffer,
} from '@/lib/rateExpiryAlerts'
import { EXPIRING_SOON_DAYS, RATE_VALIDITY_DAYS } from '@/lib/rateValidity'

const at = (year: number, month: number, day: number) =>
  new Date(year, month - 1, day, 12, 0, 0)

const OFFER: RateWatchOffer = {
  kind: 'mix',
  sourceId: 'mix-1',
  offerKey: 'mix',
  label: 'First home',
  approvalDateText: '2026-01-01',
}

describe('rate-expiry alert rules', () => {
  it('uses the 24-day validity window and a seven-day post-expiry freshness bound', () => {
    expect(RATE_VALIDITY_DAYS).toBe(24)
    expect(RATE_ALERT_EXPIRED_WINDOW_DAYS).toBe(7)
  })

  it('never fires for blank, malformed or impossible dates', () => {
    for (const bad of ['', '   ', '01/01/2026', '2026-1-1', '2026-02-30', '2025-02-29', '2026-13-01']) {
      expect(evaluateRateWatchOffer({ ...OFFER, approvalDateText: bad }, at(2026, 1, 22)), bad).toBeNull()
    }
  })

  it('stays silent while the quoted rate is comfortably valid', () => {
    // Jan 1 + 24 days = Jan 25; on Jan 21 there are 4 days left, still valid.
    expect(evaluateRateWatchOffer(OFFER, at(2026, 1, 21))).toBeNull()
    expect(evaluateRateWatchOffer(OFFER, at(2026, 1, 1))).toBeNull()
    // A future approval date has not been issued yet.
    expect(evaluateRateWatchOffer({ ...OFFER, approvalDateText: '2026-06-01' }, at(2026, 1, 22))).toBeNull()
  })

  it('fires in the urgency window with explicit issue and expiry dates', () => {
    const alert = evaluateRateWatchOffer(OFFER, at(2026, 1, 22))!
    expect(alert).toMatchObject({
      stage: 'expiring',
      issueDate: '2026-01-01',
      expiryDate: '2026-01-25',
      approvalDate: '2026-01-01',
      daysRemaining: EXPIRING_SOON_DAYS,
      label: 'First home',
    })
    // On the last valid day the alert is still the expiring stage.
    const lastDay = evaluateRateWatchOffer(OFFER, at(2026, 1, 25))!
    expect(lastDay.stage).toBe('expiring')
    expect(lastDay.daysRemaining).toBe(0)
    expect(lastDay.expiryDate).toBe('2026-01-25')
    expect(lastDay.dedupeKey).toBe(alert.dedupeKey)
  })

  it('switches to the expired stage once the window closes', () => {
    const dayOne = evaluateRateWatchOffer(OFFER, at(2026, 1, 26))!
    expect(dayOne.stage).toBe('expired')
    expect(dayOne.daysRemaining).toBe(-1)
    expect(dayOne.expiryDate).toBe('2026-01-25')
    expect(dayOne.dedupeKey).not.toBe(evaluateRateWatchOffer(OFFER, at(2026, 1, 22))!.dedupeKey)

    const lastFresh = evaluateRateWatchOffer(OFFER, at(2026, 2, 1))!
    expect(lastFresh.stage).toBe('expired')
    expect(lastFresh.daysRemaining).toBe(-7)

    // Older than the freshness bound: a stale offer must not start alerting now.
    expect(evaluateRateWatchOffer(OFFER, at(2026, 2, 2))).toBeNull()
  })

  it('deduplicates identical alerts across offers and keeps different dates/stages', () => {
    const offers: RateWatchOffer[] = [
      OFFER,
      { ...OFFER },
      { ...OFFER, approvalDateText: '2025-12-30' }, // expiry Jan 23, still expiring Jan 22
      { ...OFFER, approvalDateText: 'not-a-date' },
    ]
    const alerts = dueRateExpiryAlerts(offers, at(2026, 1, 22))
    expect(alerts).toHaveLength(2)
    expect(alerts.map((alert) => alert.approvalDate)).toEqual(['2026-01-01', '2025-12-30'])
    expect(new Set(alerts.map((alert) => alert.dedupeKey)).size).toBe(2)
  })

  it('builds the dedupe key from kind, source, slot, date and stage', () => {
    const base = {
      kind: 'mix' as const,
      sourceId: 'mix-1',
      offerKey: 'mix',
      approvalDate: '2026-01-01',
      stage: 'expiring' as const,
    }
    expect(rateAlertDedupeKey(base)).toBe('mix:mix-1:mix:2026-01-01:expiring')
    expect(rateAlertDedupeKey({ ...base, stage: 'expired' })).not.toBe(rateAlertDedupeKey(base))
    expect(rateAlertDedupeKey({ ...base, approvalDate: '2026-01-02' })).not.toBe(
      rateAlertDedupeKey(base),
    )
  })

  it('revalidates against the current offer before delivery', () => {
    const alert = evaluateRateWatchOffer(OFFER, at(2026, 1, 22))!
    expect(revalidateRateExpiryAlert(alert, [OFFER], at(2026, 1, 22))).toEqual({
      ok: true,
      alert,
    })
    expect(revalidateRateExpiryAlert(alert, [], at(2026, 1, 22))).toEqual({
      ok: false,
      reason: 'missing',
    })
    expect(
      revalidateRateExpiryAlert(
        alert,
        [{ ...OFFER, approvalDateText: '2026-01-02' }],
        at(2026, 1, 22),
      ),
    ).toEqual({ ok: false, reason: 'changed' })
    expect(
      revalidateRateExpiryAlert(
        alert,
        [{ ...OFFER, approvalDateText: '2026-02-30' }],
        at(2026, 1, 22),
      ),
    ).toEqual({ ok: false, reason: 'invalid' })
    // The queued alert was for the expiring stage; a day later the offer is
    // expired, so the old expiring alert is stale and must not be sent.
    expect(revalidateRateExpiryAlert(alert, [OFFER], at(2026, 1, 26))).toEqual({
      ok: false,
      reason: 'stale',
    })
    // And an expiring alert is stale once the offer has left the freshness bound.
    expect(revalidateRateExpiryAlert(alert, [OFFER], at(2026, 2, 5))).toEqual({
      ok: false,
      reason: 'stale',
    })
  })
})
