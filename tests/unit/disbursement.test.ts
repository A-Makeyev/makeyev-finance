import { describe, expect, it } from 'vitest'
import {
  trackDraws,
  validateDisbursementEvents,
  type DisbursementEvent,
} from '@/features/refinance/disbursement'

function event(
  id: string,
  trackId: string,
  monthIndex: number,
  amount: number,
): DisbursementEvent {
  return { id, trackId, monthIndex, amount }
}

const tracks = [
  { id: 'track-1', approvedAmount: 100_000, termMonths: 120 },
  { id: 'track-2', approvedAmount: 50_000, termMonths: 60 },
]

describe('validateDisbursementEvents', () => {
  it('accepts draws that stay within the track and its approved amount', () => {
    expect(
      validateDisbursementEvents(
        [
          event('a', 'track-1', 1, 40_000),
          event('b', 'track-1', 7, 60_000),
          event('c', 'track-2', 60, 50_000),
        ],
        tracks,
      ),
    ).toEqual([])
  })

  it('rejects an unknown track', () => {
    expect(validateDisbursementEvents([event('a', 'missing', 1, 1_000)], tracks)).toEqual([
      { eventId: 'a', code: 'unknown-track' },
    ])
  })

  it('rejects a month outside the track term', () => {
    expect(
      validateDisbursementEvents(
        [
          event('zero', 'track-1', 0, 1_000),
          event('late', 'track-1', 121, 1_000),
          event('fraction', 'track-1', 1.5, 1_000),
        ],
        tracks,
      ),
    ).toEqual([
      { eventId: 'zero', code: 'invalid-month' },
      { eventId: 'late', code: 'invalid-month' },
      { eventId: 'fraction', code: 'invalid-month' },
    ])
  })

  it('rejects zero, negative and non-finite amounts', () => {
    expect(
      validateDisbursementEvents(
        [
          event('zero', 'track-1', 1, 0),
          event('negative', 'track-1', 2, -1),
          event('nan', 'track-1', 3, Number.NaN),
        ],
        tracks,
      ),
    ).toEqual([
      { eventId: 'zero', code: 'invalid-amount' },
      { eventId: 'negative', code: 'invalid-amount' },
      { eventId: 'nan', code: 'invalid-amount' },
    ])
  })

  it('rejects draws that together exceed the approved amount', () => {
    const issues = validateDisbursementEvents(
      [
        event('first', 'track-2', 1, 30_000),
        event('second', 'track-2', 12, 20_001),
      ],
      tracks,
    )
    // The crossing event is named; the first draw is still valid.
    expect(issues).toEqual([{ eventId: 'second', code: 'over-approved' }])
  })

  it('accepts exactly the approved amount despite floating noise', () => {
    expect(
      validateDisbursementEvents(
        [event('a', 'track-2', 1, 20_000), event('b', 'track-2', 2, 30_000.001)],
        tracks,
      ),
    ).toEqual([])
  })
})

describe('trackDraws', () => {
  it('keeps only one track and sorts by month without mutating the input', () => {
    const events = [
      event('late', 'track-1', 9, 20_000),
      event('other', 'track-2', 1, 10_000),
      event('early', 'track-1', 2, 30_000),
    ]
    expect(trackDraws(events, 'track-1')).toEqual([
      { monthIndex: 2, amount: 30_000 },
      { monthIndex: 9, amount: 20_000 },
    ])
    expect(events.map((item) => item.id)).toEqual(['late', 'other', 'early'])
  })
})
