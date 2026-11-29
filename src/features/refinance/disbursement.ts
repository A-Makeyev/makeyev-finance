/**
 * One staged draw against a proposed track's approved amount.
 *
 * `monthIndex` is the only timing the model stores: 1 is the first scheduled
 * payment month after the as-of date. Keeping a month instead of a calendar
 * date means a saved plan cannot drift away from its own schedule.
 */
export interface DisbursementEvent {
  id: string
  trackId: string
  monthIndex: number
  amount: number
}

/** One draw being edited. Values stay text so a trailing decimal is not eaten. */
export interface DisbursementDraft {
  id: string
  trackId: string
  monthText: string
  amountText: string
}

let draftSequence = 0

function nextDraftId(): string {
  draftSequence += 1
  return `draw-${draftSequence}`
}

/** A new row starts in month 1 with the amount still blank. */
export function createDisbursementDraft(trackId: string): DisbursementDraft {
  return { id: nextDraftId(), trackId, monthText: '1', amountText: '' }
}

/** Rebuilds a draft for a saved draw, against the loaded track's new id. */
export function disbursementDraft(
  trackId: string,
  monthIndex: number,
  amountText: string,
): DisbursementDraft {
  return { id: nextDraftId(), trackId, monthText: String(monthIndex), amountText }
}

function parseDraftNumber(value: string): number {
  const trimmed = value.trim().replace(/,/g, '')
  if (trimmed === '') return Number.NaN
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : Number.NaN
}

/** Parsed events for the engine and snapshot. Invalid text stays NaN. */
export function parseDisbursementDrafts(
  drafts: readonly DisbursementDraft[],
): DisbursementEvent[] {
  return drafts.map((draft) => ({
    id: draft.id,
    trackId: draft.trackId,
    monthIndex: parseDraftNumber(draft.monthText),
    amount: parseDraftNumber(draft.amountText),
  }))
}

/** The part of a proposed track the draw validation needs. */
export interface DisbursementTrack {
  id: string
  approvedAmount: number
  termMonths: number
}

export type DisbursementIssueCode =
  | 'unknown-track'
  | 'invalid-month'
  | 'invalid-amount'
  | 'over-approved'

export interface DisbursementIssue {
  eventId: string
  code: DisbursementIssueCode
}

/** Money comparisons tolerate sub-agora noise, like the cash-flow comparison. */
const EPSILON = 0.005

/**
 * Validates draw events against the proposal's tracks.
 *
 * Draws are all-or-nothing per plan: the caller must not price a plan that has
 * any issue. A draw may not exceed its track's approved amount, and the month
 * must be an actual period of that track's term. The approved amount stays
 * separate from what was drawn; nothing here mutates either.
 */
export function validateDisbursementEvents(
  events: readonly DisbursementEvent[],
  tracks: readonly DisbursementTrack[],
): DisbursementIssue[] {
  const tracksById = new Map(tracks.map((track) => [track.id, track]))
  const drawnByTrack = new Map<string, number>()
  const issues: DisbursementIssue[] = []

  for (const event of events) {
    const track = tracksById.get(event.trackId)
    if (!track) {
      issues.push({ eventId: event.id, code: 'unknown-track' })
      continue
    }
    if (
      !Number.isInteger(event.monthIndex) ||
      event.monthIndex < 1 ||
      event.monthIndex > track.termMonths
    ) {
      issues.push({ eventId: event.id, code: 'invalid-month' })
    }
    if (!Number.isFinite(event.amount) || event.amount <= 0) {
      issues.push({ eventId: event.id, code: 'invalid-amount' })
      continue
    }
    const drawn = (drawnByTrack.get(track.id) ?? 0) + event.amount
    drawnByTrack.set(track.id, drawn)
    if (drawn - track.approvedAmount > EPSILON) {
      issues.push({ eventId: event.id, code: 'over-approved' })
    }
  }

  return issues
}

/** The draws for one track, in payment-month order, in the engine's shape. */
export function trackDraws(
  events: readonly DisbursementEvent[],
  trackId: string,
): { monthIndex: number; amount: number }[] {
  return events
    .filter((event) => event.trackId === trackId)
    .map((event) => ({ monthIndex: event.monthIndex, amount: event.amount }))
    .sort((left, right) => left.monthIndex - right.monthIndex)
}
