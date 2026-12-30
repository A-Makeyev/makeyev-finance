import type { AmortizationMethod, TrackType } from '@/lib/amortization'
import type { ExistingMortgageTrack } from './existingMortgage'
import type { SavedFieldSource } from './documentReview'
import { allocateByShares, type FeeMode, type ProposedTrackInput } from './computeRefinance'
import {
  MAX_REFINANCE_DRAWS,
  MAX_REFINANCE_PROPOSALS,
  refinanceSnapshotSchema,
} from '@/server/refinances/schema'

/**
 * The snapshot a saved refinance plan stores.
 *
 * It keeps the existing mortgage's tracks (which may still contain unknown
 * `null`s, exactly as entered) and every named proposal as NUMBERS, not display
 * text: a proposal is a priced mix, so every proposed share, rate and term must
 * already be known before it can be saved. Loading the snapshot re-prices both
 * sides through the shared engine, so no computed figure is ever stored.
 */
export interface RefinanceProposedTrackSnapshot {
  type: TrackType
  sharePercent: number
  annualRatePercent: number
  termYears: number
  method: AmortizationMethod
  resetMonths: number
  /** Percent left for one payment at maturity; null means fully amortizing. */
  balloonPercent: number | null
}

/**
 * One saved draw. `trackIndex` points into the proposal's own track array, so
 * a stored plan never depends on the editor's generated track ids.
 */
export interface RefinanceDisbursementSnapshot {
  trackIndex: number
  monthIndex: number
  amount: number
}

export interface RefinanceProposalSnapshot {
  /** Optional; empty means the UI shows a localized "Proposal N". */
  label: string
  proposedTracks: RefinanceProposedTrackSnapshot[]
  feeAmount: number
  feeMode: FeeMode
  disbursements: RefinanceDisbursementSnapshot[]
}

export interface RefinanceSnapshot {
  version: 4
  existingTracks: ExistingMortgageTrack[]
  proposals: RefinanceProposalSnapshot[]
  /** The cumulative rate change assumed at each reset when it was saved. */
  existingResetStepPercent: number
  /** Where an existing-track value came from, when a document supplied it. */
  fieldSources: SavedFieldSource[]
}

export interface RefinanceProposalSnapshotInput {
  label: string
  proposedTracks: ProposedTrackInput[]
  feeAmount: number
  feeMode: FeeMode
  /** Omitted or empty means the current single draw at month 1. */
  disbursements?: RefinanceDisbursementSnapshot[]
}

/**
 * A snapshot for storage, or null when any proposal is not yet fully entered.
 * Only completed proposals are savable: the server requires every share, rate
 * and term, and a half-typed field must not become a zero. Saving is all or
 * nothing so a stored plan never silently loses a proposal.
 */
export function buildRefinanceSnapshot(input: {
  existingTracks: ExistingMortgageTrack[]
  proposals: RefinanceProposalSnapshotInput[]
  /** Defaults to 0 (flat rates) for callers that have no assumption to pass. */
  existingResetStepPercent?: number
  /** Provenance entries from document application, already in snapshot shape. */
  fieldSources?: SavedFieldSource[]
}): RefinanceSnapshot | null {
  if (
    input.proposals.length === 0 ||
    input.proposals.length > MAX_REFINANCE_PROPOSALS
  ) {
    return null
  }

  // Approved amounts for draw validation come from the same allocation the
  // engine uses. If any existing balance is still unknown, the approved amount
  // is unknown too, so a plan with draws is refused below rather than stored
  // with an unchecked amount.
  const totalBalance = input.existingTracks.every(
    (track) =>
      typeof track.currentBalance === 'number' &&
      Number.isFinite(track.currentBalance) &&
      track.currentBalance > 0,
  )
    ? input.existingTracks.reduce((sum, track) => sum + (track.currentBalance ?? 0), 0)
    : null

  const proposals: RefinanceProposalSnapshot[] = []
  for (const proposal of input.proposals) {
    if (proposal.proposedTracks.length === 0) return null
    const proposedTracks: RefinanceProposedTrackSnapshot[] = []
    for (const track of proposal.proposedTracks) {
      const balloonPercent = track.balloonPercent ?? null
      if (
        track.type === null ||
        track.sharePercent === null ||
        !(track.sharePercent > 0) ||
        track.annualRatePercent === null ||
        track.termYears === null ||
        !Number.isInteger(track.termYears) ||
        track.method === null ||
        (balloonPercent !== null &&
          (!Number.isFinite(balloonPercent) || balloonPercent <= 0 || balloonPercent > 100))
      ) {
        return null
      }
      proposedTracks.push({
        type: track.type,
        sharePercent: track.sharePercent,
        annualRatePercent: track.annualRatePercent,
        termYears: track.termYears,
        method: track.method,
        resetMonths: track.resetMonths ?? 0,
        balloonPercent,
      })
    }
    const disbursements = proposal.disbursements ?? []
    if (disbursements.length > MAX_REFINANCE_DRAWS) return null
    // Draws are checked against the approved amount. Without every balance the
    // approved amount is unknown, so a plan with draws cannot be saved yet.
    if (disbursements.length > 0 && totalBalance === null) return null
    const feeValid = Number.isFinite(proposal.feeAmount) && proposal.feeAmount >= 0
    const proposedPrincipal =
      totalBalance !== null && feeValid
        ? totalBalance + (proposal.feeMode === 'capitalized' ? proposal.feeAmount : 0)
        : null
    const allocations =
      proposedPrincipal !== null && proposedPrincipal > 0
        ? allocateByShares(
            proposedPrincipal,
            proposedTracks.map((track) => track.sharePercent),
          )
        : null
    const drawnByTrack = new Map<number, number>()
    for (const draw of disbursements) {
      const track = proposedTracks[draw.trackIndex]
      const balloon = track?.balloonPercent ?? 0
      if (
        !track ||
        !Number.isInteger(draw.trackIndex) ||
        !Number.isInteger(draw.monthIndex) ||
        draw.monthIndex < 1 ||
        draw.monthIndex > track.termYears * 12 ||
        !Number.isFinite(draw.amount) ||
        draw.amount <= 0 ||
        (balloon > 0 && balloon < 100)
      ) {
        return null
      }
      const drawn = (drawnByTrack.get(draw.trackIndex) ?? 0) + draw.amount
      drawnByTrack.set(draw.trackIndex, drawn)
      if (allocations && drawn - allocations[draw.trackIndex] > 0.005) return null
    }

    proposals.push({
      label: proposal.label.trim(),
      proposedTracks,
      feeAmount: proposal.feeAmount,
      feeMode: proposal.feeMode,
      disbursements,
    })
  }

  // Provenance for a track that is no longer in the form is not stored.
  const trackIds = new Set(input.existingTracks.map((track) => track.id))
  const fieldSources = (input.fieldSources ?? []).filter((entry) => trackIds.has(entry.trackId))

  const parsed = refinanceSnapshotSchema.safeParse({
    version: 4,
    existingTracks: input.existingTracks,
    proposals,
    existingResetStepPercent: input.existingResetStepPercent ?? 0,
    fieldSources,
  })
  return parsed.success ? parsed.data : null
}
