'use client'

import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FaPen, FaTrashAlt } from 'react-icons/fa'
import { Link, usePathname } from '@/router'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Fade } from '@/components/ui/Fade'
import { initialsFor } from '@/lib/avatar'
import { SHOP_QUESTION_MAX_BODY, type ShopQuestionView } from './questions'
import type { ShopQuestionsState } from './useShopQuestions'

function QuestionAvatar({ question }: { question: ShopQuestionView }) {
  if (question.userImage) {
    return (
      <img
        src={question.userImage}
        alt=""
        referrerPolicy="no-referrer"
        className="avatar-ring h-6 w-6 shrink-0 rounded-full border border-line-strong object-cover"
      />
    )
  }
  const initials = initialsFor(question.userName)
  return (
    <span
      aria-hidden
      className="avatar-ring flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface-soft text-[10px] font-semibold text-ink"
    >
      {initials || '•'}
    </span>
  )
}

function QuestionCard({
  question,
  dateFormatter,
  deleting,
  onEdit,
  onDelete,
}: {
  question: ShopQuestionView
  dateFormatter: Intl.DateTimeFormat
  deleting: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation()
  return (
    <article
      className={`h-full rounded-xl border border-line-soft bg-surface-card p-3 sm:p-4 ${
        question.authorDeleted ? 'opacity-60 saturate-50' : ''
      }`}
      data-testid="shop-question"
      data-mine={question.mine ? 'true' : undefined}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="-ms-1 flex min-w-0 flex-wrap items-center gap-2">
            <QuestionAvatar question={question} />
            <p className="font-semibold text-ink">{question.userName}</p>
            {question.authorDeleted && (
              <span className="text-xs text-ink-muted">
                ({t('shop.questions.deletedAccount')})
              </span>
            )}
            {question.hidden && (
              <span
                className="text-xs font-medium text-ink-muted"
                title={t('shop.questions.hiddenQuestion')}
                data-testid="shop-question-hidden"
              >
                {t('shop.questions.hiddenBadge')}
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
            <span>{dateFormatter.format(new Date(question.createdAt))}</span>
            {question.editedAt && (
              <>
                <span aria-hidden>·</span>
                <span>{t('shop.questions.edited')}</span>
              </>
            )}
          </div>
          <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-ink">
            {question.body}
          </p>
          {question.answer && (
            <div
              className="mt-3 rounded-lg border border-line-soft border-s-2 border-s-[var(--shop-accent)] bg-surface-soft p-3"
              data-testid="shop-question-answer"
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p className="text-sm font-semibold text-ink">
                  {t('shop.questions.storeReply')}
                </p>
                <span className="text-xs text-ink-muted">
                  {dateFormatter.format(new Date(question.answer.answeredAt))}
                </span>
                {question.answer.editedAt && (
                  <>
                    <span aria-hidden className="text-xs text-ink-muted">
                      ·
                    </span>
                    <span className="text-xs text-ink-muted">
                      {t('shop.questions.edited')}
                    </span>
                  </>
                )}
              </div>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink-muted">
                {question.answer.body}
              </p>
            </div>
          )}
        </div>
        {question.mine && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            {!question.hidden && (
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex h-6 items-center gap-1 rounded-full border border-line-strong px-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                data-testid="shop-question-edit"
              >
                <FaPen className="h-2.5 w-2.5" aria-hidden />
                {t('shop.questions.editQuestion')}
              </button>
            )}
            <button
              type="button"
              onClick={onDelete}
              disabled={deleting}
              className="inline-flex h-6 items-center gap-1 rounded-full border border-line-strong px-2 text-xs font-semibold text-danger transition-colors hover:border-danger hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
              data-testid="shop-question-delete"
            >
              <FaTrashAlt className="h-2.5 w-2.5" aria-hidden />
              {t('shop.questions.deleteQuestion')}
            </button>
          </div>
        )}
      </div>
    </article>
  )
}

/** The product page's questions section: ask, edit, delete and read the reply. */
export function ShopQuestions({
  slug,
  state,
}: {
  slug: string
  state: ShopQuestionsState
}) {
  const { t, i18n } = useTranslation()
  const pathname = usePathname()
  const [mode, setMode] = useState<'idle' | 'ask' | 'edit'>('idle')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [body, setBody] = useState('')
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const locale = i18n.language.startsWith('en') ? 'en-GB' : 'he-IL'
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: 'Asia/Jerusalem',
  })
  const ownOpen = state.questions.find(
    (question) => question.mine && !question.hidden && !question.answer,
  )

  function mapError(code: string | undefined): string {
    switch (code) {
      case 'blocked':
        return t('shop.questions.errors.blocked')
      case 'already_open':
        return t('shop.questions.errors.already_open')
      case 'rate_limited':
        return t('shop.questions.errors.rate_limited')
      case 'invalid':
        return t('shop.questions.errors.invalid')
      case 'not_found':
        return t('shop.questions.errors.not_found')
      default:
        return t('shop.questions.errors.unavailable')
    }
  }

  function openAsk() {
    setMode('ask')
    setEditingId(null)
    setBody('')
    setFormError(null)
  }

  function openEdit(question: ShopQuestionView) {
    setMode('edit')
    setEditingId(question.id)
    setBody(question.body)
    setFormError(null)
  }

  function closeForm() {
    setMode('idle')
    setEditingId(null)
    setBody('')
    setFormError(null)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = body.trim()
    if (trimmed === '') {
      setFormError(mapError('invalid'))
      return
    }
    setPending(true)
    setFormError(null)
    try {
      const editing = mode === 'edit' && editingId !== null
      const response = await fetch(
        editing
          ? `/api/shop/questions/${encodeURIComponent(editingId)}`
          : `/api/shop/products/${encodeURIComponent(slug)}/questions`,
        {
          method: editing ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: trimmed }),
        },
      )
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null
        setFormError(mapError(payload?.error))
        return
      }
      closeForm()
      state.reload()
    } catch {
      setFormError(t('shop.questions.errors.unavailable'))
    } finally {
      setPending(false)
    }
  }

  async function removeQuestion() {
    if (!deleteId) return
    setDeleteOpen(false)
    setDeleting(true)
    setDeleteError(null)
    try {
      const response = await fetch(
        `/api/shop/questions/${encodeURIComponent(deleteId)}`,
        { method: 'DELETE' },
      )
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null
        setDeleteError(mapError(payload?.error))
        return
      }
      setDeleteId(null)
      state.reload()
    } catch {
      setDeleteError(t('shop.questions.errors.unavailable'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section className="mt-16" data-testid="shop-questions">
      <div className="flex flex-wrap items-end justify-between gap-3 px-2 sm:px-3">
        <h2 className="flex flex-wrap items-baseline gap-x-1.5 text-xl font-bold tracking-tight text-ink sm:text-2xl">
          <span>{t('shop.questions.heading')}</span>
          {state.questions.length > 0 && (
            <span className="font-medium tabular-nums text-ink-muted">
              ({new Intl.NumberFormat(i18n.language).format(state.questions.length)})
            </span>
          )}
        </h2>
        {state.signedIn && !ownOpen && mode === 'idle' && (
          <button
            type="button"
            onClick={openAsk}
            className="inline-flex items-center justify-center rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
            data-testid="shop-question-ask"
          >
            {t('shop.questions.askQuestion')}
          </button>
        )}
      </div>

      {!state.loading && state.error && (
        <p className="mt-4 text-sm text-ink-muted">
          {t('shop.questions.loadError')}{' '}
          <button
            type="button"
            onClick={state.reload}
            className="font-semibold text-ink underline underline-offset-4"
          >
            {t('shop.questions.retry')}
          </button>
        </p>
      )}

      {!state.loading && !state.error && !state.signedIn && (
        <p className="mt-4 px-2 text-sm text-ink-muted sm:px-3" data-testid="shop-question-signin">
          <Link
            to={`/login?next=${encodeURIComponent(pathname)}`}
            className="px-1 font-semibold text-ink hover:underline"
          >
            {t('shop.questions.signIn')}
          </Link>
          {t('shop.questions.signInHint')}
        </p>
      )}

      {!state.loading && !state.error && state.signedIn && ownOpen && mode === 'idle' && (
        <p className="mt-4 px-2 text-sm text-ink-muted sm:px-3" data-testid="shop-question-open-hint">
          {t('shop.questions.alreadyOpen')}
        </p>
      )}

      <Fade show={mode !== 'idle'}>
        {mode !== 'idle' && (
          <form
            onSubmit={submit}
            className="mt-4 rounded-2xl border border-line-soft bg-surface-card p-4 sm:p-5"
            data-testid="shop-question-form"
          >
            <h3 className="text-sm font-semibold text-ink">
              {mode === 'edit'
                ? t('shop.questions.editTitle')
                : t('shop.questions.formTitle')}
            </h3>
            <label className="mt-3 block text-sm font-medium text-ink">
              {t('shop.questions.bodyLabel')}
              <textarea
                value={body}
                maxLength={SHOP_QUESTION_MAX_BODY}
                rows={3}
                disabled={pending}
                onChange={(event) => setBody(event.target.value)}
                placeholder={t('shop.questions.bodyPlaceholder')}
                className="mt-1 w-full resize-y rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-start text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                data-testid="shop-question-body"
              />
              <span className="mt-1 block text-end text-xs text-ink-muted">
                {t('shop.questions.characters', {
                  count: body.length,
                  max: SHOP_QUESTION_MAX_BODY,
                })}
              </span>
            </label>
            {formError && (
              <p className="mt-2 text-sm text-danger" role="alert" data-testid="shop-question-error">
                {formError}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={pending}
                className="inline-flex items-center justify-center rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-surface-card transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card"
                data-testid="shop-question-submit"
              >
                {mode === 'edit'
                  ? t('shop.questions.save')
                  : t('shop.questions.submit')}
              </button>
              <button
                type="button"
                onClick={closeForm}
                disabled={pending}
                className="rounded-full border border-line-strong px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-50"
                data-testid="shop-question-cancel"
              >
                {t('shop.questions.cancel')}
              </button>
            </div>
          </form>
        )}
      </Fade>

      <Fade show={Boolean(deleteError)}>
        {deleteError && (
          <p className="mt-3 text-sm text-danger" role="alert">
            {deleteError}
          </p>
        )}
      </Fade>

      {state.loading ? (
        <div
          className="mt-4 grid gap-3"
          aria-busy="true"
          data-testid="shop-questions-skeleton"
        >
          <div className="shop-skeleton h-24 w-full rounded-xl" />
          <div className="shop-skeleton h-24 w-full rounded-xl" />
          <p className="sr-only" role="status">
            {t('shop.questions.loading')}
          </p>
        </div>
      ) : !state.error && state.questions.length === 0 ? (
        <p className="mt-4 px-2 text-sm text-ink-muted sm:px-3" data-testid="shop-questions-empty">
          {t('shop.questions.empty')}
        </p>
      ) : !state.error ? (
        <ul className="mt-4 grid grid-cols-1 gap-4" data-testid="shop-questions-list">
          {state.questions.map((question) => (
            <li key={question.id} className="h-full min-w-0">
              <QuestionCard
                question={question}
                dateFormatter={dateFormatter}
                deleting={deleting}
                onEdit={() => openEdit(question)}
                onDelete={() => {
                  setDeleteId(question.id)
                  setDeleteError(null)
                  setDeleteOpen(true)
                }}
              />
            </li>
          ))}
        </ul>
      ) : null}

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t('shop.questions.deleteConfirmTitle')}
        body={t('shop.questions.deleteConfirm')}
        confirmLabel={t('shop.questions.deleteQuestion')}
        cancelLabel={t('shop.questions.cancel')}
        onConfirm={() => void removeQuestion()}
        pending={deleting}
        testId="shop-question-delete-dialog"
      />
    </section>
  )
}
