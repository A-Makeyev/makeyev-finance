'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, usePathname, useRouter } from '@/router'
import { AppSelect } from '@/components/ui/AppSelect'
import { AdminShell } from './AdminShell'
import { FadeList } from '@/components/ui/Fade'
import {
  ConfirmModerationForm,
  ModerationActionForm,
  ModerationError,
  ModerationSubmitButton,
} from './ModerationControls'
import { EMPTY_MODERATION_ACTION_STATE } from './moderationForm'
import {
  answerShopQuestionAction,
  deleteShopQuestionAction,
  hideShopQuestionAction,
  unhideShopQuestionAction,
} from '@/server/shop/adminActions'
import {
  MAX_ADMIN_QUESTION_QUERY_LENGTH,
  SHOP_QUESTION_MAX_ANSWER,
  SHOP_QUESTION_STATUSES,
  type ShopQuestionStatus,
} from './questions'
import type { ShopQuestionAdminItem } from '@/server/shop/questions'
import { ShopImage } from './ShopImage'

const SECONDARY_BUTTON =
  'inline-flex rounded-lg border border-line-strong px-3.5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft'

/**
 * The reply form for one question. It keeps its own action state, so invalid
 * or moderated text shows an inline message instead of replacing the page.
 */
function QuestionAnswerForm({
  questionId,
  initialBody,
  hasAnswer,
}: {
  questionId: string
  initialBody: string
  hasAnswer: boolean
}) {
  const { t } = useTranslation()
  const [state, action] = useActionState(
    answerShopQuestionAction,
    EMPTY_MODERATION_ACTION_STATE,
  )
  return (
    <form
      action={action}
      className="mt-3 flex flex-col gap-2"
      data-testid="admin-question-answer-form"
    >
      <input type="hidden" name="id" value={questionId} />
      <label className="text-xs font-medium text-ink-muted">
        {t('shop.admin.questions.answerLabel')}
        <textarea
          name="body"
          defaultValue={initialBody}
          maxLength={SHOP_QUESTION_MAX_ANSWER}
          rows={3}
          required
          placeholder={t('shop.admin.questions.answerPlaceholder')}
          className="mt-1 w-full resize-y rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-start text-sm text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
          data-testid="admin-question-answer-body"
        />
      </label>
      <ModerationSubmitButton
        label={
          hasAnswer
            ? t('shop.admin.questions.answerUpdate')
            : t('shop.admin.questions.answerSubmit')
        }
        className={`${SECONDARY_BUTTON} self-start`}
        testId="admin-question-answer-submit"
      />
      <ModerationError
        state={state}
        prefix="shop.admin.questions.actionErrors"
        testId="admin-question-answer-error"
      />
    </form>
  )
}

/**
 * Admin moderation list for product questions. Answer, hide, unhide and delete
 * post to server actions that re-check the admin role and re-validate input.
 */
export function AdminQuestions({
  questions,
  status,
  productId,
  query,
  page,
  total,
  pageSize,
  productNames,
  productImages,
  productOptions,
  statusCounts,
}: {
  questions: ShopQuestionAdminItem[]
  status: ShopQuestionStatus | null
  productId: string | null
  query: string
  page: number
  total: number
  pageSize: number
  productNames: Record<string, string>
  productImages: Record<string, string>
  productOptions: Array<{ slug: string; name: string }>
  statusCounts: Record<ShopQuestionStatus, number>
}) {
  const { t, i18n } = useTranslation()
  const pathname = usePathname()
  const router = useRouter()
  const isEnglish = i18n.language.startsWith('en')
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const dateFormatter = new Intl.DateTimeFormat(isEnglish ? 'en-GB' : 'he-IL', {
    dateStyle: isEnglish ? 'medium' : 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Jerusalem',
  })
  const [queryInput, setQueryInput] = useState(query)

  const routerRef = useRef(router)
  routerRef.current = router
  const pathnameRef = useRef(pathname)
  pathnameRef.current = pathname
  const filtersRef = useRef({ status, productId })
  filtersRef.current = { status, productId }
  const didMount = useRef(false)

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true
      return
    }
    const timer = setTimeout(() => {
      const params = new URLSearchParams()
      const trimmed = queryInput.trim()
      const latest = filtersRef.current
      if (trimmed !== '') params.set('q', trimmed)
      if (latest.status !== null) params.set('status', latest.status)
      if (latest.productId !== null) params.set('product', latest.productId)
      const queryString = params.toString()
      routerRef.current.replace(
        queryString === ''
          ? pathnameRef.current
          : `${pathnameRef.current}?${queryString}`,
      )
    }, 350)
    return () => clearTimeout(timer)
  }, [queryInput])

  function buildHref(changes: {
    status?: ShopQuestionStatus | null
    productId?: string | null
    page?: number
  }): string {
    const params = new URLSearchParams()
    if (query !== '') params.set('q', query)
    const nextStatus = changes.status === undefined ? status : changes.status
    const nextProduct = changes.productId === undefined ? productId : changes.productId
    if (nextStatus !== null) params.set('status', nextStatus)
    if (nextProduct !== null) params.set('product', nextProduct)
    if (changes.page && changes.page > 1) params.set('page', String(changes.page))
    const queryString = params.toString()
    return queryString === '' ? pathname : `${pathname}?${queryString}`
  }

  const statusTabs: Array<{ key: ShopQuestionStatus | null; label: string; count: number }> = [
    {
      key: null,
      label: t('shop.admin.questions.allStatuses'),
      count: statusCounts.published + statusCounts.hidden + statusCounts.deleted,
    },
    ...SHOP_QUESTION_STATUSES.map((option) => ({
      key: option,
      label: t(`shop.admin.questions.statuses.${option}`),
      count: statusCounts[option],
    })),
  ]

  return (
    <AdminShell active="questions">
      <div>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="admin-questions-title">
          {t('shop.admin.questions.title')}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-muted">
          {t('shop.admin.questions.intro')}
        </p>
      </div>

      <div className="mt-5 flex flex-wrap gap-2" data-testid="admin-questions-tabs">
        {statusTabs.map((option) => {
          const selected = status === option.key
          return (
            <Link
              key={option.key ?? 'all'}
              to={buildHref({ status: option.key })}
              aria-current={selected ? 'page' : undefined}
              className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                selected
                  ? 'border-ink bg-ink text-surface-page'
                  : 'border-line-strong text-ink hover:bg-surface-soft'
              }`}
              data-testid={`admin-questions-tab-${option.key ?? 'all'}`}
            >
              {option.label} ({option.count})
            </Link>
          )
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="block w-full text-xs text-ink-muted sm:w-[calc(50%-0.375rem)] xl:w-[calc(33.333%-0.5rem)]">
          <span className="mb-1 block font-medium">
            {t('shop.admin.questions.searchLabel')}
          </span>
          <input
            type="search"
            name="q"
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
            maxLength={MAX_ADMIN_QUESTION_QUERY_LENGTH}
            placeholder={t('shop.admin.questions.searchPlaceholder')}
            className="w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
            data-testid="admin-questions-search"
          />
        </label>
        {queryInput !== '' && (
          <button
            type="button"
            onClick={() => setQueryInput('')}
            className="pb-2 text-sm font-semibold text-ink underline underline-offset-4 hover:text-ink-muted"
            data-testid="admin-questions-search-clear"
          >
            {t('shop.admin.questions.clearSearch')}
          </button>
        )}
        <label className="block w-full text-xs text-ink-muted sm:w-64">
          <span className="mb-1 block font-medium">
            {t('shop.admin.questions.productFilter')}
          </span>
          <AppSelect
            value={productId ?? ''}
            onChange={(next) =>
              router.replace(buildHref({ productId: next === '' ? null : next }))
            }
            ariaLabel={t('shop.admin.questions.productFilter')}
            testId="admin-questions-product-filter"
            className="h-9 py-0 text-sm"
          >
            <option value="">{t('shop.admin.questions.allProducts')}</option>
            {productOptions.map((product) => (
              <option key={product.slug} value={product.slug}>
                {product.name}
              </option>
            ))}
          </AppSelect>
        </label>
      </div>

      <h2 className="mt-7 text-lg font-semibold text-ink">
        {t('shop.admin.questions.count', { count: total })}
      </h2>

      {questions.length === 0 ? (
        <p
          className="mt-3 rounded-xl border border-line-soft bg-surface-card px-5 py-6 text-sm text-ink-muted"
          data-testid="admin-questions-empty"
        >
          {query !== ''
            ? t('shop.admin.questions.noMatches')
            : t('shop.admin.questions.empty')}
        </p>
      ) : (
        <FadeList
          items={questions}
          keyOf={(question) => question.id}
          className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
          testId="admin-questions"
          itemClassName={(question) =>
            `flex h-full min-w-0 flex-col rounded-xl border border-line-soft p-4 ${
              question.status === 'deleted' ? 'bg-surface-soft' : 'bg-surface-card'
            }`
          }
          itemProps={(question) => ({
            'data-testid': 'admin-question',
            'data-status': question.status,
          })}
          render={(question) => {
            const image = productImages[question.productId] ?? ''
            return (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    {image !== '' && (
                      <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-line-soft bg-surface-soft">
                        <ShopImage
                          src={image}
                          alt=""
                          fill
                          sizes="64px"
                          className="object-contain p-1"
                        />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">
                        {productNames[question.productId] || question.productId}
                      </p>
                      <p className="mt-1 text-sm text-ink-muted">
                        {t('shop.admin.questions.asker')}: {question.userName}
                      </p>
                    </div>
                  </div>
                  <span
                    className="rounded-full border border-line-strong bg-surface-soft px-3 py-1 text-xs font-semibold text-ink"
                    data-testid="admin-question-status"
                  >
                    {t(`shop.admin.questions.statuses.${question.status}`)}
                  </span>
                </div>

                <p className="mt-2 text-xs text-ink-muted">
                  {dateFormatter.format(new Date(question.createdAt))}
                  {question.editedAt ? ` · ${t('shop.admin.questions.edited')}` : ''}
                </p>

                <h3 className="mt-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  {t('shop.admin.questions.question')}
                </h3>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink">
                  {question.body || t('shop.admin.questions.noText')}
                </p>

                {question.answer ? (
                  <div className="mt-3 rounded-lg border border-line-soft bg-surface-soft p-3">
                    <p className="text-xs font-semibold text-ink">
                      {t('shop.admin.questions.answer')}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-muted">
                      {question.answer.body}
                    </p>
                    <p className="mt-2 text-xs text-ink-muted">
                      {dateFormatter.format(new Date(question.answer.answeredAt))}
                      {question.answer.editedAt
                        ? ` · ${t('shop.admin.questions.edited')}`
                        : ''}
                      {question.answer.answeredBy
                        ? ` · ${question.answer.answeredBy}`
                        : ''}
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-ink-muted">
                    {t('shop.admin.questions.noAnswer')}
                  </p>
                )}

                {question.hiddenBy && (
                  <p className="mt-3 text-xs text-ink-muted">
                    {t('shop.admin.questions.hiddenBy')}: {question.hiddenBy}
                    {question.hiddenReason ? ` · ${question.hiddenReason}` : ''}
                  </p>
                )}

                {question.status !== 'deleted' && (
                  <QuestionAnswerForm
                    questionId={question.id}
                    initialBody={question.answer?.body ?? ''}
                    hasAnswer={Boolean(question.answer)}
                  />
                )}

                <div className="mt-auto flex flex-wrap items-start gap-3 pt-4">
                  {question.status === 'published' && (
                    <ModerationActionForm
                      action={hideShopQuestionAction}
                      id={question.id}
                      label={t('shop.admin.questions.hide')}
                      buttonClassName={SECONDARY_BUTTON}
                      errorPrefix="shop.admin.questions.actionErrors"
                      errorTestId="admin-question-hide-error"
                    />
                  )}

                  {question.status === 'hidden' && (
                    <ModerationActionForm
                      action={unhideShopQuestionAction}
                      id={question.id}
                      label={t('shop.admin.questions.unhide')}
                      buttonClassName={SECONDARY_BUTTON}
                      buttonTestId="admin-question-unhide"
                      errorPrefix="shop.admin.questions.actionErrors"
                      errorTestId="admin-question-unhide-error"
                    />
                  )}

                  {question.status !== 'deleted' && (
                    <ConfirmModerationForm
                      action={deleteShopQuestionAction}
                      id={question.id}
                      confirmTitle={t('shop.admin.questions.deleteConfirmTitle')}
                      confirmBody={t('shop.admin.questions.deleteConfirm')}
                      confirmLabel={t('shop.admin.questions.delete')}
                      cancelLabel={t('shop.admin.questions.cancel')}
                      className="inline-flex"
                      buttonClassName="inline-flex rounded-lg border border-line-strong px-3.5 py-2 text-sm font-semibold text-danger transition-colors hover:border-danger/40 hover:bg-danger/10"
                      buttonContent={t('shop.admin.questions.delete')}
                      buttonTestId="admin-question-delete"
                      dialogTestId="admin-question-delete-dialog"
                      errorPrefix="shop.admin.questions.actionErrors"
                      errorTestId="admin-question-delete-error"
                    />
                  )}
                </div>
              </>
            )
          }}
        />
      )}

      {total > 0 && (
        <nav
          className="mt-6 flex flex-wrap items-center justify-between gap-3"
          aria-label={t('shop.admin.paginationLabel')}
          data-testid="admin-questions-pagination"
        >
          <p className="text-xs text-ink-muted">
            {t('shop.admin.pagination', { page, pages })}
          </p>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                to={buildHref({ page: page - 1 })}
                className="rounded-lg border border-line-strong bg-surface-card px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-soft"
                data-testid="admin-questions-previous"
              >
                {t('shop.admin.previousPage')}
              </Link>
            )}
            {page < pages && (
              <Link
                to={buildHref({ page: page + 1 })}
                className="rounded-lg border border-line-strong bg-surface-card px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-soft"
                data-testid="admin-questions-next"
              >
                {t('shop.admin.nextPage')}
              </Link>
            )}
          </div>
        </nav>
      )}
    </AdminShell>
  )
}
