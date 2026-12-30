import { z } from 'zod'
import { MAX_REFINANCE_OFFERS, MAX_TRACKS, MAX_YEARS, TRACK_TYPES } from '@/lib/amortization'
import { existingMortgageTrackSchema } from '@/features/refinance/existingMortgage'
import { REVIEWABLE_TRACK_FIELDS } from '@/features/refinance/documentReview'

/**
 * The persisted shape of a saved refinance plan, and the validation of
 * anything arriving from the client.
 *
 * Mirrors the saved-comparison schema: the server re-validates every field
 * because a hidden or disabled control in the UI is not access control. The
 * existing tracks reuse the existing-mortgage schema, so their explicit
 * unknown-value convention (`null`, never a guess) survives a round trip.
 *
 * Version 4 adds staged disbursement events per proposal and, optionally, the
 * per-field document provenance of existing tracks. Version 3 added the
 * per-track balloon percentage. Older versions are still accepted on read and
 * normalize to version 4 with no draws, no field sources (and, before version
 * 3, no balloon).
 * Version 2 stored several named proposals against one shared existing
 * mortgage and one shared reset assumption. Version 1 stored a single proposal
 * at the top level and normalizes to one unnamed proposal, so saved work keeps
 * loading.
 */

export const MAX_SAVED_REFINANCES = 4
export const MAX_REFINANCE_PROPOSALS = MAX_REFINANCE_OFFERS
/** A proposal cannot store an unbounded draw grid. */
export const MAX_REFINANCE_DRAWS = 120

export const MAX_REFINANCE_LABEL_LENGTH = 60

/** Saves are a deliberate action, but the endpoint still gets its own budget. */
export const REFINANCE_SAVE_RATE_LIMIT = { windowSeconds: 60, max: 20 } as const

/** Uploads are larger and slower than saves, so they get a smaller budget. */
export const REFINANCE_DOCUMENT_RATE_LIMIT = { windowSeconds: 600, max: 10 } as const

const AMORTIZATION_METHODS = ['spitzer', 'equalPrincipal'] as const
const FEE_MODES = ['cash', 'capitalized'] as const
const MAX_MONEY = 1_000_000_000_000

export const refinanceProposedTrackSchema = z
  .object({
    type: z.enum(TRACK_TYPES),
    /** Share of the new principal, in percent; every proposed track must fund. */
    sharePercent: z.number().finite().gt(0).max(100),
    annualRatePercent: z.number().finite().min(0).max(100),
    termYears: z.number().int().min(1).max(MAX_YEARS),
    method: z.enum(AMORTIZATION_METHODS),
    resetMonths: z.number().int().min(0).max(120),
    /**
     * Share of the track principal left for one payment at maturity, in
     * percent. Null (or absent in an older plan) means fully amortizing.
     */
    balloonPercent: z.number().finite().gt(0).max(100).nullable().default(null),
  })
  .strict()

/** One entry of the existing side, so a saved plan does not depend on array order. */
export const refinanceFieldSourceSchema = z
  .object({
    trackId: z.string().min(1).max(60),
    field: z.enum(REVIEWABLE_TRACK_FIELDS),
    /** The private uploaded document, when it still exists; null when unknown. */
    documentId: z.string().min(1).max(64).nullable(),
    filename: z.string().trim().min(1).max(200),
  })
  .strict()

/** At most one source per track and reviewable field. */
export const MAX_REFINANCE_FIELD_SOURCES = MAX_TRACKS * REVIEWABLE_TRACK_FIELDS.length

/**
 * One staged draw, stored by the proposed track's position in the array so a
 * saved plan does not depend on the UI's ephemeral track ids.
 */
export const refinanceDisbursementSchema = z
  .object({
    trackIndex: z.number().int().min(0).max(MAX_TRACKS - 1),
    monthIndex: z.number().int().min(1).max(MAX_YEARS * 12),
    amount: z.number().finite().gt(0).max(MAX_MONEY),
  })
  .strict()

/** One named proposal before staged draws existed (versions 2 and 3). */
const refinanceProposalBaseSchema = z
  .object({
    /** Optional display name; the UI falls back to a localized "Proposal N". */
    label: z.string().trim().max(MAX_REFINANCE_LABEL_LENGTH),
    proposedTracks: z.array(refinanceProposedTrackSchema).min(1).max(MAX_TRACKS),
    feeAmount: z.number().finite().min(0).max(MAX_MONEY),
    feeMode: z.enum(FEE_MODES),
  })
  .strict()

/** One named proposal: its own tracks, fee, fee payment mode and draws. */
export const refinanceProposalSnapshotSchema = z
  .object({
    /** Optional display name; the UI falls back to a localized "Proposal N". */
    label: z.string().trim().max(MAX_REFINANCE_LABEL_LENGTH),
    proposedTracks: z.array(refinanceProposedTrackSchema).min(1).max(MAX_TRACKS),
    feeAmount: z.number().finite().min(0).max(MAX_MONEY),
    feeMode: z.enum(FEE_MODES),
    disbursements: z
      .array(refinanceDisbursementSchema)
      .max(MAX_REFINANCE_DRAWS)
      .default([]),
  })
  .strict()

const existingTracks = z.array(existingMortgageTrackSchema).min(1).max(MAX_TRACKS)
const resetStepPercent = z.number().finite().min(-100).max(100).default(0)

/** The current stored shape. */
export const refinanceSnapshotSchema = z
  .object({
    version: z.literal(4),
    existingTracks,
    proposals: z
      .array(refinanceProposalSnapshotSchema)
      .min(1)
      .max(MAX_REFINANCE_PROPOSALS),
    existingResetStepPercent: resetStepPercent,
    /** Origin of applied document values, keyed by track and field. */
    fieldSources: z
      .array(refinanceFieldSourceSchema)
      .max(MAX_REFINANCE_FIELD_SOURCES)
      .default([]),
  })
  .strict()

/** Version 3: balloons, but no staged draws. */
export const refinanceSnapshotV3Schema = z
  .object({
    version: z.literal(3),
    existingTracks,
    proposals: z
      .array(refinanceProposalBaseSchema)
      .min(1)
      .max(MAX_REFINANCE_PROPOSALS),
    existingResetStepPercent: resetStepPercent,
  })
  .strict()

/** Version 2: several proposals, no balloon percentage on any track. */
export const refinanceSnapshotV2Schema = z
  .object({
    version: z.literal(2),
    existingTracks,
    proposals: z
      .array(refinanceProposalBaseSchema)
      .min(1)
      .max(MAX_REFINANCE_PROPOSALS),
    existingResetStepPercent: resetStepPercent,
  })
  .strict()

/** The original single-proposal shape, read-only for backward compatibility. */
export const refinanceSnapshotV1Schema = z
  .object({
    version: z.literal(1),
    existingTracks,
    proposedTracks: z.array(refinanceProposedTrackSchema).min(1).max(MAX_TRACKS),
    feeAmount: z.number().finite().min(0).max(MAX_MONEY),
    feeMode: z.enum(FEE_MODES),
    existingResetStepPercent: resetStepPercent,
  })
  .strict()

export const storedRefinanceSnapshotSchema = z.union([
  refinanceSnapshotV1Schema,
  refinanceSnapshotV2Schema,
  refinanceSnapshotV3Schema,
  refinanceSnapshotSchema,
])

export const savedRefinanceInputSchema = z
  .object({
    label: z.string().trim().min(1).max(MAX_REFINANCE_LABEL_LENGTH),
    snapshot: refinanceSnapshotSchema,
  })
  .strict()

/**
 * Reads any stored version and returns the current shape. A version 2 plan has
 * no balloon percentage on its tracks, and the schema's null default fills
 * that in on parse; a version 1 proposal had no name, so it becomes one
 * unnamed proposal. The UI shows the localized default name while editing and
 * the saved plan's own label in the profile.
 */
export function normalizeRefinanceSnapshot(snapshot: unknown): RefinanceSnapshotInput {
  const parsed = storedRefinanceSnapshotSchema.parse(snapshot)
  if (parsed.version === 4) return parsed

  const proposals =
    parsed.version === 1
      ? [
          {
            label: '',
            proposedTracks: parsed.proposedTracks,
            feeAmount: parsed.feeAmount,
            feeMode: parsed.feeMode,
            disbursements: [],
          },
        ]
      : parsed.proposals.map((proposal) => ({ ...proposal, disbursements: [] }))

  return {
    version: 4,
    existingTracks: parsed.existingTracks,
    proposals,
    existingResetStepPercent: parsed.existingResetStepPercent,
    fieldSources: [],
  }
}

export type SavedRefinanceInput = z.infer<typeof savedRefinanceInputSchema>
export type RefinanceSnapshotInput = z.infer<typeof refinanceSnapshotSchema>
export type RefinanceProposalSnapshotInput = z.infer<typeof refinanceProposalSnapshotSchema>
export type StoredRefinanceSnapshotInput = z.infer<typeof storedRefinanceSnapshotSchema>
