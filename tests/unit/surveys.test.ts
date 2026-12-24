import { describe, expect, it } from 'vitest'
import {
  LOW_SAMPLE_MIN,
  MAX_QUESTIONS_PER_SURVEY,
  MAX_OPTIONS_PER_QUESTION,
  MAX_TEXT_ANSWER_LENGTH,
  aggregateSurveyResponses,
  createSurveyInputSchema,
  isResponseActive,
  normalizeQuestions,
  responseRatePercent,
  retentionExpiresAt,
  submitSurveyResponseInputSchema,
  updateSurveyInputSchema,
  validateSurveyAnswers,
  type SurveyQuestion,
} from '@/server/crm/surveys'

const QUESTIONS: SurveyQuestion[] = [
  { id: 'q1', prompt: 'How was the process?', type: 'rating', required: true, options: [] },
  {
    id: 'q2',
    prompt: 'Which step helped most?',
    type: 'singleChoice',
    required: false,
    options: ['Documents', 'Offer', 'Closing'],
  },
  { id: 'q3', prompt: 'Anything else?', type: 'text', required: false, options: [] },
]

const VALID_CREATE = {
  title: 'Documents milestone feedback',
  milestone: 'documents',
  questions: [
    { id: 'q1', prompt: 'How was the process?', type: 'rating', required: true },
    {
      id: 'q2',
      prompt: 'Which step helped most?',
      type: 'singleChoice',
      options: ['Documents', 'Offer'],
    },
  ],
}

describe('survey input schemas', () => {
  it('accepts a valid survey and normalizes optional fields', () => {
    const parsed = createSurveyInputSchema.safeParse(VALID_CREATE)
    expect(parsed.success).toBe(true)
    if (!parsed.success) return
    expect(parsed.data.title).toBe('Documents milestone feedback')
    expect(parsed.data.retentionDays).toBeUndefined()
    const questions = normalizeQuestions(parsed.data.questions)
    expect(questions[0]).toEqual({
      id: 'q1',
      prompt: 'How was the process?',
      type: 'rating',
      required: true,
      options: [],
    })
    expect(questions[1].required).toBe(false)
    expect(questions[1].options).toEqual(['Documents', 'Offer'])

    const withRetention = createSurveyInputSchema.safeParse({
      ...VALID_CREATE,
      retentionDays: 30,
      intro: '  Short intro  ',
    })
    expect(withRetention.success).toBe(true)
    if (withRetention.success) {
      expect(withRetention.data.retentionDays).toBe(30)
      expect(withRetention.data.intro).toBe('Short intro')
    }
  })

  it('rejects wrong milestones, non-allowlisted retention and empty or oversized question lists', () => {
    expect(
      createSurveyInputSchema.safeParse({ ...VALID_CREATE, milestone: 'final' }).success,
    ).toBe(false)
    for (const days of [0, 45, 3650, -30]) {
      expect(
        createSurveyInputSchema.safeParse({ ...VALID_CREATE, retentionDays: days }).success,
      ).toBe(false)
    }
    expect(
      createSurveyInputSchema.safeParse({ ...VALID_CREATE, questions: [] }).success,
    ).toBe(false)
    const tooMany = Array.from({ length: MAX_QUESTIONS_PER_SURVEY + 1 }, (_, index) => ({
      id: `q${index + 1}`,
      prompt: 'Prompt',
      type: 'text' as const,
    }))
    expect(
      createSurveyInputSchema.safeParse({ ...VALID_CREATE, questions: tooMany }).success,
    ).toBe(false)
    expect(
      createSurveyInputSchema.safeParse({ ...VALID_CREATE, title: '   ' }).success,
    ).toBe(false)
    expect(
      createSurveyInputSchema.safeParse({ ...VALID_CREATE, extra: true }).success,
    ).toBe(false)
  })

  it('enforces choice options and unique question ids', () => {
    const base = { ...VALID_CREATE }
    const oneOption = createSurveyInputSchema.safeParse({
      ...base,
      questions: [{ id: 'q1', prompt: 'Pick', type: 'singleChoice', options: ['Only'] }],
    })
    expect(oneOption.success).toBe(false)

    const duplicateOption = createSurveyInputSchema.safeParse({
      ...base,
      questions: [
        { id: 'q1', prompt: 'Pick', type: 'singleChoice', options: ['Yes', 'yes'] },
      ],
    })
    expect(duplicateOption.success).toBe(false)

    const tooManyOptions = createSurveyInputSchema.safeParse({
      ...base,
      questions: [
        {
          id: 'q1',
          prompt: 'Pick',
          type: 'singleChoice',
          options: Array.from({ length: MAX_OPTIONS_PER_QUESTION + 1 }, (_, i) => `o${i}`),
        },
      ],
    })
    expect(tooManyOptions.success).toBe(false)

    const optionsOnRating = createSurveyInputSchema.safeParse({
      ...base,
      questions: [{ id: 'q1', prompt: 'Rate', type: 'rating', options: ['A', 'B'] }],
    })
    expect(optionsOnRating.success).toBe(false)

    const duplicateIds = createSurveyInputSchema.safeParse({
      ...base,
      questions: [
        { id: 'q1', prompt: 'One', type: 'text' },
        { id: 'Q1', prompt: 'Two', type: 'text' },
      ],
    })
    expect(duplicateIds.success).toBe(false)
  })

  it('validates update patches and response submissions strictly', () => {
    expect(updateSurveyInputSchema.safeParse({}).success).toBe(false)
    expect(updateSurveyInputSchema.safeParse({ status: 'closed' }).success).toBe(true)
    expect(updateSurveyInputSchema.safeParse({ status: 'archived' }).success).toBe(false)
    expect(updateSurveyInputSchema.safeParse({ title: 'New' }).success).toBe(true)

    const response = submitSurveyResponseInputSchema.safeParse({
      consent: true,
      attribution: 'anonymous',
      answers: [{ questionId: 'q1', value: 5 }],
    })
    expect(response.success).toBe(true)

    expect(
      submitSurveyResponseInputSchema.safeParse({
        consent: 'yes',
        attribution: 'named',
        answers: [],
      }).success,
    ).toBe(false)
    expect(
      submitSurveyResponseInputSchema.safeParse({
        consent: true,
        attribution: 'other',
        answers: [],
      }).success,
    ).toBe(false)
    expect(
      submitSurveyResponseInputSchema.safeParse({
        consent: true,
        attribution: 'named',
        answers: [{ questionId: 'q3', value: '   ' }],
      }).success,
    ).toBe(false)
    expect(
      submitSurveyResponseInputSchema.safeParse({
        consent: true,
        attribution: 'named',
        answers: [{ questionId: 'q3', value: 'x'.repeat(MAX_TEXT_ANSWER_LENGTH + 1) }],
      }).success,
    ).toBe(false)
    expect(
      submitSurveyResponseInputSchema.safeParse({
        consent: true,
        attribution: 'named',
        answers: [],
        extra: 1,
      }).success,
    ).toBe(false)
  })
})

describe('survey answer validation', () => {
  it('accepts complete valid answers in question order and trims text', () => {
    const result = validateSurveyAnswers(QUESTIONS, [
      { questionId: 'q3', value: '  Great help  ' },
      { questionId: 'q1', value: 5 },
    ])
    expect(result).toEqual({
      ok: true,
      answers: [
        { questionId: 'q1', value: 5 },
        { questionId: 'q3', value: 'Great help' },
      ],
    })
  })

  it('requires required questions and allows omitted optional ones', () => {
    expect(validateSurveyAnswers(QUESTIONS, [])).toEqual({
      ok: false,
      reason: 'missing_required',
    })
    expect(validateSurveyAnswers(QUESTIONS, [{ questionId: 'q1', value: 4 }])).toEqual({
      ok: true,
      answers: [{ questionId: 'q1', value: 4 }],
    })
  })

  it('rejects out-of-range, fractional, unknown, duplicate and wrong-type answers', () => {
    const cases: Array<Array<{ questionId: string; value: number | string }>> = [
      [{ questionId: 'q1', value: 0 }],
      [{ questionId: 'q1', value: 6 }],
      [{ questionId: 'q1', value: 4.5 }],
      [{ questionId: 'q1', value: '5' }],
      [{ questionId: 'q1', value: 5 }, { questionId: 'q2', value: 'Not an option' }],
      [{ questionId: 'q1', value: 5 }, { questionId: 'q2', value: 2 }],
      [{ questionId: 'q1', value: 5 }, { questionId: 'q1', value: 4 }],
      [{ questionId: 'q1', value: 5 }, { questionId: 'missing', value: 'x' }],
      [{ questionId: 'q1', value: 5 }, { questionId: 'q3', value: '   ' }],
      [{ questionId: 'q1', value: 5 }, { questionId: 'q3', value: 3 }],
      [
        {
          questionId: 'q1',
          value: 5,
        },
        { questionId: 'q3', value: 'x'.repeat(MAX_TEXT_ANSWER_LENGTH + 1) },
      ],
    ]
    for (const answers of cases) {
      expect(validateSurveyAnswers(QUESTIONS, answers)).toEqual({
        ok: false,
        reason: 'invalid_answer',
      })
    }
  })
})

describe('survey retention and aggregation', () => {
  const NOW = new Date('2026-03-01T00:00:00.000Z')

  it('computes the retention expiry and treats the boundary instant as expired', () => {
    expect(retentionExpiresAt(new Date('2026-01-01T00:00:00.000Z'), 30).toISOString()).toBe(
      '2026-01-31T00:00:00.000Z',
    )
    expect(retentionExpiresAt(new Date('2026-01-01T00:00:00.000Z'), 90).toISOString()).toBe(
      '2026-04-01T00:00:00.000Z',
    )
    expect(isResponseActive(new Date('2026-03-01T00:00:00.000Z'), NOW)).toBe(false)
    expect(isResponseActive(new Date('2026-03-01T00:00:00.001Z'), NOW)).toBe(true)
  })

  it('rounds response rates to one decimal and returns null without surveys', () => {
    expect(responseRatePercent(0, 0)).toBeNull()
    expect(responseRatePercent(1, 1)).toBe(100)
    expect(responseRatePercent(1, 3)).toBe(33.3)
    expect(responseRatePercent(2, 3)).toBe(66.7)
    expect(responseRatePercent(1, 8)).toBe(12.5)
    expect(responseRatePercent(5, 2)).toBe(100)
  })

  it('aggregates only active responses and flags small samples', () => {
    const responses = [
      {
        answers: [
          { questionId: 'q1', value: 5 },
          { questionId: 'q2', value: 'Documents' },
          { questionId: 'q3', value: 'Fast' },
        ],
        expiresAt: new Date('2026-03-02T00:00:00.000Z'),
      },
      {
        answers: [
          { questionId: 'q1', value: 4 },
          { questionId: 'q2', value: 'Documents' },
          { questionId: 'q3', value: 'Clear answers' },
        ],
        expiresAt: new Date('2026-03-05T00:00:00.000Z'),
      },
      {
        answers: [
          { questionId: 'q1', value: 1 },
          { questionId: 'q2', value: 'Offer' },
          { questionId: 'q3', value: 'Expired text' },
        ],
        // Exactly at NOW: expired and must not count.
        expiresAt: new Date('2026-03-01T00:00:00.000Z'),
      },
    ]
    const result = aggregateSurveyResponses(QUESTIONS, responses, NOW)
    expect(result.responseCount).toBe(2)
    expect(result.lowSample).toBe(true)
    expect(result.questions).toEqual([
      { questionId: 'q1', type: 'rating', count: 2, average: 4.5, lowSample: true },
      {
        questionId: 'q2',
        type: 'singleChoice',
        count: 2,
        options: [
          { option: 'Documents', count: 2 },
          { option: 'Offer', count: 0 },
          { option: 'Closing', count: 0 },
        ],
        lowSample: true,
      },
      { questionId: 'q3', type: 'text', count: 2, lowSample: true },
    ])
  })

  it('rounds rating averages to two decimals and clears the small-sample flag at the boundary', () => {
    const questions: SurveyQuestion[] = [
      { id: 'q1', prompt: 'Rate', type: 'rating', required: true, options: [] },
    ]
    const build = (ratings: number[]) =>
      aggregateSurveyResponses(
        questions,
        ratings.map((value) => ({
          answers: [{ questionId: 'q1', value }],
          expiresAt: new Date('2026-04-01T00:00:00.000Z'),
        })),
        NOW,
      )
    const below = build(Array.from({ length: LOW_SAMPLE_MIN - 1 }, () => 5))
    expect(below.lowSample).toBe(true)
    expect(below.questions[0]).toMatchObject({ count: 4, average: 5, lowSample: true })

    const boundary = build([5, 5, 4, 4, 1])
    expect(boundary.lowSample).toBe(false)
    expect(boundary.questions[0]).toMatchObject({
      count: 5,
      average: 3.8,
      lowSample: false,
    })

    const rounded = build([5, 5, 4])
    expect(rounded.questions[0]).toMatchObject({ average: 4.67 })

    const empty = aggregateSurveyResponses(QUESTIONS, [], NOW)
    expect(empty.questions[0]).toMatchObject({
      questionId: 'q1',
      type: 'rating',
      count: 0,
      average: null,
      lowSample: true,
    })
  })

  it('ignores invalid stored values for typed questions', () => {
    const result = aggregateSurveyResponses(
      QUESTIONS,
      [
        {
          answers: [
            { questionId: 'q1', value: 9 },
            { questionId: 'q2', value: 'Unknown option' },
            { questionId: 'q3', value: '   ' },
            { questionId: 'nope', value: 1 },
          ],
          expiresAt: new Date('2026-04-01T00:00:00.000Z'),
        },
      ],
      NOW,
    )
    expect(result.questions[0]).toMatchObject({ count: 0, average: null })
    expect(result.questions[1]).toMatchObject({ count: 0 })
    expect(result.questions[2]).toMatchObject({ count: 0 })
  })
})
