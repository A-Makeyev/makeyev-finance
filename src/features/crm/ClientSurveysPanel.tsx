'use client'

import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldError } from '@/components/ui/FieldError'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { useClientCaseShares } from './api'
import {
  useCaseSurveys,
  useSubmitSurveyResponse,
  type ResponseAttribution,
  type SurveyAnswer,
  type SurveyQuestion,
  type SurveyView,
} from './surveysApi'
import { crmErrorKey } from './errors'

/**
 * Client view of feedback surveys on the shares of one saved mix. A client
 * answers an open survey once, with explicit consent and a named or anonymous
 * attribution choice. Results and response counts never reach this view.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink outline-none transition-colors hover:border-ink focus:border-ink'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const PRIMARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const RATINGS = [1, 2, 3, 4, 5]

export function ClientSurveysPanel({ mixId }: { mixId: string }) {
  const { t } = useTranslation()
  const sharesQuery = useClientCaseShares(true)
  const shares = (sharesQuery.data ?? []).filter(
    (share) => share.mixId === mixId && share.status !== 'revoked',
  )
  if (sharesQuery.isPending || sharesQuery.isError || shares.length === 0) return null

  return (
    <div className="flex flex-col gap-4" data-testid="client-surveys">
      <div className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6">
        <h2 className="text-xl font-semibold text-ink">{t('surveys.clientHeading')}</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-muted">{t('surveys.clientHint')}</p>
      </div>
      {shares.map((share) => (
        <ClientSurveyList
          key={share.id}
          caseId={share.id}
          advisorLabel={share.advisorEmail ?? share.advisorName}
        />
      ))}
    </div>
  )
}

function ClientSurveyList({
  caseId,
  advisorLabel,
}: {
  caseId: string
  advisorLabel: string | null
}) {
  const { t } = useTranslation()
  const surveysQuery = useCaseSurveys(caseId)
  const surveys = surveysQuery.data?.surveys ?? []

  if (surveysQuery.isPending) {
    return (
      <div className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6">
        <LoadingIndicator
          testId="client-surveys-loading"
          label={t('surveys.loading')}
          className="w-full"
        />
      </div>
    )
  }
  if (surveysQuery.isError || surveys.length === 0) return null

  return (
    <div className="flex flex-col gap-3">
      {advisorLabel && (
        <p className="text-xs text-ink-muted" data-testid="client-surveys-advisor">
          {advisorLabel}
        </p>
      )}
      {surveys.map((survey) => (
        <ClientSurveyCard key={survey.id} survey={survey} caseId={caseId} />
      ))}
    </div>
  )
}

function ClientSurveyCard({ survey, caseId }: { survey: SurveyView; caseId: string }) {
  const { t } = useTranslation()
  return (
    <section
      className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
      data-testid="client-survey-item"
    >
      <h3 className="text-base font-semibold text-ink">{survey.title}</h3>
      <p className="mt-1 text-xs text-ink-muted">
        {t(`surveys.milestones.${survey.milestone}`)}
        {' ~ '}
        {t(`surveys.status_${survey.status}`)}
      </p>
      {survey.intro && (
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">{survey.intro}</p>
      )}

      {survey.submitted && (
        <p
          role="status"
          className="mt-3 rounded-lg border border-line-soft bg-surface-soft px-3 py-2 text-sm text-ink"
          data-testid="survey-submitted-note"
        >
          {t('surveys.answer.submitted')}
        </p>
      )}

      {!survey.submitted && survey.canRespond && (
        <ClientSurveyAnswerForm survey={survey} caseId={caseId} />
      )}

      {!survey.submitted && !survey.canRespond && (
        <p
          role="note"
          className="mt-3 rounded-lg border border-line-soft bg-surface-soft px-3 py-2 text-sm text-ink"
          data-testid="survey-closed-note"
        >
          {t('surveys.answer.unavailable')}
        </p>
      )}
    </section>
  )
}

function questionPromptLabel(question: SurveyQuestion, t: (key: string) => string): string {
  return question.required
    ? `${question.prompt} ${t('surveys.answer.requiredMark')}`
    : question.prompt
}

function ClientSurveyAnswerForm({ survey, caseId }: { survey: SurveyView; caseId: string }) {
  const { t } = useTranslation()
  const submit = useSubmitSurveyResponse(survey.id, caseId)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [attribution, setAttribution] = useState<ResponseAttribution>('named')
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function setAnswer(questionId: string, value: string) {
    setAnswers((current) => ({ ...current, [questionId]: value }))
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const payloadAnswers: SurveyAnswer[] = []
    for (const question of survey.questions) {
      const raw = answers[question.id] ?? ''
      if (raw.trim().length === 0) {
        if (question.required) {
          setError('surveys.errors.missingRequired')
          return
        }
        continue
      }
      if (question.type === 'rating') {
        const numeric = Number(raw)
        if (!Number.isInteger(numeric)) {
          setError('surveys.errors.missingRequired')
          return
        }
        payloadAnswers.push({ questionId: question.id, value: numeric })
      } else if (question.type === 'singleChoice') {
        payloadAnswers.push({ questionId: question.id, value: raw })
      } else {
        payloadAnswers.push({ questionId: question.id, value: raw.trim() })
      }
    }
    if (!consent) {
      setError('surveys.errors.consentRequired')
      return
    }
    try {
      await submit.mutateAsync({ consent, attribution, answers: payloadAnswers })
    } catch (submitError) {
      setError(crmErrorKey(submitError))
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-4" data-testid="survey-answer-form">
      <p className="text-xs leading-relaxed text-ink-muted">
        {t('surveys.answer.retentionNote', { days: survey.retentionDays })}
      </p>

      {survey.questions.map((question) => {
        const value = answers[question.id] ?? ''
        return (
          <fieldset
            key={question.id}
            className="flex flex-col gap-2 rounded-lg border border-line-soft bg-surface-page p-3"
            data-testid={`survey-answer-${question.id}`}
          >
            <legend className="px-1 text-sm font-medium text-ink">
              {questionPromptLabel(question, t)}
            </legend>
            {question.type === 'rating' && (
              <div className="flex flex-wrap gap-2">
                {RATINGS.map((rating) => (
                  <label
                    key={rating}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm ${
                      value === String(rating)
                        ? 'border-ink bg-surface-soft text-ink'
                        : 'border-line-strong bg-surface-card text-ink'
                    } ${FOCUS_RING}`}
                  >
                    <input
                      type="radio"
                      name={`${survey.id}-${question.id}`}
                      value={String(rating)}
                      checked={value === String(rating)}
                      onChange={(event) => setAnswer(question.id, event.target.value)}
                      className="accent-current"
                    />
                    <span>{rating}</span>
                  </label>
                ))}
              </div>
            )}
            {question.type === 'singleChoice' && (
              <div className="flex flex-col gap-1.5">
                {question.options.map((option) => (
                  <label
                    key={option}
                    className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink"
                  >
                    <input
                      type="radio"
                      name={`${survey.id}-${question.id}`}
                      value={option}
                      checked={value === option}
                      onChange={(event) => setAnswer(question.id, event.target.value)}
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            )}
            {question.type === 'text' && (
              <textarea
                rows={3}
                maxLength={1000}
                value={value}
                onChange={(event) => setAnswer(question.id, event.target.value)}
                className={`${INPUT_CLASS} resize-y`}
                dir="auto"
                aria-label={question.prompt}
              />
            )}
          </fieldset>
        )
      })}

      <label className="flex flex-col gap-1 text-sm text-ink-muted">
        <span>{t('surveys.answer.attributionLabel')}</span>
        <FlipSelect
          value={attribution}
          onChange={(next) => setAttribution(next as ResponseAttribution)}
          className={INPUT_CLASS}
          testId="survey-attribution-select"
        >
          <option value="named">{t('surveys.answer.attributionNamed')}</option>
          <option value="anonymous">{t('surveys.answer.attributionAnonymous')}</option>
        </FlipSelect>
        <span className="text-xs text-ink-muted">
          {t(
            attribution === 'named'
              ? 'surveys.answer.attributionNamedHint'
              : 'surveys.answer.attributionAnonymousHint',
          )}
        </span>
      </label>

      <label className="flex items-start gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-0.5"
          data-testid="survey-consent-checkbox"
        />
        <span>{t('surveys.answer.consentLabel')}</span>
      </label>

      {error && <FieldError message={t(error)} testId="survey-answer-error" />}

      <div className="flex justify-start">
        <button
          type="submit"
          disabled={submit.isPending}
          aria-busy={submit.isPending}
          className={PRIMARY_BUTTON_CLASS}
          data-testid="survey-answer-submit"
        >
          {t(submit.isPending ? 'surveys.answer.submitting' : 'surveys.answer.submit')}
        </button>
      </div>
    </form>
  )
}
