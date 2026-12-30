import { describe, expect, it } from 'vitest'
import { buildRefinanceSnapshot } from '@/features/refinance/snapshot'
import { emptyExistingMortgageTrack } from '@/features/refinance/existingMortgage'
import { MAX_REFINANCE_OFFERS, MAX_TRACKS, MAX_YEARS } from '@/lib/amortization'

const proposed = { type: 'fixed' as const, sharePercent: 100, annualRatePercent: 4,
  termYears: 20, method: 'spitzer' as const, resetMonths: 0 }

const proposal = { label: 'Fixed 20', proposedTracks: [proposed], feeAmount: 0, feeMode: 'cash' as const }

const input = {
  existingTracks: [emptyExistingMortgageTrack('one')],
  proposals: [proposal],
}

const funded = {
  ...emptyExistingMortgageTrack('one'),
  currentBalance: 100_000,
  remainingMonths: 120,
  contractedAnnualRate: 5,
}

describe('refinance save eligibility', () => {
  it('preserves unknown existing fields and accepts a completed proposal', () => {
    expect(buildRefinanceSnapshot(input)?.existingTracks[0].currentBalance).toBeNull()
    expect(buildRefinanceSnapshot(input)?.proposals[0].proposedTracks[0].annualRatePercent).toBe(4)
    expect(buildRefinanceSnapshot(input)?.version).toBe(4)
    expect(buildRefinanceSnapshot(input)?.proposals[0].disbursements).toEqual([])
  })

  it('stores document provenance for existing tracks and drops removed tracks', () => {
    const source = {
      trackId: 'one',
      field: 'currentBalance' as const,
      documentId: 'doc-a',
      filename: 'payoff.pdf',
    }
    const snapshot = buildRefinanceSnapshot({
      ...input,
      fieldSources: [source, { ...source, trackId: 'gone' }],
    })!

    expect(snapshot.version).toBe(4)
    expect(snapshot.fieldSources).toEqual([source])
    expect(buildRefinanceSnapshot(input)?.fieldSources).toEqual([])
    expect(
      buildRefinanceSnapshot({ ...input, fieldSources: [{ ...source, trackId: 'other' }] })
        ?.fieldSources,
    ).toEqual([])
    expect(
      buildRefinanceSnapshot({ ...input, fieldSources: [{ ...source, filename: '   ' }] }),
    ).toBeNull()
    expect(
      buildRefinanceSnapshot({
        ...input,
        fieldSources: [{ ...source, field: 'type' as never }],
      }),
    ).toBeNull()
  })

  it('stores several named proposals and trims their names', () => {
    const snapshot = buildRefinanceSnapshot({
      ...input,
      proposals: [
        { ...proposal, label: '  Fixed  ' },
        { ...proposal, label: 'Variable', proposedTracks: [{ ...proposed, type: 'variable' }] },
      ],
      existingResetStepPercent: 1,
    })

    expect(snapshot?.proposals.map((item) => item.label)).toEqual(['Fixed', 'Variable'])
    expect(snapshot?.proposals[1].proposedTracks[0].type).toBe('variable')
    expect(snapshot?.existingResetStepPercent).toBe(1)
  })

  it('blocks invalid proposed values before the save button is enabled', () => {
    for (const patch of [
      { sharePercent: 101 }, { sharePercent: Infinity }, { sharePercent: 0 },
      { annualRatePercent: -1 }, { annualRatePercent: 101 }, { annualRatePercent: NaN },
      { termYears: 0 }, { termYears: MAX_YEARS + 1 }, { termYears: 2.5 },
      { resetMonths: -1 }, { resetMonths: 121 },
    ]) {
      expect(
        buildRefinanceSnapshot({
          ...input,
          proposals: [{ ...proposal, proposedTracks: [{ ...proposed, ...patch }] }],
        }),
      ).toBeNull()
    }
  })

  it('enforces track, proposal and fee bounds', () => {
    expect(
      buildRefinanceSnapshot({
        ...input,
        proposals: [{ ...proposal, proposedTracks: Array(MAX_TRACKS + 1).fill(proposed) }],
      }),
    ).toBeNull()
    expect(buildRefinanceSnapshot({ ...input, proposals: [] })).toBeNull()
    expect(
      buildRefinanceSnapshot({
        ...input,
        proposals: Array.from({ length: MAX_REFINANCE_OFFERS }, () => proposal),
      }),
    ).not.toBeNull()
    expect(
      buildRefinanceSnapshot({
        ...input,
        proposals: Array.from({ length: MAX_REFINANCE_OFFERS + 1 }, () => proposal),
      }),
    ).toBeNull()
    expect(buildRefinanceSnapshot({ ...input, proposals: [{ ...proposal, feeAmount: Infinity }] })).toBeNull()
    expect(buildRefinanceSnapshot({ ...input, proposals: [{ ...proposal, feeAmount: -1 }] })).toBeNull()
  })

  it('round-trips the balloon percentage and refuses an out-of-range one', () => {
    const snapshot = buildRefinanceSnapshot({
      ...input,
      proposals: [{ ...proposal, proposedTracks: [{ ...proposed, balloonPercent: 35 }] }],
    })!
    expect(snapshot.proposals[0].proposedTracks[0].balloonPercent).toBe(35)
    expect(
      buildRefinanceSnapshot({
        ...input,
        proposals: [{ ...proposal, proposedTracks: [{ ...proposed, balloonPercent: 101 }] }],
      }),
    ).toBeNull()
    expect(
      buildRefinanceSnapshot({
        ...input,
        proposals: [{ ...proposal, proposedTracks: [{ ...proposed, balloonPercent: 0 }] }],
      }),
    ).toBeNull()
  })

  it('stores staged draws by proposed-track index and month', () => {
    const snapshot = buildRefinanceSnapshot({
      ...input,
      existingTracks: [funded],
      proposals: [
        {
          ...proposal,
          disbursements: [
            { trackIndex: 0, monthIndex: 1, amount: 40_000 },
            { trackIndex: 0, monthIndex: 6, amount: 60_000 },
          ],
        },
      ],
    })!

    expect(snapshot.version).toBe(4)
    expect(snapshot.proposals[0].disbursements).toEqual([
      { trackIndex: 0, monthIndex: 1, amount: 40_000 },
      { trackIndex: 0, monthIndex: 6, amount: 60_000 },
    ])
  })

  it('refuses malformed draws', () => {
    const withDraw = (draw: object) => ({
      ...input,
      existingTracks: [funded],
      proposals: [
        {
          ...proposal,
          disbursements: [draw as { trackIndex: number; monthIndex: number; amount: number }],
        },
      ],
    })

    for (const draw of [
      { trackIndex: -1, monthIndex: 1, amount: 1 },
      { trackIndex: 1, monthIndex: 1, amount: 1 },
      { trackIndex: 0, monthIndex: 0, amount: 1 },
      { trackIndex: 0, monthIndex: 241, amount: 1 },
      { trackIndex: 0, monthIndex: 1.5, amount: 1 },
      { trackIndex: 0, monthIndex: 1, amount: 0 },
      { trackIndex: 0, monthIndex: 1, amount: -1 },
      { trackIndex: 0, monthIndex: 1, amount: Number.NaN },
      { trackIndex: 0, monthIndex: 1, amount: Number.POSITIVE_INFINITY },
    ]) {
      expect(buildRefinanceSnapshot(withDraw(draw))).toBeNull()
    }
  })

  it('refuses draws with a partial balloon but accepts a full one', () => {
    const withDraw = (balloonPercent: number) => ({
      ...input,
      existingTracks: [funded],
      proposals: [
        {
          ...proposal,
          proposedTracks: [{ ...proposed, balloonPercent }],
          disbursements: [{ trackIndex: 0, monthIndex: 1, amount: 50_000 }],
        },
      ],
    })

    expect(buildRefinanceSnapshot(withDraw(30))).toBeNull()
    expect(buildRefinanceSnapshot(withDraw(100))).not.toBeNull()
  })

  it('caps draws at the approved amount when the balances are known', () => {
    const withDraw = (amount: number, sharePercent = 100, trackIndex = 0) => ({
      existingTracks: [funded],
      proposals: [
        {
          ...proposal,
          proposedTracks: [
            { ...proposed, sharePercent },
            ...(sharePercent < 100
              ? [{ ...proposed, sharePercent: 100 - sharePercent }]
              : []),
          ],
          disbursements: [{ trackIndex, monthIndex: 1, amount }],
        },
      ],
    })

    expect(buildRefinanceSnapshot(withDraw(100_000))).not.toBeNull()
    expect(buildRefinanceSnapshot(withDraw(100_001))).toBeNull()
    expect(buildRefinanceSnapshot(withDraw(40_000, 60, 1))).not.toBeNull()
    expect(buildRefinanceSnapshot(withDraw(40_001, 60, 1))).toBeNull()
    // Without a known balance the approved amount is unknown, so a plan with
    // draws is not saved rather than storing an unchecked amount.
    expect(
      buildRefinanceSnapshot({
        ...input,
        proposals: [
          {
            ...proposal,
            disbursements: [{ trackIndex: 0, monthIndex: 1, amount: 999_999 }],
          },
        ],
      }),
    ).toBeNull()
  })

  it('is all or nothing: one incomplete proposal blocks the save', () => {
    expect(
      buildRefinanceSnapshot({
        ...input,
        proposals: [proposal, { ...proposal, proposedTracks: [{ ...proposed, annualRatePercent: NaN }] }],
      }),
    ).toBeNull()
    expect(
      buildRefinanceSnapshot({
        ...input,
        proposals: [proposal, { ...proposal, proposedTracks: [] }],
      }),
    ).toBeNull()
  })
})
