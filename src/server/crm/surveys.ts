import { z } from 'zod'

/**
 * Pure shapes, limits, validation, retention and aggregation for case
 * feedback surveys.
 *
 * A survey belongs to one CRM case and one milestone of that case. The
 * assigned advisor (or an admin) configures a small list of questions, the
 * client owner answers once with explicit consent and chooses named or
 * anonymous attribution, and responses expire after the survey retention
 * period. The server enforces access, one response per survey and retention
 * on every read; these helpers only describe values and math.
 */

export const SURVEYS_COLLECTION = 'case_surveys'
export const SURVEY_RESPONSES_COLLECTION = 'case_survey_responses'

export const MAX_SURVEYS_PER_CASE = 10
export const MAX_QUESTIONS_PER_SURVEY = 10
export const MAX_QUESTION_PROMPT_LENGTH = 200
export const MAX_SURVEY_TITLE_LENGTH = 120
export const MAX_SURVEY_INTRO_LENGTH = 600
export const MAX_OPTIONS_PER_QUESTION = 6
export const MIN_OPTIONS_PER_QUESTION = 2
export const MAX_OPTION_LENGTH = 80
export const MAX_TEXT_ANSWER_LENGTH = 1000
export const SURVEY_RETENTION_DAYS = [30, 90, 180, 365] as const
export const DEFAULT_RETENTION_DAYS = 90
export const SURVEY_MILESTONES = [
  'intake',
  'documents',
  'offer',
  'submission',
  'closing',
  'general',
] as const
export const RATING_MIN = 1
export const RATING_MAX = 5
/** Fewer answers than this is flagged as a small sample in results. */
export const LOW_SAMPLE_MIN = 5

export const SURVEY_WRITE_RATE_LIMIT = { windowSeconds: 60, max: 60 } as const
export const SURVEY_RESPONSE_RATE_LIMIT = { windowSeconds: 60, max: 20 } as const

export type SurveyMilestone = (typeof SURVEY_MILESTONES)[number]
export type SurveyRetentionDays = (typeof SURVEY_RETENTION_DAYS)[number]
export type SurveyStatus = 'open' | 'closed'
export type SurveyQuestionType = 'rating' | 'singleChoice' | 'text'
export type ResponseAttribution = 'named' | 'anonymous'

export interface SurveyQuestion {
  id: string
  prompt: string
  type: SurveyQuestionType
  required: boolean
  /** Empty for rating and text questions. */
  options: string[]
}

export interface SurveyAnswer {
  questionId: string
  value: number | string
}

const questionIdSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_-]{1,20}$/, { message: 'invalid_question_id' })

const questionInputSchema = z
  .object({
    id: questionIdSchema,
    prompt: z.string().trim().min(1).max(MAX_QUESTION_PROMPT_LENGTH),
    type: z.enum(['rating', 'singleChoice', 'text']),
    required: z.boolean().optional(),
    options: z
      .array(z.string().trim().min(1).max(MAX_OPTION_LENGTH))
      .max(MAX_OPTIONS_PER_QUESTION)
      .optional(),
  })
  .strict()
  .superRefine((question, ctx) => {
    if (question.type === 'singleChoice') {
      const options = question.options ?? []
      if (options.length < MIN_OPTIONS_PER_QUESTION) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'options_required',
          path: ['options'],
        })
      }
      const seen = new Set<string>()
      for (const option of options) {
        const key = option.toLowerCase()
        if (seen.has(key)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'duplicate_option',
            path: ['options'],
          })
        }
        seen.add(key)
      }
    } else if (question.options && question.options.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'options_not_allowed',
        path: ['options'],
      })
    }
  })

const questionsSchema = z
  .array(questionInputSchema)
  .min(1)
  .max(MAX_QUESTIONS_PER_SURVEY)
  .superRefine((questions, ctx) => {
    const seen = new Set<string>()
    questions.forEach((question, index) => {
      const key = question.id.toLowerCase()
      if (seen.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'duplicate_question_id',
          path: [index, 'id'],
        })
      }
      seen.add(key)
    })
  })

const milestoneSchema = z.enum(SURVEY_MILESTONES)
const retentionDaysSchema = z.union([
  z.literal(30),
  z.literal(90),
  z.literal(180),
  z.literal(365),
])
const statusSchema = z.enum(['open', 'closed'])
const introSchema = z.string().trim().max(MAX_SURVEY_INTRO_LENGTH).nullable()

export const createSurveyInputSchema = z
  .object({
    title: z.string().trim().min(1).max(MAX_SURVEY_TITLE_LENGTH),
    intro: introSchema.optional(),
    milestone: milestoneSchema,
    retentionDays: retentionDaysSchema.optional(),
    questions: questionsSchema,
  })
  .strict()

export const updateSurveyInputSchema = z
  .object({
    title: z.string().trim().min(1).max(MAX_SURVEY_TITLE_LENGTH).optional(),
    intro: introSchema.optional(),
    milestone: milestoneSchema.optional(),
    retentionDays: retentionDaysSchema.optional(),
    questions: questionsSchema.optional(),
    status: statusSchema.optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.title !== undefined ||
      value.intro !== undefined ||
      value.milestone !== undefined ||
      value.retentionDays !== undefined ||
      value.questions !== undefined ||
      value.status !== undefined,
    { message: 'empty_patch' },
  )

export const submitSurveyResponseInputSchema = z
  .object({
    consent: z.boolean(),
    attribution: z.enum(['named', 'anonymous']),
    answers: z
      .array(
        z
          .object({
            questionId: questionIdSchema,
            value: z.union([
              z.number().finite(),
              z.string().trim().min(1).max(MAX_TEXT_ANSWER_LENGTH),
            ]),
          })
          .strict(),
      )
      .max(MAX_QUESTIONS_PER_SURVEY),
  })
  .strict()

export type CreateSurveyInput = z.infer<typeof createSurveyInputSchema>
export type UpdateSurveyInput = z.infer<typeof updateSurveyInputSchema>
export type SubmitSurveyResponseInput = z.infer<typeof submitSurveyResponseInputSchema>

/** Converts validated question input to the stored shape. */
export function normalizeQuestions(
  questions: ReadonlyArray<{
    id: string
    prompt: string
    type: SurveyQuestionType
    required?: boolean
    options?: string[]
  }>,
): SurveyQuestion[] {
  return questions.map((question) => ({
    id: question.id,
    prompt: question.prompt,
    type: question.type,
    required: question.required === true,
    options: question.type === 'singleChoice' ? [...(question.options ?? [])] : [],
  }))
}

export type AnswerValidationResult =
  | { ok: true; answers: SurveyAnswer[] }
  | { ok: false; reason: 'missing_required' | 'invalid_answer' }

/**
 * Validates submitted answers against the survey's questions and returns them
 * in question order. Unknown question ids, duplicate answers, wrong value
 * types, out-of-range ratings, options that are not on the question and blank
 * text answers are rejected. Required questions must be answered.
 */
export function validateSurveyAnswers(
  questions: readonly SurveyQuestion[],
  answers: ReadonlyArray<{ questionId: string; value: number | string }>,
): AnswerValidationResult {
  const byId = new Map(questions.map((question) => [question.id, question]))
  const normalized = new Map<string, number | string>()
  for (const answer of answers) {
    const question = byId.get(answer.questionId)
    if (!question || normalized.has(question.id)) {
      return { ok: false, reason: 'invalid_answer' }
    }
    if (question.type === 'rating') {
      if (
        typeof answer.value !== 'number' ||
        !Number.isInteger(answer.value) ||
        answer.value < RATING_MIN ||
        answer.value > RATING_MAX
      ) {
        return { ok: false, reason: 'invalid_answer' }
      }
      normalized.set(question.id, answer.value)
    } else if (question.type === 'singleChoice') {
      if (typeof answer.value !== 'string' || !question.options.includes(answer.value)) {
        return { ok: false, reason: 'invalid_answer' }
      }
      normalized.set(question.id, answer.value)
    } else {
      if (typeof answer.value !== 'string') {
        return { ok: false, reason: 'invalid_answer' }
      }
      const text = answer.value.trim()
      if (text.length === 0 || text.length > MAX_TEXT_ANSWER_LENGTH) {
        return { ok: false, reason: 'invalid_answer' }
      }
      normalized.set(question.id, text)
    }
  }
  for (const question of questions) {
    if (question.required && !normalized.has(question.id)) {
      return { ok: false, reason: 'missing_required' }
    }
  }
  const ordered: SurveyAnswer[] = []
  for (const question of questions) {
    const value = normalized.get(question.id)
    if (value !== undefined) ordered.push({ questionId: question.id, value })
  }
  return { ok: true, answers: ordered }
}

const DAY_MS = 24 * 60 * 60 * 1000

/** Retention window starts at submission time and is snapshotted on the row. */
export function retentionExpiresAt(submittedAt: Date, retentionDays: number): Date {
  return new Date(submittedAt.getTime() + retentionDays * DAY_MS)
}

/** A response is active strictly before its expiry instant. */
export function isResponseActive(expiresAt: Date, now: Date): boolean {
  return expiresAt.getTime() > now.getTime()
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/** Rounded to one decimal place; null when there are no surveys. */
export function responseRatePercent(answered: number, total: number): number | null {
  if (total <= 0) return null
  const safeAnswered = Math.min(Math.max(answered, 0), total)
  return Math.round((safeAnswered / total) * 1000) / 10
}

export type SurveyQuestionAggregate =
  | {
      questionId: string
      type: 'rating'
      count: number
      average: number | null
      lowSample: boolean
    }
  | {
      questionId: string
      type: 'singleChoice'
      count: number
      options: Array<{ option: string; count: number }>
      lowSample: boolean
    }
  | {
      questionId: string
      type: 'text'
      count: number
      lowSample: boolean
    }

export interface SurveyResults {
  responseCount: number
  lowSample: boolean
  questions: SurveyQuestionAggregate[]
}

export interface AggregateResponseInput {
  answers: readonly SurveyAnswer[]
  expiresAt: Date
}

/**
 * Aggregates active (non-expired) responses. A single response can only add
 * one answer per question, and answers for questions that are not on the
 * survey are ignored. Small samples are flagged, never hidden.
 */
export function aggregateSurveyResponses(
  questions: readonly SurveyQuestion[],
  responses: ReadonlyArray<AggregateResponseInput>,
  now: Date,
): SurveyResults {
  const active = responses.filter((response) => isResponseActive(response.expiresAt, now))
  const answersByQuestion = new Map<string, Array<number | string>>()
  for (const response of active) {
    for (const answer of response.answers) {
      const list = answersByQuestion.get(answer.questionId) ?? []
      list.push(answer.value)
      answersByQuestion.set(answer.questionId, list)
    }
  }
  const aggregates: SurveyQuestionAggregate[] = questions.map((question) => {
    const values = answersByQuestion.get(question.id) ?? []
    if (question.type === 'rating') {
      const numbers = values.filter(
        (value): value is number =>
          typeof value === 'number' && Number.isInteger(value) && value >= RATING_MIN && value <= RATING_MAX,
      )
      const average =
        numbers.length > 0
          ? round2(numbers.reduce((sum, value) => sum + value, 0) / numbers.length)
          : null
      return {
        questionId: question.id,
        type: 'rating',
        count: numbers.length,
        average,
        lowSample: numbers.length < LOW_SAMPLE_MIN,
      }
    }
    if (question.type === 'singleChoice') {
      const counts = new Map<string, number>(question.options.map((option) => [option, 0]))
      let count = 0
      for (const value of values) {
        if (typeof value === 'string' && counts.has(value)) {
          counts.set(value, (counts.get(value) ?? 0) + 1)
          count += 1
        }
      }
      return {
        questionId: question.id,
        type: 'singleChoice',
        count,
        options: question.options.map((option) => ({
          option,
          count: counts.get(option) ?? 0,
        })),
        lowSample: count < LOW_SAMPLE_MIN,
      }
    }
    const texts = values.filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
    return {
      questionId: question.id,
      type: 'text',
      count: texts.length,
      lowSample: texts.length < LOW_SAMPLE_MIN,
    }
  })
  return {
    responseCount: active.length,
    lowSample: active.length < LOW_SAMPLE_MIN,
    questions: aggregates,
  }
}
