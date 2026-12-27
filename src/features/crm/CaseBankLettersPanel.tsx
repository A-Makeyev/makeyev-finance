'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldError } from '@/components/ui/FieldError'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { formatDateOnly } from '@/lib/rateValidity'
import { crmErrorKey } from './errors'
import { useDocumentLibrary } from './documentsApi'
import {
  useApproveBankLetter,
  useCaseBankLetters,
  useCreateBankLetter,
  useCreateSubmissionEvent,
  useDeleteBankLetter,
  useDeleteSubmissionEvent,
  useRegenerateBankLetter,
  useSubmissionEvents,
  useUpdateBankLetter,
  type BankLetter,
  type BankLetterLocale,
  type MissingFieldToken,
  type SubmissionChannel,
} from './bankLettersApi'

/**
 * Bank-letter drafts, review and the advisor-reported submission log for one
 * advisor case. The server recomputes case access on every call, captures the
 * snapshot, validates approval and renders the approved package; this view
 * only shows what the API returns. Clients see approved letters read-only.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink outline-none transition-colors hover:border-ink focus:border-ink'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const SECONDARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const PRIMARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const SECTION_CLASS = 'rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6'

const MISSING_TOKENS: MissingFieldToken[] = [
  'clientName',
  'mixLabel',
  'propertyValue',
  'equity',
  'income',
  'requestedLoan',
  'monthlyPayment',
  'purpose',
  'tracks',
  'approvalDate',
  'requiredDocuments',
]

const SUBMISSION_CHANNELS: SubmissionChannel[] = ['bank_website', 'email', 'branch', 'other']

function intlLocale(language: string): string {
  return language.toLowerCase().startsWith('en') ? 'en-US' : 'he-IL'
}

function formatDate(value: string | null, language: string): string {
  if (!value) return ''
  return formatDateOnly(value.slice(0, 10), intlLocale(language))
}

function PreviewFrame({ letter, label }: { letter: BankLetter; label: string }) {
  return (
    <details className="mt-3" data-testid="bank-letter-preview">
      <summary className="cursor-pointer text-sm font-medium text-ink">
        {label}
      </summary>
      <iframe
        title={letter.subject}
        srcDoc={letter.previewHtml}
        sandbox=""
        className="mt-2 h-[420px] w-full rounded-lg border border-line-soft bg-white"
        data-testid="bank-letter-preview-frame"
      />
    </details>
  )
}

function LetterHistory({ letter }: { letter: BankLetter }) {
  const { t, i18n } = useTranslation()
  const recent = [...letter.history].slice(-6).reverse()
  if (recent.length === 0) return null
  return (
    <details className="mt-3" data-testid="bank-letter-history">
      <summary className="cursor-pointer text-xs font-medium text-ink-muted">
        {t('bankLetters.history.heading')}
      </summary>
      <ul className="mt-2 flex flex-col gap-1 text-xs text-ink-muted">
        {recent.map((entry, index) => (
          <li key={`${entry.at}-${entry.action}-${index}`}>
            {t(`bankLetters.history.${entry.action}`)} ~ {formatDate(entry.at, i18n.language)}
          </li>
        ))}
      </ul>
    </details>
  )
}

function LetterCard({
  caseId,
  letter,
  libraryItems,
  isClient,
}: {
  caseId: string
  letter: BankLetter
  libraryItems: Array<{ id: string; title: string }>
  isClient: boolean
}) {
  const { t, i18n } = useTranslation()
  const updateLetter = useUpdateBankLetter(caseId)
  const regenerateLetter = useRegenerateBankLetter(caseId)
  const approveLetter = useApproveBankLetter(caseId)
  const deleteLetter = useDeleteBankLetter(caseId)

  const [recipient, setRecipient] = useState(letter.recipient)
  const [subject, setSubject] = useState(letter.subject)
  const [body, setBody] = useState(letter.body)
  const [officialLinkId, setOfficialLinkId] = useState(letter.officialLink?.id ?? '')
  const [acknowledge, setAcknowledge] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // The card keeps its key when the server letter changes, so the saved or
  // approved notice survives the refetch. Sync the edited fields here so a
  // regenerate still replaces the old draft text.
  useEffect(() => {
    setRecipient(letter.recipient)
    setSubject(letter.subject)
    setBody(letter.body)
    setOfficialLinkId(letter.officialLink?.id ?? '')
  }, [letter])

  const approved = letter.status === 'approved'
  const canManage = !isClient && letter.canManage
  const hasMissing = letter.missingFields.length > 0

  async function onSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setNotice(null)
    setBusy('save')
    try {
      const result = await updateLetter.mutateAsync({
        id: letter.id,
        recipient,
        subject,
        body,
        officialLinkId: officialLinkId ? officialLinkId : null,
      })
      if (!result.changed) {
        setNotice('bankLetters.editor.saved')
      } else {
        setNotice(result.reopened ? 'bankLetters.editor.reopenedNotice' : 'bankLetters.editor.saved')
      }
    } catch (err) {
      setError(crmErrorKey(err))
    } finally {
      setBusy(null)
    }
  }

  async function onRegenerate() {
    if (typeof window !== 'undefined' && !window.confirm(t('bankLetters.editor.regenerateHint'))) {
      return
    }
    setError(null)
    setNotice(null)
    setBusy('regenerate')
    try {
      await regenerateLetter.mutateAsync(letter.id)
      setNotice('bankLetters.editor.regenerated')
    } catch (err) {
      setError(crmErrorKey(err))
    } finally {
      setBusy(null)
    }
  }

  async function onApprove() {
    setError(null)
    setNotice(null)
    setBusy('approve')
    try {
      await approveLetter.mutateAsync({ id: letter.id, acknowledgeMissing: acknowledge })
      setNotice('bankLetters.editor.approved')
    } catch (err) {
      setError(crmErrorKey(err))
    } finally {
      setBusy(null)
    }
  }

  async function onDelete() {
    setError(null)
    setNotice(null)
    setBusy('delete')
    try {
      await deleteLetter.mutateAsync(letter.id)
    } catch (err) {
      setError(crmErrorKey(err))
      setBusy(null)
    }
  }

  const metaParts: string[] = [
    t(`bankLetters.statuses.${letter.status}`),
    t('bankLetters.meta.templateVersion', { version: letter.templateVersion }),
    t('bankLetters.meta.capturedAt', {
      date: formatDate(letter.snapshot.capturedAt, i18n.language),
    }),
  ]
  if (approved && letter.approvedAt) {
    metaParts.push(
      t('bankLetters.meta.approvedOn', { date: formatDate(letter.approvedAt, i18n.language) }),
    )
  }

  return (
    <li
      className="rounded-xl border border-line-soft bg-surface-page p-4"
      data-testid="bank-letter-card"
      data-letter-status={letter.status}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold text-ink" data-testid="bank-letter-subject">
            {letter.subject}
          </p>
          <p className="mt-1 text-xs text-ink-muted" data-testid="bank-letter-meta">
            {metaParts.join(' ~ ')}
          </p>
        </div>
        {approved && (
          <a
            href={`/api/bank-letters/${encodeURIComponent(letter.id)}/export`}
            className={SECONDARY_BUTTON_CLASS}
            data-testid="bank-letter-download"
          >
            {t('bankLetters.editor.download')}
          </a>
        )}
      </div>

      {hasMissing && (
        <div
          className="mt-3 rounded-lg border border-line-soft bg-surface-card px-3 py-2"
          data-testid="bank-letter-missing"
        >
          <p className="text-xs font-semibold text-ink">{t('bankLetters.missing.heading')}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
            {t('bankLetters.missing.hint')}
          </p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {MISSING_TOKENS.filter((token) => letter.missingFields.includes(token)).map(
              (token) => (
                <li
                  key={token}
                  className="rounded border border-line-soft bg-surface-page px-2 py-0.5 text-xs text-ink"
                  data-testid="bank-letter-missing-field"
                >
                  {t(`bankLetters.missing.labels.${token}`)}
                </li>
              ),
            )}
          </ul>
        </div>
      )}
      {!hasMissing && !isClient && (
        <p className="mt-3 text-xs text-ink-muted" data-testid="bank-letter-no-missing">
          {t('bankLetters.missing.none')}
        </p>
      )}

      {canManage && (
        <form className="mt-4 flex flex-col gap-3" onSubmit={onSave} data-testid="bank-letter-editor">
          <label className="flex flex-col gap-1 text-sm text-ink">
            <span>{t('bankLetters.editor.recipientLabel')}</span>
            <input
              type="text"
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
              maxLength={120}
              placeholder={t('bankLetters.editor.recipientPlaceholder')}
              className={INPUT_CLASS}
              data-testid="bank-letter-recipient"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-ink">
            <span>{t('bankLetters.editor.subjectLabel')}</span>
            <input
              type="text"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              maxLength={200}
              required
              className={INPUT_CLASS}
              data-testid="bank-letter-subject-input"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-ink">
            <span>{t('bankLetters.editor.officialLinkLabel')}</span>
            <FlipSelect
              value={officialLinkId}
              onChange={setOfficialLinkId}
              className={INPUT_CLASS}
              testId="bank-letter-link-select"
            >
              <option value="">{t('bankLetters.editor.officialLinkNone')}</option>
              {libraryItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </FlipSelect>
          </label>
          <label className="flex flex-col gap-1 text-sm text-ink">
            <span>{t('bankLetters.editor.bodyLabel')}</span>
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              rows={10}
              maxLength={10_000}
              required
              className={INPUT_CLASS}
              data-testid="bank-letter-body-input"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={busy !== null}
              className={PRIMARY_BUTTON_CLASS}
              data-testid="bank-letter-save"
            >
              {t(busy === 'save' ? 'bankLetters.editor.saving' : 'bankLetters.editor.save')}
            </button>
            {!approved && (
              <button
                type="button"
                onClick={() => void onRegenerate()}
                disabled={busy !== null}
                className={SECONDARY_BUTTON_CLASS}
                data-testid="bank-letter-regenerate"
              >
                {t(
                  busy === 'regenerate'
                    ? 'bankLetters.editor.regenerating'
                    : 'bankLetters.editor.regenerate',
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => void onDelete()}
              disabled={busy !== null}
              className={SECONDARY_BUTTON_CLASS}
              data-testid="bank-letter-delete"
            >
              {t(
                busy === 'delete' ? 'bankLetters.editor.deleting' : 'bankLetters.editor.delete',
              )}
            </button>
          </div>
        </form>
      )}

      {canManage && !approved && (
        <div className="mt-3 flex flex-col gap-2" data-testid="bank-letter-approve-block">
          {hasMissing && (
            <label className="flex items-start gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={acknowledge}
                onChange={(event) => setAcknowledge(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--calc-teal)]"
                data-testid="bank-letter-acknowledge"
              />
              <span>{t('bankLetters.editor.acknowledgeLabel')}</span>
            </label>
          )}
          <div>
            <button
              type="button"
              onClick={() => void onApprove()}
              disabled={busy !== null || (hasMissing && !acknowledge)}
              className={PRIMARY_BUTTON_CLASS}
              data-testid="bank-letter-approve"
            >
              {t(busy === 'approve' ? 'bankLetters.editor.approving' : 'bankLetters.editor.approve')}
            </button>
          </div>
        </div>
      )}

      {error && <FieldError message={t(error)} testId="bank-letter-error" />}
      {notice && (
        <p role="status" className="mt-2 text-sm text-ink" data-testid="bank-letter-notice">
          {t(notice)}
        </p>
      )}

      <PreviewFrame letter={letter} label={t('bankLetters.previewHeading')} />
      {!isClient && <LetterHistory letter={letter} />}
    </li>
  )
}

function SubmissionLog({
  caseId,
  approvedLetters,
}: {
  caseId: string
  approvedLetters: BankLetter[]
}) {
  const { t, i18n } = useTranslation()
  const eventsQuery = useSubmissionEvents(caseId)
  const createEvent = useCreateSubmissionEvent(caseId)
  const deleteEvent = useDeleteSubmissionEvent(caseId)

  const [channel, setChannel] = useState<SubmissionChannel>('bank_website')
  const [submittedAt, setSubmittedAt] = useState(() => new Date().toISOString().slice(0, 10))
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  const [letterId, setLetterId] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const data = eventsQuery.data
  const events = data?.events ?? []
  const canManage = Boolean(data?.canManage)

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setNotice(null)
    if (!submittedAt) {
      setError('crm.errors.invalid')
      return
    }
    setBusy('create')
    try {
      await createEvent.mutateAsync({
        channel,
        submittedAt,
        reference: reference.trim() ? reference.trim() : null,
        note: note.trim() ? note.trim() : null,
        letterId: letterId || null,
      })
      setReference('')
      setNote('')
      setLetterId('')
      setNotice('bankLetters.submissions.recorded')
    } catch (err) {
      setError(crmErrorKey(err))
    } finally {
      setBusy(null)
    }
  }

  async function onDelete(id: string) {
    setError(null)
    setNotice(null)
    setBusy(id)
    try {
      await deleteEvent.mutateAsync(id)
      setNotice('bankLetters.submissions.deleted')
    } catch (err) {
      setError(crmErrorKey(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div
      className="mt-6 rounded-xl border border-line-soft bg-surface-soft p-4"
      data-testid="bank-submissions"
    >
      <h4 className="text-sm font-semibold text-ink">{t('bankLetters.submissions.heading')}</h4>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        {t('bankLetters.submissions.hint')}
      </p>

      {eventsQuery.isError && (
        <p role="alert" className="mt-2 text-sm text-danger" data-testid="bank-submissions-error">
          {t('bankLetters.submissions.loadError')}
        </p>
      )}
      {eventsQuery.isPending && (
        <LoadingIndicator
          testId="bank-submissions-loading"
          label={t('bankLetters.loading')}
          className="mt-3 w-full"
        />
      )}
      {!eventsQuery.isPending && !eventsQuery.isError && events.length === 0 && (
        <p className="mt-2 text-sm text-ink-muted" data-testid="bank-submissions-empty">
          {t('bankLetters.submissions.empty')}
        </p>
      )}
      {events.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2" data-testid="bank-submissions-list">
          {events.map((item) => (
            <li
              key={item.id}
              className="rounded-lg border border-line-soft bg-surface-card px-3 py-2"
              data-testid="bank-submission-event"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">
                    {t(`bankLetters.submissions.channels.${item.channel}`)} ~{' '}
                    {formatDate(item.submittedAt, i18n.language)}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {t('bankLetters.submissions.advisorReportedTag')}
                  </p>
                  {item.reference && (
                    <p className="mt-1 break-words text-sm text-ink">{item.reference}</p>
                  )}
                  {item.note && (
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink-muted">
                      {item.note}
                    </p>
                  )}
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => void onDelete(item.id)}
                    disabled={busy !== null}
                    className={SECONDARY_BUTTON_CLASS}
                    data-testid="bank-submission-delete"
                  >
                    {t(
                      busy === item.id
                        ? 'bankLetters.submissions.deleting'
                        : 'bankLetters.submissions.delete',
                    )}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {canManage && (
        <form className="mt-4 flex flex-col gap-3" onSubmit={onCreate} data-testid="bank-submission-form">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm text-ink">
              <span>{t('bankLetters.submissions.channelLabel')}</span>
              <FlipSelect
                value={channel}
                onChange={(value) => setChannel(value as SubmissionChannel)}
                className={INPUT_CLASS}
                testId="bank-submission-channel"
              >
                {SUBMISSION_CHANNELS.map((value) => (
                  <option key={value} value={value}>
                    {t(`bankLetters.submissions.channels.${value}`)}
                  </option>
                ))}
              </FlipSelect>
            </label>
            <label className="flex flex-col gap-1 text-sm text-ink">
              <span>{t('bankLetters.submissions.dateLabel')}</span>
              <input
                type="date"
                value={submittedAt}
                onChange={(event) => setSubmittedAt(event.target.value)}
                required
                className={INPUT_CLASS}
                data-testid="bank-submission-date"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm text-ink">
            <span>{t('bankLetters.submissions.letterLabel')}</span>
            <FlipSelect
              value={letterId}
              onChange={setLetterId}
              className={INPUT_CLASS}
              testId="bank-submission-letter"
            >
              <option value="">{t('bankLetters.submissions.letterNone')}</option>
              {approvedLetters.map((letter) => (
                <option key={letter.id} value={letter.id}>
                  {letter.subject}
                </option>
              ))}
            </FlipSelect>
          </label>
          <label className="flex flex-col gap-1 text-sm text-ink">
            <span>{t('bankLetters.submissions.referenceLabel')}</span>
            <input
              type="text"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              maxLength={80}
              placeholder={t('bankLetters.submissions.referencePlaceholder')}
              className={INPUT_CLASS}
              data-testid="bank-submission-reference"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-ink">
            <span>{t('bankLetters.submissions.noteLabel')}</span>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              maxLength={500}
              placeholder={t('bankLetters.submissions.notePlaceholder')}
              className={INPUT_CLASS}
              data-testid="bank-submission-note"
            />
          </label>
          <div>
            <button
              type="submit"
              disabled={busy !== null}
              className={PRIMARY_BUTTON_CLASS}
              data-testid="bank-submission-submit"
            >
              {t(
                busy === 'create'
                  ? 'bankLetters.submissions.recording'
                  : 'bankLetters.submissions.record',
              )}
            </button>
          </div>
        </form>
      )}

      {error && <FieldError message={t(error)} testId="bank-submission-form-error" />}
      {notice && (
        <p role="status" className="mt-2 text-sm text-ink" data-testid="bank-submission-notice">
          {t(notice)}
        </p>
      )}
    </div>
  )
}

export function CaseBankLettersPanel({
  caseId,
  variant = 'advisor',
}: {
  caseId: string
  variant?: 'advisor' | 'client'
}) {
  const { t } = useTranslation()
  const lettersQuery = useCaseBankLetters(caseId)
  const libraryQuery = useDocumentLibrary()
  const createLetter = useCreateBankLetter(caseId)

  const [locale, setLocale] = useState<BankLetterLocale>('he')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const isClient = variant === 'client'
  const data = lettersQuery.data
  const letters = data?.letters ?? []
  const canManage = !isClient && Boolean(data?.canManage)
  const libraryItems = (libraryQuery.data ?? []).map((item) => ({ id: item.id, title: item.title }))

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      await createLetter.mutateAsync({ locale })
      setNotice('bankLetters.created')
    } catch (err) {
      setError(crmErrorKey(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      className={SECTION_CLASS}
      data-testid={isClient ? 'client-bank-letters' : 'crm-case-bank-letters'}
    >
      <h3 className="text-base font-semibold text-ink">{t('bankLetters.heading')}</h3>
      <p className="mt-1 max-w-3xl text-xs leading-relaxed text-ink-muted">
        {t(isClient ? 'bankLetters.clientHint' : 'bankLetters.hint')}
      </p>

      {lettersQuery.isPending && (
        <LoadingIndicator
          testId="bank-letters-loading"
          label={t('bankLetters.loading')}
          className="mt-4 w-full"
        />
      )}
      {lettersQuery.isError && (
        <p role="alert" className="mt-3 text-sm text-danger" data-testid="bank-letters-load-error">
          {t('bankLetters.loadError')}
        </p>
      )}
      {!lettersQuery.isPending && !lettersQuery.isError && letters.length === 0 && (
        <p className="mt-3 text-sm text-ink-muted" data-testid="bank-letters-empty">
          {t('bankLetters.empty')}
        </p>
      )}

      {canManage && (
        <form
          className="mt-4 flex flex-col gap-3 rounded-xl border border-line-soft bg-surface-soft p-4 sm:flex-row sm:items-end"
          onSubmit={onCreate}
          data-testid="bank-letter-create-form"
        >
          <label className="flex flex-col gap-1 text-sm text-ink sm:max-w-[220px]">
            <span>{t('bankLetters.localeLabel')}</span>
            <FlipSelect
              value={locale}
              onChange={(value) => setLocale(value as BankLetterLocale)}
              className={INPUT_CLASS}
              testId="bank-letter-locale"
            >
              <option value="he">{t('bankLetters.locales.he')}</option>
              <option value="en">{t('bankLetters.locales.en')}</option>
            </FlipSelect>
          </label>
          <button
            type="submit"
            disabled={busy}
            className={PRIMARY_BUTTON_CLASS}
            data-testid="bank-letter-create"
          >
            {t(busy ? 'bankLetters.creating' : 'bankLetters.create')}
          </button>
        </form>
      )}

      {error && <FieldError message={t(error)} testId="bank-letters-error" />}
      {notice && (
        <p role="status" className="mt-2 text-sm text-ink" data-testid="bank-letters-notice">
          {t(notice)}
        </p>
      )}

      {letters.length > 0 && (
        <ul className="mt-4 flex flex-col gap-3" data-testid="bank-letters-list">
          {letters.map((letter) => (
            <LetterCard
              key={letter.id}
              caseId={caseId}
              letter={letter}
              libraryItems={libraryItems}
              isClient={isClient}
            />
          ))}
        </ul>
      )}

      {!isClient && (
        <SubmissionLog
          caseId={caseId}
          approvedLetters={letters.filter((letter) => letter.status === 'approved')}
        />
      )}
    </section>
  )
}
