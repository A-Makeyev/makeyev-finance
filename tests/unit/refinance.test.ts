import { describe, expect, it } from 'vitest'
import {
  allocateByShares,
  computeRefinance,
  computeRefinanceSet,
  type ProposedTrackInput,
} from '@/features/refinance/computeRefinance'
import type { ExistingMortgageTrack } from '@/features/refinance/existingMortgage'
import { MAX_TRACKS, MAX_YEARS } from '@/lib/amortization'
import { buildRefinanceSnapshot } from '@/features/refinance/snapshot'
import { proposedTracksFromSnapshot, toProposedTrackInputs } from '@/features/refinance/proposedTrack'

/**
 * Hand-checked refinance cases. The payment figures are the standard annuity
 * values for 100,000 over 120 months: 6.0% -> 1,110.21, 4.0% -> 1,012.45.
 * The 2,000 cash fee is recovered after about 21 monthly savings of 97.75.
 */

function track(overrides: Partial<ExistingMortgageTrack> = {}): ExistingMortgageTrack {
  return {
    id: 't1',
    label: null,
    type: 'fixed',
    linkage: 'unlinked',
    currentBalance: 100_000,
    originalPrincipal: 100_000,
    originalStartDate: '2017-01-01',
    originalTermMonths: 120,
    remainingMonths: 120,
    contractedAnnualRate: 6,
    marginPercent: null,
    rateBasis: 'annualNominal',
    method: 'spitzer',
    resetMonths: 0,
    lastRateResetDate: null,
    nextRateResetDate: null,
    historicalResets: [],
    graceMonths: 0,
    graceMode: 'interestOnly',
    balloonPercent: null,
    maturityDate: '2027-01-01',
    dataStatus: 'userReviewed',
    ...overrides,
  }
}

const base = {
  existingLabel: 'Existing',
  proposedLabel: 'Proposed',
  tracks: [track()],
  proposedTracks: [
    {
      type: 'fixed' as const,
      sharePercent: 100,
      annualRatePercent: 4,
      termYears: 10,
      method: 'spitzer' as const,
      resetMonths: 0,
    },
  ],
  feeAmount: 2_000,
  asOfDate: '2026-11-21',
}

describe('computeRefinance', () => {
  it('rejects invalid existing balances, rates and terms before projecting', () => {
    for (const patch of [
      { currentBalance: NaN }, { currentBalance: Infinity }, { currentBalance: -1 },
      { contractedAnnualRate: NaN }, { contractedAnnualRate: Infinity },
      { contractedAnnualRate: -1 }, { contractedAnnualRate: 101 },
      { remainingMonths: 0 }, { remainingMonths: -1 },
      { remainingMonths: 1.5 }, { remainingMonths: Infinity },
      { remainingMonths: MAX_YEARS * 12 + 1 },
    ]) {
      const result = computeRefinance({ ...base, tracks: [track(patch)], feeMode: 'cash' })
      expect(result.ready, JSON.stringify(patch)).toBe(false)
      expect(result.comparison).toBeNull()
      expect(Number.isFinite(result.totalBalance)).toBe(true)
      expect(Number.isFinite(result.proposedPrincipal)).toBe(true)
    }
  })

  it('accepts zero interest at the maximum term and rejects too many existing tracks', () => {
    const existing = track({ currentBalance: MAX_YEARS * 12 * 100, contractedAnnualRate: 0,
      remainingMonths: MAX_YEARS * 12 })
    const input = { ...base, tracks: [existing], feeAmount: 0, feeMode: 'cash' as const,
      proposedTracks: [{ ...base.proposedTracks[0], annualRatePercent: 0, termYears: MAX_YEARS }] }
    const result = computeRefinance(input)
    expect(result.ready).toBe(true)
    expect(result.existing!.monthlyPayment).toBe(100)
    expect(result.proposed!.monthlyPayment).toBe(100)
    expect(result.existing!.totalInterest).toBe(0)
    expect(computeRefinance({ ...input, tracks: Array.from({ length: MAX_TRACKS + 1 },
      (_, index) => ({ ...existing, id: String(index) })) }).ready).toBe(false)
  })

  it('reproduces allocations and cash flows after a snapshot round trip in either fee mode', () => {
    for (const feeMode of ['cash', 'capitalized'] as const) {
      const input = { ...base, feeMode, proposedTracks: [
        { ...base.proposedTracks[0], sharePercent: 33.333 },
        { ...base.proposedTracks[0], sharePercent: 66.667, annualRatePercent: 5 },
      ] }
      const before = computeRefinance(input)
      const snapshot = buildRefinanceSnapshot({
        existingTracks: input.tracks,
        proposals: [{
          label: 'Proposal',
          proposedTracks: input.proposedTracks,
          feeAmount: input.feeAmount,
          feeMode: input.feeMode,
        }],
        existingResetStepPercent: 0,
      })!
      const stored = JSON.parse(JSON.stringify(snapshot)) as typeof snapshot
      const after = computeRefinance({ ...input, tracks: stored.existingTracks,
        proposedTracks: toProposedTrackInputs(
          proposedTracksFromSnapshot(stored.proposals[0].proposedTracks),
        ),
        feeAmount: stored.proposals[0].feeAmount, feeMode: stored.proposals[0].feeMode })
      expect(before.ready).toBe(true)
      expect(after).toEqual(before)
      expect(after.proposedAllocations).toEqual(feeMode === 'cash' ? [33333, 66667] : [34000, 68000])
    }
  })

  it('rejects invalid fees in both payment modes', () => {
    for (const feeMode of ['cash', 'capitalized'] as const) {
      for (const feeAmount of [-1, NaN, Infinity]) {
        const result = computeRefinance({ ...base, feeMode, feeAmount })
        expect(result.ready).toBe(false)
        expect(result.missing).toContain('fee:invalid')
        expect(result.comparison).toBeNull()
        expect(Number.isFinite(result.proposedPrincipal)).toBe(true)
      }
    }
  })

  it('prices both sides from the current balance and reports the cash fee once', () => {
    const result = computeRefinance({ ...base, feeMode: 'cash' })

    expect(result.ready).toBe(true)
    expect(result.totalBalance).toBe(100_000)
    expect(result.proposedPrincipal).toBe(100_000)
    expect(result.existing!.monthlyPayment).toBeCloseTo(1_110.21, 1)
    expect(result.proposed!.monthlyPayment).toBeCloseTo(1_012.45, 1)

    // Positive = the refinance is cheaper. The fee is a candidate cost, so the
    // fee delta is negative and the break-even lands at month 21.
    expect(result.comparison!.feesDelta).toBe(-2_000)
    expect(result.comparison!.firstPaymentDelta).toBeCloseTo(97.75, 1)
    expect(result.comparison!.breakEvenMonth).toBe(21)
    expect(result.comparison!.breaksEvenImmediately).toBe(false)
  })

  it('capitalizes the fee into the principal instead of charging it again in cash', () => {
    const result = computeRefinance({ ...base, feeMode: 'capitalized' })

    expect(result.ready).toBe(true)
    expect(result.proposedPrincipal).toBe(102_000)
    expect(result.comparison!.feesDelta).toBe(0)
    // The capitalized payment must be above the no-fee payment but below the
    // cash-fee break-even's total first outlay (102,000 vs 100,000 + 2,000).
    expect(result.proposed!.monthlyPayment).toBeGreaterThan(1_012.45)
    expect(result.proposed!.monthlyPayment).toBeCloseTo(1_032.7, 1)
  })

  it('reports an effective annual cost that reconciles to each side schedule', () => {
    const result = computeRefinance({ ...base, feeMode: 'cash' })

    // The existing side is a level 6% annuity, so its monthly IRR is exactly
    // 0.5%: 1.005^12 - 1 = 6.1678%. The proposed 4% annuity with a 2,000 cash
    // fee nets 98,000 and still repays the 4% schedule, so its effective cost
    // lands near 4.52% instead of the 4% contract rate.
    expect(result.existing!.metrics.effectiveAnnualCostPercent).toBeCloseTo(6.1678, 3)
    expect(result.proposed!.metrics.effectiveAnnualCostPercent).toBeCloseTo(4.52, 1)
    expect(result.proposed!.metrics.effectiveAnnualCostPercent!).toBeGreaterThan(4)
    expect(result.existing!.metrics.durationMonths).toBeGreaterThan(0)
    expect(result.proposed!.metrics.durationMonths).toBeGreaterThan(0)
  })

  it('never invents a missing balance, rate, type, method or remaining term', () => {
    const cases: Array<[Partial<ExistingMortgageTrack>, string]> = [
      [{ currentBalance: null }, 'balance'],
      [{ contractedAnnualRate: null }, 'rate'],
      [{ type: null }, 'type'],
      [{ method: null }, 'method'],
      [{ remainingMonths: null }, 'remainingMonths'],
    ]

    for (const [overrides, field] of cases) {
      const result = computeRefinance({
        ...base,
        tracks: [track(overrides)],
        feeMode: 'cash',
      })
      expect(result.ready).toBe(false)
      expect(result.missing).toContain(`t1:${field}`)
      expect(result.existing).toBeNull()
      expect(result.comparison).toBeNull()
    }
  })

  it('names the proposed track fields that block the projection', () => {
    const cases: Array<[Partial<ProposedTrackInput>, string]> = [
      [{ type: null }, 'type'],
      [{ sharePercent: null }, 'share'],
      [{ sharePercent: 0 }, 'share'],
      [{ sharePercent: 101 }, 'share'],
      [{ annualRatePercent: null }, 'rate'],
      [{ annualRatePercent: 101 }, 'rate'],
      [{ termYears: 0 }, 'term'],
      [{ termYears: 10.5 }, 'term'],
      [{ method: null }, 'method'],
    ]

    for (const [override, field] of cases) {
      const result = computeRefinance({
        ...base,
        proposedTracks: [{ ...base.proposedTracks[0], ...override }],
        feeMode: 'cash',
      })
      expect(result.ready).toBe(false)
      expect(result.missing).toContain(`proposed:0:${field}`)
      expect(result.proposed).toBeNull()
    }
  })

  it('splits the new principal across proposed tracks by share', () => {
    const result = computeRefinance({
      ...base,
      proposedTracks: [
        {
          type: 'fixed',
          sharePercent: 50,
          annualRatePercent: 4,
          termYears: 10,
          method: 'spitzer',
          resetMonths: 0,
        },
        {
          type: 'fixed',
          sharePercent: 50,
          annualRatePercent: 5,
          termYears: 10,
          method: 'spitzer',
          resetMonths: 0,
        },
      ],
      feeMode: 'cash',
    })

    expect(result.ready).toBe(true)
    expect(result.proposedAllocations).toEqual([50_000, 50_000])
    // 50k at 4% (506.23) + 50k at 5% (530.33).
    expect(result.proposed!.monthlyPayment).toBeCloseTo(1_036.56, 1)
    expect(result.proposed!.monthly.length).toBe(120)
  })

  it('capitalizes the fee across the proposed shares', () => {
    const result = computeRefinance({
      ...base,
      proposedTracks: [
        {
          type: 'fixed',
          sharePercent: 60,
          annualRatePercent: 4,
          termYears: 10,
          method: 'spitzer',
          resetMonths: 0,
        },
        {
          type: 'fixed',
          sharePercent: 40,
          annualRatePercent: 4,
          termYears: 10,
          method: 'spitzer',
          resetMonths: 0,
        },
      ],
      feeMode: 'capitalized',
    })

    expect(result.ready).toBe(true)
    expect(result.proposedPrincipal).toBe(102_000)
    expect(result.proposedAllocations).toEqual([61_200, 40_800])
    expect(result.comparison!.feesDelta).toBe(0)
  })

  it('applies the reset assumption on the existing track at its recorded reset month', () => {
    const variable = track({
      type: 'variable',
      linkage: 'unlinked',
      currentBalance: 100_000,
      contractedAnnualRate: 5,
      remainingMonths: 12,
      resetMonths: 60,
      // The March payment is 3 projected months away, so the reset applies to
      // month 3, not to a cadence counted from month zero.
      nextRateResetDate: '2027-02-21',
      lastRateResetDate: '2022-02-21',
    })
    const input = { ...base, tracks: [variable], feeAmount: 0, feeMode: 'cash' as const,
      proposedTracks: [{ ...base.proposedTracks[0], annualRatePercent: 5 }] }

    const flat = computeRefinance({ ...input, resetStepPercent: 0 })
    const stepped = computeRefinance({ ...input, resetStepPercent: 1 })

    expect(flat.ready).toBe(true)
    expect(stepped.ready).toBe(true)
    // 100,000 at 5% over 12 months is 8,560.75; the first two months are the
    // same on both paths, then +1pp moves the payment to 8,599.63.
    expect(flat.existing!.monthly[0].paid).toBeCloseTo(8_560.75, 2)
    expect(stepped.existing!.monthly[0].paid).toBeCloseTo(flat.existing!.monthly[0].paid, 6)
    expect(stepped.existing!.monthly[1].paid).toBeCloseTo(flat.existing!.monthly[1].paid, 6)
    expect(stepped.existing!.monthly[2].paid).toBeCloseTo(8_599.63, 2)
    // Standard-schedule sums: 2,728.98 flat versus 3,117.76 after the reset.
    expect(flat.existing!.totalInterest).toBeCloseTo(2_728.98, 2)
    expect(stepped.existing!.totalInterest).toBeCloseTo(3_117.76, 2)
  })

  it('holds flat tracks flat and applies the same assumption to a new variable track', () => {
    const flatTracks = computeRefinance({ ...base, feeMode: 'cash', resetStepPercent: 0 })
    const stepped = computeRefinance({ ...base, feeMode: 'cash', resetStepPercent: 1 })
    // The fixed existing track has no reset, so its schedule cannot move.
    expect(stepped.existing).toEqual(flatTracks.existing)

    const proposed = (resetStepPercent: number) =>
      computeRefinance({
        ...base,
        feeAmount: 0,
        feeMode: 'cash' as const,
        resetStepPercent,
        proposedTracks: [
          {
            type: 'variable',
            sharePercent: 100,
            annualRatePercent: 5,
            termYears: 10,
            method: 'spitzer',
            resetMonths: 60,
          },
        ],
      })
    const flatProposal = proposed(0)
    const steppedProposal = proposed(1)

    // The new track's own five-year calendar resets at month 61.
    expect(flatProposal.proposed!.monthly[59].paid).toBeCloseTo(
      steppedProposal.proposed!.monthly[59].paid,
      6,
    )
    expect(steppedProposal.proposed!.monthly[60].paid).toBeGreaterThan(
      flatProposal.proposed!.monthly[60].paid,
    )
    // 27,278.62 flat versus 28,835.16 after the month-61 reset.
    expect(flatProposal.proposed!.totalInterest).toBeCloseTo(27_278.62, 1)
    expect(steppedProposal.proposed!.totalInterest).toBeCloseTo(28_835.16, 1)
  })

  it('refuses an invalid as-of date or reset assumption instead of guessing', () => {
    const badDate = computeRefinance({ ...base, feeMode: 'cash', asOfDate: '2026-02-30' })
    expect(badDate.ready).toBe(false)
    expect(badDate.missing).toContain('asOf:invalid')

    for (const step of [NaN, Infinity, -101, 101]) {
      const result = computeRefinance({ ...base, feeMode: 'cash', resetStepPercent: step })
      expect(result.ready).toBe(false)
      expect(result.missing).toContain('resetStep:invalid')
    }
  })

  it('splits a multi-track existing mortgage into one combined monthly schedule', () => {
    const result = computeRefinance({
      ...base,
      tracks: [
        track({ id: 'a', currentBalance: 60_000, remainingMonths: 120 }),
        track({ id: 'b', currentBalance: 40_000, remainingMonths: 60 }),
      ],
      feeMode: 'cash',
    })

    expect(result.ready).toBe(true)
    expect(result.totalBalance).toBe(100_000)
    expect(result.existing!.termMonths).toBe(120)
    expect(result.existing!.monthly[0].paid).toBeGreaterThan(0)
    // Both tracks contribute: 60k over 120 months (666.12) plus 40k over 60
    // months (773.31), for a combined first payment of 1,439.44.
    expect(result.existing!.monthly[0].paid).toBeCloseTo(1_439.44, 1)
  })

  it('prices an existing balloon as interest only until its maturity payment', () => {
    const result = computeRefinance({
      ...base,
      tracks: [track({ balloonPercent: 100 })],
      feeAmount: 0,
      feeMode: 'cash',
    })

    expect(result.ready).toBe(true)
    // 100,000 at 6% with no scheduled principal: 500 a month, and the whole
    // balance is the balloon due at month 120.
    expect(result.existing!.monthlyPayment).toBeCloseTo(500, 2)
    expect(result.existing!.balloonDue).toBeCloseTo(100_000, 6)
    expect(result.existing!.monthly[119].closing).toBe(0)
    expect(result.hasBalloon).toBe(true)
  })

  it('prices a proposed partial balloon and reports it on the proposed side', () => {
    const result = computeRefinance({
      ...base,
      feeAmount: 0,
      feeMode: 'cash',
      proposedTracks: [{ ...base.proposedTracks[0], balloonPercent: 40 }],
    })

    expect(result.ready).toBe(true)
    expect(result.proposed!.balloonDue).toBeCloseTo(40_000, 6)
    // Amortizing only 60,000 must cost less each month than the full 100,000.
    expect(result.proposed!.monthlyPayment).toBeLessThan(1_012.45)
    expect(result.hasBalloon).toBe(true)
  })

  it('names an unsupported grace-plus-balloon combination instead of pricing it', () => {
    const result = computeRefinance({
      ...base,
      tracks: [track({ balloonPercent: 50, graceMonths: 6 })],
      feeAmount: 0,
      feeMode: 'cash',
    })

    expect(result.ready).toBe(false)
    expect(result.missing).toContain('t1:balloonGrace')
    expect(result.existing).toBeNull()
  })

  it('blocks a proposed balloon percentage outside 0-100', () => {
    for (const balloonPercent of [-1, 101, Number.NaN, Number.POSITIVE_INFINITY]) {
      const result = computeRefinance({
        ...base,
        feeAmount: 0,
        feeMode: 'cash',
        proposedTracks: [{ ...base.proposedTracks[0], balloonPercent }],
      })
      expect(result.ready, String(balloonPercent)).toBe(false)
      expect(result.missing).toContain('proposed:0:balloon')
    }
  })
})

describe('computeRefinance staged draws', () => {
  const draw = (monthIndex: number, amount: number, trackIndex = 0) => ({
    trackIndex,
    monthIndex,
    amount,
  })
  const withDraws = (
    disbursements: { trackIndex: number; monthIndex: number; amount: number }[] | undefined,
    overrides: Partial<ProposedTrackInput> = {},
  ) =>
    computeRefinance({
      ...base,
      feeAmount: 0,
      feeMode: 'cash',
      proposedTracks: [{ ...base.proposedTracks[0], ...overrides }],
      disbursements,
    })

  it('pays only drawn capital while the approved principal stays on the card', () => {
    const full = withDraws(undefined)
    const staged = withDraws([draw(1, 40_000), draw(7, 60_000)])

    expect(staged.ready).toBe(true)
    expect(staged.proposedPrincipal).toBe(100_000)
    expect(staged.proposed!.totalPaid).toBeGreaterThan(0)
    expect(staged.proposed!.totalPaid).toBeLessThan(full.proposed!.totalPaid)
    expect(staged.proposed!.totalInterest).toBeLessThan(full.proposed!.totalInterest)
    expect(staged.proposed!.monthly[0].paid).toBeLessThan(full.proposed!.monthly[0].paid)
  })

  it('reports the payment after the final draw as representative', () => {
    const full = withDraws(undefined)
    const staged = withDraws([draw(1, 40_000), draw(7, 60_000)])
    const noDrawAtMonthOne = withDraws([draw(3, 100_000)])

    expect(full.proposed!.representativePayment).toBe(full.proposed!.monthlyPayment)
    expect(staged.proposed!.monthlyPayment).toBeLessThan(
      staged.proposed!.representativePayment,
    )
    expect(staged.proposed!.representativePayment).toBeCloseTo(
      staged.proposed!.monthly[6].paid,
      6,
    )
    expect(noDrawAtMonthOne.proposed!.monthlyPayment).toBe(0)
    expect(noDrawAtMonthOne.proposed!.representativePayment).toBeGreaterThan(0)
    expect(noDrawAtMonthOne.proposed!.representativePayment).toBeCloseTo(
      noDrawAtMonthOne.proposed!.monthly[2].paid,
      6,
    )
  })

  it('does not draw a track that has no events once staging is used', () => {
    const twoTracks = [
      { ...base.proposedTracks[0], sharePercent: 50 },
      { ...base.proposedTracks[0], sharePercent: 50 },
    ]
    const input = { ...base, feeAmount: 0, feeMode: 'cash' as const, proposedTracks: twoTracks }
    const full = computeRefinance(input)
    const half = computeRefinance({
      ...input,
      disbursements: [draw(1, 50_000, 0)],
    })

    expect(half.ready).toBe(true)
    expect(half.proposed!.totalPaid).toBeLessThan(full.proposed!.totalPaid * 0.75)
  })

  it('rejects malformed draws and a per-track draw above its allocation', () => {
    for (const bad of [
      draw(0, 1),
      draw(121, 1),
      draw(1.5, 1),
      draw(1, 0),
      draw(1, -1),
      draw(1, Number.NaN),
      draw(1, Number.POSITIVE_INFINITY),
      draw(1, 1, 1),
    ]) {
      const result = withDraws([bad])
      expect(result.ready, JSON.stringify(bad)).toBe(false)
      expect(result.proposed).toBeNull()
    }

    expect(withDraws([draw(0, 1)]).missing).toContain('proposed:draw')
    expect(withDraws([draw(1, 100_001)]).missing).toContain('proposed:0:drawAmount')
    expect(withDraws([draw(1, 100_000)]).ready).toBe(true)
  })

  it('refuses a partial balloon with draws and settles a full balloon at maturity', () => {
    const partial = withDraws([draw(1, 50_000)], { balloonPercent: 30 })
    expect(partial.ready).toBe(false)
    expect(partial.missing).toContain('proposed:0:drawBalloon')

    const full = withDraws([draw(1, 50_000), draw(120, 50_000)], {
      balloonPercent: 100,
    })
    expect(full.ready).toBe(true)
    expect(full.proposed!.balloonDue).toBe(100_000)
  })

  it('round-trips draws through snapshot version 4 without changing the projection', () => {
    const before = withDraws([draw(1, 40_000), draw(7, 60_000)])
    const snapshot = buildRefinanceSnapshot({
      existingTracks: base.tracks,
      proposals: [
        {
          label: 'Staged',
          proposedTracks: base.proposedTracks,
          feeAmount: 0,
          feeMode: 'cash',
          disbursements: [draw(1, 40_000), draw(7, 60_000)],
        },
      ],
      existingResetStepPercent: 0,
    })!
    const after = computeRefinance({
      ...base,
      feeAmount: 0,
      feeMode: 'cash',
      proposedTracks: toProposedTrackInputs(
        proposedTracksFromSnapshot(snapshot.proposals[0].proposedTracks),
      ),
      disbursements: snapshot.proposals[0].disbursements,
    })

    expect(after.ready).toBe(true)
    expect(after.proposed!.totalPaid).toBeCloseTo(before.proposed!.totalPaid, 6)
    expect(after.proposed!.totalInterest).toBeCloseTo(before.proposed!.totalInterest, 6)
  })
})

describe('computeRefinanceSet', () => {
  const proposed = base.proposedTracks[0]
  const setInput = {
    existingLabel: 'Existing',
    tracks: [track()],
    asOfDate: '2026-11-21',
    resetStepPercent: 0,
  }

  it('prices each proposal against the same shared existing side', () => {
    const set = computeRefinanceSet({
      ...setInput,
      proposals: [
        { id: 'a', label: 'With fee', proposedTracks: [proposed], feeAmount: 2_000, feeMode: 'cash' },
        {
          id: 'b',
          label: 'No fee',
          proposedTracks: [{ ...proposed, annualRatePercent: 4.5 }],
          feeAmount: 0,
          feeMode: 'cash',
        },
      ],
    })

    expect(set.existing).not.toBeNull()
    expect(set.totalBalance).toBe(100_000)
    expect(set.proposals.map((item) => item.id)).toEqual(['a', 'b'])
    expect(set.proposals.every((item) => item.ready)).toBe(true)
    // 100k at 4% over 120 months is 1,012.45; 4.5% is higher.
    expect(set.proposals[0].proposed!.monthlyPayment).toBeCloseTo(1_012.45, 1)
    expect(set.proposals[1].proposed!.monthlyPayment).toBeGreaterThan(
      set.proposals[0].proposed!.monthlyPayment,
    )
    // The fee makes proposal A break even at month 21; B is cheaper from month 1.
    expect(set.proposals[0].comparison!.breakEvenMonth).toBe(21)
    expect(set.proposals[1].comparison!.breaksEvenImmediately).toBe(true)
    // Both comparisons use the same keep side, so its payment cannot drift.
    expect(set.proposals[0].existing!.monthlyPayment).toBeCloseTo(
      set.proposals[1].existing!.monthlyPayment,
      6,
    )
  })

  it('keeps the existing side and other proposals when one proposal is incomplete', () => {
    const set = computeRefinanceSet({
      ...setInput,
      proposals: [
        { id: 'valid', label: '', proposedTracks: [proposed], feeAmount: 0, feeMode: 'cash' },
        {
          id: 'invalid',
          label: '',
          proposedTracks: [{ ...proposed, annualRatePercent: null }],
          feeAmount: 0,
          feeMode: 'cash',
        },
      ],
    })

    expect(set.existing).not.toBeNull()
    expect(set.proposals[0].ready).toBe(true)
    expect(set.proposals[1].ready).toBe(false)
    expect(set.proposals[1].missing).toContain('proposed:0:rate')
    // The invalid proposal does not hide the keep side it is compared to.
    expect(set.proposals[1].existing).not.toBeNull()
    expect(set.proposals[1].proposed).toBeNull()
  })

  it('confines a bad fee to its own proposal', () => {
    const set = computeRefinanceSet({
      ...setInput,
      proposals: [
        { id: 'bad', label: '', proposedTracks: [proposed], feeAmount: NaN, feeMode: 'cash' },
        { id: 'good', label: '', proposedTracks: [proposed], feeAmount: 0, feeMode: 'cash' },
      ],
    })

    expect(set.existing).not.toBeNull()
    expect(set.proposals[0].ready).toBe(false)
    expect(set.proposals[0].missing).toContain('fee:invalid')
    expect(set.proposals[1].ready).toBe(true)
  })
})

describe('allocateByShares', () => {
  it('splits a principal exactly and keeps whole-shekel parts balanced', () => {
    expect(allocateByShares(100_000, [50, 50])).toEqual([50_000, 50_000])
    expect(allocateByShares(100_000, [33.33, 33.33, 33.34])).toEqual([33_330, 33_330, 33_340])
    // Equal thirds: the first track takes the odd shekel (largest-remainder).
    expect(allocateByShares(100, [1, 1, 1])).toEqual([34, 33, 33])
  })

  it('reconciles a fractional principal without negative parts', () => {
    const parts = allocateByShares(100_000.5, [33.33, 33.33, 33.34])
    expect(parts.reduce((sum, part) => sum + part, 0)).toBeCloseTo(100_000.5, 2)
    expect(parts.every((part) => part >= 0)).toBe(true)
  })

  it('returns zeroes when there is no principal or no share', () => {
    expect(allocateByShares(0, [50, 50])).toEqual([0, 0])
    expect(allocateByShares(100_000, [0, 0])).toEqual([0, 0])
    expect(allocateByShares(100_000, [])).toEqual([])
  })
})
