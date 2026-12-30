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
  clearFieldSources,
  dropTrackFieldSources,
  fieldSourceKey,
  forgetFieldSourceDocumentId,
  MAX_SOURCE_DOCUMENTS,
  parseExtractedField,
  recordAppliedFieldSources,
  restoreFieldSources,
  serializeFieldSources,
  type AppliedFieldSources,
  type SavedFieldSource,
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

describe('applied field sources', () => {
  const first = { id: 'doc-a', filename: 'payoff-a.pdf' }
  const second = { id: 'doc-b', filename: 'payoff-b.pdf' }

  it('records only the fields a document actually changed', () => {
    const sources = recordAppliedFieldSources(
      {},
      [
        { trackId: 'track-1', field: 'currentBalance' },
        { trackId: 'track-2', field: 'maturityDate' },
      ],
      [
        { trackId: 'track-1', field: 'currentBalance', rawText: '850,000' },
        { trackId: 'track-2', field: 'maturityDate', rawText: '01/03/2040' },
        // Accepted but equal to the form value, so it is not in changes.
        { trackId: 'track-1', field: 'contractedAnnualRate', rawText: '4.8' },
      ],
      first,
    )

    expect(sources[fieldSourceKey('track-1', 'currentBalance')]).toEqual({
      documentId: 'doc-a',
      filename: 'payoff-a.pdf',
      rawText: '850,000',
    })
    expect(sources[fieldSourceKey('track-2', 'maturityDate')]).toEqual({
      documentId: 'doc-a',
      filename: 'payoff-a.pdf',
      rawText: '01/03/2040',
    })
    expect(sources[fieldSourceKey('track-1', 'contractedAnnualRate')]).toBeUndefined()
  })

  it('keeps the same map when nothing changed', () => {
    const existing: AppliedFieldSources = {
      [fieldSourceKey('track-1', 'currentBalance')]: {
        documentId: 'doc-a',
        filename: 'payoff-a.pdf',
        rawText: '850,000',
      },
    }
    expect(recordAppliedFieldSources(existing, [], [], second)).toBe(existing)
  })

  it('lets a second document replace the source of a field it changes', () => {
    const existing: AppliedFieldSources = {
      [fieldSourceKey('track-1', 'currentBalance')]: {
        documentId: 'doc-a',
        filename: 'payoff-a.pdf',
        rawText: '850,000',
      },
      [fieldSourceKey('track-1', 'maturityDate')]: {
        documentId: 'doc-a',
        filename: 'payoff-a.pdf',
        rawText: '01/03/2040',
      },
    }
    const next = recordAppliedFieldSources(
      existing,
      [{ trackId: 'track-1', field: 'currentBalance' }],
      [{ trackId: 'track-1', field: 'currentBalance', rawText: '820,000' }],
      second,
    )
    expect(next[fieldSourceKey('track-1', 'currentBalance')]).toEqual({
      documentId: 'doc-b',
      filename: 'payoff-b.pdf',
      rawText: '820,000',
    })
    // The untouched field keeps the first document.
    expect(next[fieldSourceKey('track-1', 'maturityDate')]?.documentId).toBe('doc-a')
  })

  it('drops a source when the user edits that field by hand', () => {
    const existing: AppliedFieldSources = {
      [fieldSourceKey('track-1', 'currentBalance')]: {
        documentId: 'doc-a',
        filename: 'payoff-a.pdf',
        rawText: '850,000',
      },
      [fieldSourceKey('track-1', 'contractedAnnualRate')]: {
        documentId: 'doc-a',
        filename: 'payoff-a.pdf',
        rawText: '4.8',
      },
      [fieldSourceKey('track-2', 'currentBalance')]: {
        documentId: 'doc-a',
        filename: 'payoff-a.pdf',
        rawText: '200,000',
      },
    }
    const next = clearFieldSources(existing, 'track-1', [
      'currentBalance',
      'type',
      'notAField',
    ])
    expect(next[fieldSourceKey('track-1', 'currentBalance')]).toBeUndefined()
    expect(next[fieldSourceKey('track-1', 'contractedAnnualRate')]?.rawText).toBe('4.8')
    expect(next[fieldSourceKey('track-2', 'currentBalance')]?.rawText).toBe('200,000')
    // An unrelated field name leaves the map untouched.
    expect(clearFieldSources(existing, 'track-1', ['type'])).toBe(existing)
  })

  it('drops every source for a removed track and keeps the rest', () => {
    const existing: AppliedFieldSources = {
      [fieldSourceKey('track-1', 'currentBalance')]: {
        documentId: 'doc-a',
        filename: 'payoff-a.pdf',
        rawText: '850,000',
      },
      [fieldSourceKey('track-1', 'remainingMonths')]: {
        documentId: 'doc-a',
        filename: 'payoff-a.pdf',
        rawText: '240',
      },
      [fieldSourceKey('track-2', 'currentBalance')]: {
        documentId: 'doc-a',
        filename: 'payoff-a.pdf',
        rawText: '200,000',
      },
    }
    const next = dropTrackFieldSources(existing, 'track-1')
    expect(Object.keys(next)).toEqual([fieldSourceKey('track-2', 'currentBalance')])
    expect(dropTrackFieldSources(existing, 'track-9')).toBe(existing)
  })
})

describe('saved field sources', () => {
  it('serializes entries in track and field order and drops removed tracks', () => {
    const sources: AppliedFieldSources = {
      [fieldSourceKey('track-2', 'maturityDate')]: {
        documentId: 'doc-b',
        filename: 'approval.pdf',
        rawText: '01/03/2040',
      },
      [fieldSourceKey('track-1', 'currentBalance')]: {
        documentId: 'doc-a',
        filename: 'payoff.pdf',
        rawText: '850,000',
      },
      [fieldSourceKey('track-1', 'contractedAnnualRate')]: {
        documentId: '',
        filename: 'payoff.pdf',
      },
    }

    expect(serializeFieldSources(sources, [{ id: 'track-2' }, { id: 'track-1' }])).toEqual([
      { trackId: 'track-2', field: 'maturityDate', documentId: 'doc-b', filename: 'approval.pdf' },
      { trackId: 'track-1', field: 'currentBalance', documentId: 'doc-a', filename: 'payoff.pdf' },
      { trackId: 'track-1', field: 'contractedAnnualRate', documentId: null, filename: 'payoff.pdf' },
    ])
    // A track no longer in the form contributes no entry.
    expect(
      serializeFieldSources(sources, [{ id: 'track-2' }]).map((entry) => entry.trackId),
    ).toEqual(['track-2'])
    expect(serializeFieldSources({}, [{ id: 'track-1' }])).toEqual([])
  })

  it('restores only entries for tracks still present and keeps the first duplicate', () => {
    const entries: SavedFieldSource[] = [
      { trackId: 'track-1', field: 'currentBalance', documentId: 'doc-a', filename: 'payoff.pdf' },
      { trackId: 'track-1', field: 'currentBalance', documentId: 'doc-b', filename: 'second.pdf' },
      { trackId: 'removed', field: 'currentBalance', documentId: 'doc-a', filename: 'old.pdf' },
      { trackId: 'track-2', field: 'maturityDate', documentId: null, filename: 'approval.pdf' },
    ]

    const restored = restoreFieldSources(entries, ['track-1', 'track-2'])
    expect(restored[fieldSourceKey('track-1', 'currentBalance')]).toEqual({
      documentId: 'doc-a',
      filename: 'payoff.pdf',
    })
    expect(restored[fieldSourceKey('track-2', 'maturityDate')]).toEqual({
      documentId: '',
      filename: 'approval.pdf',
    })
    expect(restored[fieldSourceKey('removed', 'currentBalance')]).toBeUndefined()
    expect(restoreFieldSources(undefined, ['track-1'])).toEqual({})
    expect(restoreFieldSources([], ['track-1'])).toEqual({})
  })

  it('ignores entries with an unknown field or a blank filename', () => {
    const restored = restoreFieldSources(
      [
        { trackId: 'track-1', field: 'notAField', documentId: 'doc-a', filename: 'payoff.pdf' },
        { trackId: 'track-1', field: 'currentBalance', documentId: 'doc-a', filename: '   ' },
      ] as unknown as SavedFieldSource[],
      ['track-1'],
    )
    expect(restored).toEqual({})
  })

  it('forgets the document id of a removed upload but keeps its filename note', () => {
    const existing: AppliedFieldSources = {
      [fieldSourceKey('track-1', 'currentBalance')]: {
        documentId: 'doc-a',
        filename: 'payoff-a.pdf',
      },
      [fieldSourceKey('track-1', 'maturityDate')]: {
        documentId: 'doc-b',
        filename: 'approval.pdf',
      },
    }
    const next = forgetFieldSourceDocumentId(existing, 'doc-a')
    expect(next[fieldSourceKey('track-1', 'currentBalance')]).toEqual({
      documentId: '',
      filename: 'payoff-a.pdf',
    })
    expect(next[fieldSourceKey('track-1', 'maturityDate')]?.documentId).toBe('doc-b')
    expect(serializeFieldSources(next, [{ id: 'track-1' }])[0].documentId).toBeNull()
    // A document that supplied nothing leaves the map untouched.
    expect(forgetFieldSourceDocumentId(existing, 'doc-c')).toBe(existing)
    expect(forgetFieldSourceDocumentId(existing, '')).toBe(existing)
  })

  it('round-trips the filename and document id through a save and reload', () => {
    const applied = recordAppliedFieldSources(
      {},
      [
        { trackId: 'track-1', field: 'currentBalance' },
        { trackId: 'track-1', field: 'originalStartDate' },
      ],
      [
        { trackId: 'track-1', field: 'currentBalance', rawText: '850,000' },
        { trackId: 'track-1', field: 'originalStartDate', rawText: '01/03/2020' },
      ],
      { id: 'doc-a', filename: 'payoff-a.pdf' },
    )
    const entries = serializeFieldSources(applied, [{ id: 'track-1' }])
    const reloaded = restoreFieldSources(entries, ['track-1'])

    expect(reloaded[fieldSourceKey('track-1', 'currentBalance')]).toEqual({
      documentId: 'doc-a',
      filename: 'payoff-a.pdf',
    })
    expect(reloaded[fieldSourceKey('track-1', 'originalStartDate')]?.filename).toBe('payoff-a.pdf')
    // The review raw text is not stored or restored.
    expect(reloaded[fieldSourceKey('track-1', 'currentBalance')]?.rawText).toBeUndefined()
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
