/**
 * The reviewed-extraction gate: OCR text is untrusted, so every value is
 * parsed under a strict rule and only accepted candidates reach a track.
 *
 * The money and date expectations are hand-computed, not snapshots: a
 * misread payoff balance must stay unknown rather than become 0.
 */
import { describe, expect, it } from 'vitest'
import { MAX_YEARS } from '@/lib/amortization'
import {
  emptyExistingMortgageTrack,
  type ExistingMortgageTrack,
} from '@/features/refinance/existingMortgage'
import {
  appendSourceDocumentIds,
  applyReviewedFields,
  MAX_SOURCE_DOCUMENTS,
  parseExtractedField,
  type ExtractedCandidate,
} from '@/features/refinance/documentReview'

function candidate(
  field: string,
  rawText: string,
  overrides: Partial<ExtractedCandidate> = {},
): ExtractedCandidate {
  return {
    documentId: 'doc-1',
    trackId: 'track-1',
    field,
    rawText,
    page: 1,
    confidence: 0.9,
    ...overrides,
  }
}

function track(id: string, values: Partial<ExistingMortgageTrack> = {}): ExistingMortgageTrack {
  return { ...emptyExistingMortgageTrack(id), ...values }
}

describe('parseExtractedField', () => {
  it.each([
    ['1,234,567.89', 1234567.89],
    ['₪ 850,000', 850000],
    ['0', 0],
    ['12000', 12000],
  ])('reads the money value %s', (raw, expected) => {
    expect(parseExtractedField('currentBalance', raw)).toEqual({ ok: true, value: expected })
  })

  it.each([
    ['', 'empty'],
    ['בערך 100', 'not_a_number'],
    ['12,34,567', 'not_a_number'],
    ['-500', 'negative'],
    ['1,000,000,000,001', 'too_large'],
  ])('refuses %s as %s instead of guessing', (raw, reason) => {
    expect(parseExtractedField('currentBalance', raw)).toEqual({ ok: false, reason })
  })

  it('bounds a rate at 0 to 100 percent', () => {
    expect(parseExtractedField('contractedAnnualRate', '4.37')).toEqual({ ok: true, value: 4.37 })
    expect(parseExtractedField('contractedAnnualRate', '100')).toEqual({ ok: true, value: 100 })
    expect(parseExtractedField('contractedAnnualRate', '100.01')).toEqual({
      ok: false,
      reason: 'out_of_range',
    })
    expect(parseExtractedField('contractedAnnualRate', '-0.15')).toEqual({
      ok: false,
      reason: 'negative',
    })
  })

  it('bounds term months at 1 and MAX_YEARS', () => {
    expect(parseExtractedField('remainingMonths', '240')).toEqual({ ok: true, value: 240 })
    expect(parseExtractedField('remainingMonths', String(MAX_YEARS * 12))).toEqual({
      ok: true,
      value: MAX_YEARS * 12,
    })
    expect(parseExtractedField('remainingMonths', '0')).toEqual({
      ok: false,
      reason: 'out_of_range',
    })
    expect(parseExtractedField('remainingMonths', String(MAX_YEARS * 12 + 1))).toEqual({
      ok: false,
      reason: 'out_of_range',
    })
    expect(parseExtractedField('remainingMonths', '240.5')).toEqual({
      ok: false,
      reason: 'not_a_number',
    })
  })

  it('allows a zero reset cadence but not above 120 months', () => {
    expect(parseExtractedField('resetMonths', '0')).toEqual({ ok: true, value: 0 })
    expect(parseExtractedField('resetMonths', '120')).toEqual({ ok: true, value: 120 })
    expect(parseExtractedField('resetMonths', '121')).toEqual({
      ok: false,
      reason: 'out_of_range',
    })
  })

  it.each([
    ['01/03/2027', '2027-03-01'],
    ['1.3.2027', '2027-03-01'],
    ['2027-03-01', '2027-03-01'],
    ['29/02/2028', '2028-02-29'],
    ['31/12/2026', '2026-12-31'],
  ])('normalizes the date %s to %s', (raw, expected) => {
    expect(parseExtractedField('nextRateResetDate', raw)).toEqual({ ok: true, value: expected })
  })

  it.each(['31/02/2027', '29/02/2027', '2027-13-01', '03/04/27', ''])(
    'refuses the impossible or ambiguous date %s',
    (raw) => {
      expect(parseExtractedField('nextRateResetDate', raw)).toEqual({
        ok: false,
        reason: 'not_a_date',
      })
    },
  )

  it('refuses a field it has no rule for', () => {
    expect(parseExtractedField('graceMode', 'x')).toEqual({
      ok: false,
      reason: 'unknown_field',
    })
  })
})

describe('applyReviewedFields', () => {
  it('writes only the named track and field', () => {
    const first = track('track-1', { currentBalance: 100_000 })
    const second = track('track-2', { currentBalance: null })

    const result = applyReviewedFields(
      [first, second],
      [candidate('currentBalance', '250,000.5', { trackId: 'track-2' })],
    )

    expect(result.changes).toEqual([
      { trackId: 'track-2', field: 'currentBalance', from: null, to: 250000.5 },
    ])
    // The unrelated track is untouched, same reference and same value.
    expect(result.tracks[0]).toBe(first)
    expect(result.tracks[1]).toMatchObject({ currentBalance: 250000.5 })
    // Fields outside the accepted candidate stay unknown.
    expect(result.tracks[1].originalPrincipal).toBeNull()
    expect(result.rejected).toEqual([])
  })

  it('refuses a candidate for a track the user does not have', () => {
    const result = applyReviewedFields(
      [track('track-1')],
      [candidate('currentBalance', '1000', { trackId: 'someone-else' })],
    )
    expect(result.changes).toEqual([])
    expect(result.rejected).toEqual([{ candidate: expect.anything(), reason: 'unknown_track' }])
  })

  it('reports the parse failure instead of writing a default', () => {
    const result = applyReviewedFields([track('track-1')], [candidate('currentBalance', 'לא קריא')])
    expect(result.tracks[0].currentBalance).toBeNull()
    expect(result.rejected[0]?.reason).toBe('not_a_number')
  })

  it('rejects both readings when two candidates disagree', () => {
    const result = applyReviewedFields(
      [track('track-1')],
      [candidate('currentBalance', '1000'), candidate('currentBalance', '2000')],
    )
    expect(result.changes).toEqual([])
    expect(result.tracks[0].currentBalance).toBeNull()
    expect(result.rejected.map((entry) => entry.reason)).toEqual(['conflict', 'conflict'])
  })

  it('applies an identical duplicate once', () => {
    const result = applyReviewedFields(
      [track('track-1')],
      [candidate('currentBalance', '1,000'), candidate('currentBalance', '1000')],
    )
    expect(result.changes).toHaveLength(1)
    expect(result.tracks[0].currentBalance).toBe(1000)
  })

  it('is idempotent: applying the same accepted list twice changes nothing', () => {
    const accepted = [candidate('currentBalance', '1,000'), candidate('maturityDate', '01/03/2040')]
    const first = applyReviewedFields([track('track-1')], accepted)
    const second = applyReviewedFields(first.tracks, accepted)

    expect(first.changes).toHaveLength(2)
    expect(second.changes).toEqual([])
    expect(second.tracks).toEqual(first.tracks)
  })
})

describe('appendSourceDocumentIds', () => {
  it('keeps order, drops repeats and reports ids over the schema cap', () => {
    const existing = Array.from({ length: MAX_SOURCE_DOCUMENTS }, (_, index) => `doc-${index}`)

    const duplicate = appendSourceDocumentIds(existing, ['doc-3', 'doc-new'])
    expect(duplicate.ids).toHaveLength(MAX_SOURCE_DOCUMENTS)
    expect(duplicate.ids).not.toContain('doc-new')
    expect(duplicate.dropped).toEqual(['doc-new'])

    const room = appendSourceDocumentIds(['doc-1'], ['doc-2', 'doc-1', 'doc-3'])
    expect(room).toEqual({ ids: ['doc-1', 'doc-2', 'doc-3'], dropped: [] })
  })
})
