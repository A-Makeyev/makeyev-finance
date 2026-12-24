'use client'

import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldError } from '@/components/ui/FieldError'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import {
  useCaseSurveys,
  useCreateSurvey,
  useDeleteSurvey,
  useSurveyDetail,
  useSurveyResponses,
  useUpdateSurvey,
  type CreateSurveyPayload,
  type SurveyMilestone,
  type SurveyQuestionInput,
  type SurveyQuestionType,
  type SurveyRetentionDays,
  type SurveyView,
} from './surveysApi'
import { crmErrorKey } from './errors'

/**
 * Advisor survey manager inside one case:
 * - create a survey with a milestone, retention period and up to ten questions
 * - close or reopen, delete, and view aggregate results plus attributed
 *   responses
 *
 * The server enforces case access, question limits and the configuration lock
 * after a response exists; this view only renders what the API returns.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink outline-none transition-colors hover:border-ink focus:border-ink'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const SECONDARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const PRIMARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const SECTION_CLASS = 'rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6'

const MILESTONES: SurveyMilestone[] = [
  'intake',
  'documents',
  'offer',
  'submission',
  'closing',
  'general',
]
const RETENTION_DAYS: SurveyRetentionDays[] = [30, 90, 180, 365]
const QUESTION_TYPES: SurveyQuestionType[] = ['rating', 'singleChoice', 'text']
const MAX_QUESTIONS = 10

interface QuestionDraft {
  id: string
  prompt: string
  type: SurveyQuestionType
  required: boolean
  options: string
}

function emptyQuestion(id: string): QuestionDraft {
  return { id, prompt: '', type: 'rating', required: true, options: '' }
}

function parseOptions(raw: string): string[] {
  return raw
    .split(',')
    .map((option) => option.trim())
    .filter((option) => option.length > 0)
}

function buildQuestionInput(draft: QuestionDraft): SurveyQuestionInput {
  return {
    id: draft.id,
    prompt: draft.prompt.trim(),
    type: draft.type,
    required: draft.required,
    ...(draft.type === 'singleChoice' ? { options: parseOptions(draft.options) } : {}),
  }
}

export function CaseSurveysPanel({ caseId }: { caseId: string }) {
  const { t } = useTranslation()
  const surveysQuery = useCaseSurveys(caseId)
  const createSurvey = useCreateSurvey(caseId)
  const updateSurvey = useUpdateSurvey(caseId)
  const deleteSurvey = useDeleteSurvey(caseId)

  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [milestone, setMilestone] = useState<SurveyMilestone>('general')
  const [retentionDays, setRetentionDays] = useState<SurveyRetentionDays>(90)
  const [intro, setIntro] = useState('')
  const [questions, setQuestions] = useState<QuestionDraft[]>([emptyQuestion('q1')])
  const [createError, setCreateError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)

  const data = surveysQuery.data
  const surveys = data?.surveys ?? []
  const canManage = data?.canManage === true

  function resetForm() {
    setTitle('')
    setMilestone('general')
    setRetentionDays(90)
    setIntro('')
    setQuestions([emptyQuestion('q1')])
    setCreateError(null)
  }

  function addQuestion() {
    setQuestions((current) => {
      if (current.length >= MAX_QUESTIONS) return current
      let next = current.length + 1
      const used = new Set(current.map((question) => question.id))
      while (used.has(`q${next}`)) next += 1
      return [...current, emptyQuestion(`q${next}`)]
    })
  }

  function removeQuestion(id: string) {
    setQuestions((current) =>
      current.length <= 1 ? current : current.filter((question) => question.id !== id),
    )
  }

  function updateQuestion(id: string, patch: Partial<QuestionDraft>) {
    setQuestions((current) =>
      current.map((question) => (question.id === id ? { ...question, ...patch } : question)),
    )
  }

  function validateDraft(): string | null {
    if (!title.trim()) return 'surveys.errors.required'
    if (questions.length === 0) return 'surveys.errors.required'
    for (const question of questions) {
      if (!question.prompt.trim()) return 'surveys.errors.required'
      if (question.type === 'singleChoice') {
        const options = parseOptions(question.options)
        const unique = new Set(options.map((option) => option.toLowerCase()))
        if (
          options.length < 2 ||
          options.length > 6 ||
          unique.size !== options.length ||
          options.some((option) => option.length > 80)
        ) {
          return 'surveys.errors.invalidOptions'
        }
      }
    }
    return null
  }

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const invalid = validateDraft()
    if (invalid) {
      setCreateError(invalid)
      return
    }
    const payload: CreateSurveyPayload = {
      title: title.trim(),
      milestone,
      retentionDays,
      intro: intro.trim() ? intro.trim() : null,
      questions: questions.map(buildQuestionInput),
    }
    try {
      await createSurvey.mutateAsync(payload)
      resetForm()
      setShowForm(false)
    } catch (error) {
      setCreateError(crmErrorKey(error))
    }
  }

  async function onToggleStatus(survey: SurveyView) {
    setActionError(null)
    try {
      await updateSurvey.mutateAsync({
        id: survey.id,
        patch: { status: survey.status === 'open' ? 'closed' : 'open' },
      })
    } catch (error) {
      setActionError(crmErrorKey(error))
    }
  }

  async function onDelete(id: string) {
    setActionError(null)
    try {
      await deleteSurvey.mutateAsync(id)
      setConfirmingId(null)
      if (expandedId === id) setExpandedId(null)
    } catch (error) {
      setActionError(crmErrorKey(error))
    }
  }

  return (
    <section className={SECTION_CLASS} data-testid="case-surveys">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-ink">{t('surveys.heading')}</h3>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-ink-muted">
            {t('surveys.hint')}
          </p>
        </div>
        {canManage && !showForm && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className={SECONDARY_BUTTON_CLASS}
            data-testid="survey-create-toggle"
          >
            {t('surveys.createHeading')}
          </button>
        )}
      </div>

      {actionError && (
        <FieldError message={t(actionError)} testId="survey-action-error" />
      )}

      {canManage && showForm && (
        <form
          onSubmit={onCreate}
          className="mt-4 flex flex-col gap-3 rounded-xl border border-line-soft bg-surface-page p-4"
          data-testid="survey-create-form"
        >
          <h4 className="text-sm font-semibold text-ink">{t('surveys.createHeading')}</h4>
          <label className="flex flex-col gap-1 text-sm text-ink-muted">
            <span>{t('surveys.titleLabel')}</span>
            <input
              type="text"
              maxLength={120}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t('surveys.titlePlaceholder')}
              className={INPUT_CLASS}
              data-testid="survey-title-input"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm text-ink-muted">
              <span>{t('surveys.milestoneLabel')}</span>
              <FlipSelect
                value={milestone}
                onChange={(value) => setMilestone(value as SurveyMilestone)}
                className={INPUT_CLASS}
                testId="survey-milestone-select"
              >
                {MILESTONES.map((item) => (
                  <option key={item} value={item}>
                    {t(`surveys.milestones.${item}`)}
                  </option>
                ))}
              </FlipSelect>
            </label>
            <label className="flex flex-col gap-1 text-sm text-ink-muted">
              <span>{t('surveys.retentionLabel')}</span>
              <FlipSelect
                value={String(retentionDays)}
                onChange={(value) => setRetentionDays(Number(value) as SurveyRetentionDays)}
                className={INPUT_CLASS}
                testId="survey-retention-select"
              >
                {RETENTION_DAYS.map((days) => (
                  <option key={days} value={String(days)}>
                    {t('surveys.retentionDays', { days })}
                  </option>
                ))}
              </FlipSelect>
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm text-ink-muted">
            <span>{t('surveys.introLabel')}</span>
            <textarea
              rows={2}
              maxLength={600}
              value={intro}
              onChange={(event) => setIntro(event.target.value)}
              placeholder={t('surveys.introPlaceholder')}
              className={`${INPUT_CLASS} resize-y`}
              data-testid="survey-intro-input"
            />
          </label>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-ink">{t('surveys.questionsHeading')}</span>
              <button
                type="button"
                onClick={addQuestion}
                disabled={questions.length >= MAX_QUESTIONS}
                className={SECONDARY_BUTTON_CLASS}
                data-testid="survey-question-add"
              >
                {t('surveys.addQuestion')}
              </button>
            </div>
            {questions.map((question, index) => (
              <div
                key={question.id}
                className="flex flex-col gap-2 rounded-lg border border-line-soft bg-surface-card p-3"
                data-testid="survey-question-row"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ink-muted">
                    {t('surveys.questionIndex', { index: index + 1 })}
                  </span>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeQuestion(question.id)}
                      className={`${SECONDARY_BUTTON_CLASS} px-2.5 py-1 text-xs`}
                      data-testid="survey-question-remove"
                    >
                      {t('surveys.removeQuestion')}
                    </button>
                  )}
                </div>
                <label className="flex flex-col gap-1 text-sm text-ink-muted">
                  <span>{t('surveys.questionPromptLabel')}</span>
                  <input
                    type="text"
                    maxLength={200}
                    value={question.prompt}
                    onChange={(event) =>
                      updateQuestion(question.id, { prompt: event.target.value })
                    }
                    placeholder={t('surveys.questionPromptPlaceholder')}
                    className={INPUT_CLASS}
                    data-testid="survey-question-prompt"
                  />
                </label>
                <div className="flex flex-wrap items-end gap-3">
                  <label className="flex min-w-[180px] flex-1 flex-col gap-1 text-sm text-ink-muted">
                    <span>{t('surveys.questionTypeLabel')}</span>
                    <FlipSelect
                      value={question.type}
                      onChange={(value) =>
                        updateQuestion(question.id, {
                          type: value as SurveyQuestionType,
                        })
                      }
                      className={INPUT_CLASS}
                      testId="survey-question-type"
                    >
                      {QUESTION_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {t(`surveys.types.${type}`)}
                        </option>
                      ))}
                    </FlipSelect>
                  </label>
                  <label className="flex items-center gap-2 pb-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={question.required}
                      onChange={(event) =>
                        updateQuestion(question.id, { required: event.target.checked })
                      }
                      data-testid="survey-question-required"
                    />
                    <span>{t('surveys.questionRequiredLabel')}</span>
                  </label>
                </div>
                {question.type === 'singleChoice' && (
                  <label className="flex flex-col gap-1 text-sm text-ink-muted">
                    <span>{t('surveys.questionOptionsLabel')}</span>
                    <input
                      type="text"
                      maxLength={500}
                      value={question.options}
                      onChange={(event) =>
                        updateQuestion(question.id, { options: event.target.value })
                      }
                      placeholder={t('surveys.questionOptionsPlaceholder')}
                      className={INPUT_CLASS}
                      data-testid="survey-question-options"
                    />
                    <span className="text-xs text-ink-muted">
                      {t('surveys.questionOptionsHint')}
                    </span>
                  </label>
                )}
              </div>
            ))}
          </div>

          {createError && (
            <FieldError message={t(createError)} testId="survey-create-error" />
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={createSurvey.isPending}
              aria-busy={createSurvey.isPending}
              className={PRIMARY_BUTTON_CLASS}
              data-testid="survey-create-submit"
            >
              {t(createSurvey.isPending ? 'surveys.creating' : 'surveys.create')}
            </button>
            <button
              type="button"
              onClick={() => {
                resetForm()
                setShowForm(false)
              }}
              className={SECONDARY_BUTTON_CLASS}
              data-testid="survey-create-cancel"
            >
              {t('surveys.cancel')}
            </button>
          </div>
        </form>
      )}

      <div className="mt-4 border-t border-line-soft pt-4">
        {surveysQuery.isPending && (
          <LoadingIndicator
            testId="surveys-loading"
            label={t('surveys.loading')}
            className="w-full"
          />
        )}
        {surveysQuery.isError && (
          <p role="alert" className="text-sm text-danger" data-testid="surveys-load-error">
            {t('surveys.loadError')}
          </p>
        )}
        {!surveysQuery.isPending && surveys.length === 0 && (
          <p className="text-sm text-ink-muted" data-testid="surveys-empty">
            {t('surveys.empty')}
          </p>
        )}

        <ul className="flex flex-col gap-3">
          {surveys.map((survey) => {
            const expanded = expandedId === survey.id
            const confirming = confirmingId === survey.id
            return (
              <li
                key={survey.id}
                className="rounded-xl border border-line-soft bg-surface-page p-4"
                data-testid="survey-item"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-ink">{survey.title}</h4>
                    <p className="mt-1 text-xs text-ink-muted">
                      {t(`surveys.milestones.${survey.milestone}`)}
                      {' ~ '}
                      {t(`surveys.status_${survey.status}`)}
                      {' ~ '}
                      {t('surveys.retentionDays', { days: survey.retentionDays })}
                    </p>
                    {survey.responseCount !== null && (
                      <p className="mt-1 text-xs text-ink" data-testid="survey-response-count">
                        {t('surveys.responseCount', { count: survey.responseCount })}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : survey.id)}
                      className={SECONDARY_BUTTON_CLASS}
                      data-testid="survey-results-toggle"
                    >
                      {t(expanded ? 'surveys.results.hide' : 'surveys.results.view')}
                    </button>
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => onToggleStatus(survey)}
                          disabled={updateSurvey.isPending}
                          className={SECONDARY_BUTTON_CLASS}
                          data-testid="survey-status-toggle"
                        >
                          {t(
                            survey.status === 'open'
                              ? 'surveys.closeSurvey'
                              : 'surveys.reopenSurvey',
                          )}
                        </button>
                        {!confirming ? (
                          <button
                            type="button"
                            onClick={() => setConfirmingId(survey.id)}
                            className={SECONDARY_BUTTON_CLASS}
                            data-testid="survey-delete"
                          >
                            {t('surveys.deleteSurvey')}
                          </button>
                        ) : (
                          <span className="flex flex-wrap items-center gap-2 rounded-lg border border-line-strong bg-surface-card p-2">
                            <span className="text-xs text-ink">
                              {t('surveys.confirmDeleteBody')}
                            </span>
                            <button
                              type="button"
                              onClick={() => onDelete(survey.id)}
                              disabled={deleteSurvey.isPending}
                              className={PRIMARY_BUTTON_CLASS}
                              data-testid="survey-delete-confirm"
                            >
                              {t(deleteSurvey.isPending ? 'surveys.deleting' : 'surveys.confirmDelete')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingId(null)}
                              className={SECONDARY_BUTTON_CLASS}
                              data-testid="survey-delete-cancel"
                            >
                              {t('surveys.cancel')}
                            </button>
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>
                {survey.intro && (
                  <p className="mt-2 text-xs leading-relaxed text-ink-muted">{survey.intro}</p>
                )}
                {!expanded && (
                  <p className="mt-2 text-xs text-ink-muted" data-testid="survey-question-count">
                    {t('surveys.questionCount', { count: survey.questions.length })}
                  </p>
                )}
                {expanded && <SurveyResultsPanel surveyId={survey.id} />}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

const ANSWER_QUESTION_KEY: Record<SurveyQuestionType, string> = {
  rating: 'surveys.types.rating',
  singleChoice: 'surveys.types.singleChoice',
  text: 'surveys.types.text',
}

function SurveyResultsPanel({ surveyId }: { surveyId: string }) {
  const { t, i18n } = useTranslation()
  const detailQuery = useSurveyDetail(surveyId)
  const responsesQuery = useSurveyResponses(surveyId)
  const dateFormatter = new Intl.DateTimeFormat(i18n.language === 'he' ? 'he-IL' : 'en-GB', {
    dateStyle: 'medium',
  })
  const survey = detailQuery.data
  const aggregate = survey?.aggregate ?? null
  const responses = responsesQuery.data ?? []

  if (detailQuery.isPending) {
    return (
      <div className="mt-3 border-t border-line-soft pt-3" data-testid="survey-results">
        <LoadingIndicator
          testId="survey-results-loading"
          label={t('surveys.results.loading')}
          className="w-full"
        />
      </div>
    )
  }
  if (detailQuery.isError || !survey) {
    return (
      <div className="mt-3 border-t border-line-soft pt-3" data-testid="survey-results">
        <p role="alert" className="text-sm text-danger" data-testid="survey-results-error">
          {t('surveys.results.loadError')}
        </p>
      </div>
    )
  }

  const aggregateByQuestion = new Map(
    (aggregate?.questions ?? []).map((item) => [item.questionId, item]),
  )

  return (
    <div
      className="mt-3 flex flex-col gap-4 border-t border-line-soft pt-3"
      data-testid="survey-results"
    >
      <div>
        <h5 className="text-sm font-semibold text-ink">{t('surveys.results.aggregateHeading')}</h5>
        {!aggregate || aggregate.responseCount === 0 ? (
          <p className="mt-1 text-xs text-ink-muted" data-testid="survey-results-empty">
            {t('surveys.results.noResponses')}
          </p>
        ) : (
          <>
            {aggregate.lowSample && (
              <p
                role="note"
                className="mt-2 rounded-lg border border-line-soft bg-surface-soft px-3 py-2 text-xs text-ink"
                data-testid="survey-low-sample"
              >
                {t('surveys.results.smallSample')}
              </p>
            )}
            <ul className="mt-2 flex flex-col gap-2" data-testid="survey-aggregate-list">
              {survey.questions.map((question, index) => {
                const item = aggregateByQuestion.get(question.id)
                return (
                  <li
                    key={question.id}
                    className="rounded-lg border border-line-soft bg-surface-card px-3 py-2 text-sm text-ink"
                    data-testid="survey-aggregate-item"
                  >
                    <div className="font-medium">
                      {t('surveys.results.questionLabel', {
                        index: index + 1,
                        prompt: question.prompt,
                      })}
                    </div>
                    <div className="mt-1 text-xs text-ink-muted">
                      {t(ANSWER_QUESTION_KEY[question.type])}
                    </div>
                    {item?.type === 'rating' && (
                      <div className="mt-1 text-xs text-ink">
                        {item.average !== null
                          ? t('surveys.results.ratingAverage', {
                              average: item.average,
                              count: item.count,
                            })
                          : t('surveys.results.ratingNoAnswers')}
                      </div>
                    )}
                    {item?.type === 'singleChoice' && (
                      <ul className="mt-1 flex flex-col gap-1 text-xs text-ink">
                        {item.options.map((option) => (
                          <li key={option.option}>
                            {t('surveys.results.choiceOption', {
                              option: option.option,
                              count: option.count,
                            })}
                          </li>
                        ))}
                      </ul>
                    )}
                    {item?.type === 'text' && (
                      <div className="mt-1 text-xs text-ink">
                        {t('surveys.results.textCount', { count: item.count })}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>

      <div>
        <h5 className="text-sm font-semibold text-ink">{t('surveys.results.responsesHeading')}</h5>
        {responsesQuery.isError && (
          <p role="alert" className="mt-1 text-sm text-danger" data-testid="survey-responses-error">
            {t('surveys.results.loadError')}
          </p>
        )}
        {!responsesQuery.isError && responses.length === 0 && (
          <p className="mt-1 text-xs text-ink-muted">{t('surveys.results.noResponses')}</p>
        )}
        <ul className="mt-2 flex flex-col gap-2">
          {responses.map((response) => {
            const answersByQuestion = new Map(
              response.answers.map((answer) => [answer.questionId, answer.value]),
            )
            return (
              <li
                key={response.id}
                className="rounded-lg border border-line-soft bg-surface-card px-3 py-2 text-sm text-ink"
                data-testid="survey-response-item"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium" data-testid="survey-response-attribution">
                    {response.attributed
                      ? response.clientName ?? response.clientEmail ?? t('surveys.results.named')
                      : t('surveys.results.anonymous')}
                  </span>
                  <span className="text-ink-muted">
                    {t('surveys.results.submittedAt', {
                      date: dateFormatter.format(new Date(response.submittedAt)),
                    })}
                  </span>
                </div>
                {response.attributed && response.clientEmail && response.clientName && (
                  <div className="mt-0.5 text-xs text-ink-muted" dir="ltr">
                    {response.clientEmail}
                  </div>
                )}
                <dl className="mt-2 flex flex-col gap-1 text-xs">
                  {survey.questions.map((question, index) => {
                    const value = answersByQuestion.get(question.id)
                    return (
                      <div key={question.id}>
                        <dt className="font-medium text-ink-muted">
                          {t('surveys.results.questionLabel', {
                            index: index + 1,
                            prompt: question.prompt,
                          })}
                        </dt>
                        <dd className="text-ink">
                          {value === undefined
                            ? t('surveys.results.unanswered')
                            : String(value)}
                        </dd>
                      </div>
                    )
                  })}
                </dl>
                <div className="mt-1 text-[11px] text-ink-muted">
                  {t('surveys.results.expiresAt', {
                    date: dateFormatter.format(new Date(response.expiresAt)),
                  })}
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
