'use client'

import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldError } from '@/components/ui/FieldError'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { crmErrorKey } from './errors'
import {
  useCaseChecklist,
  useCreateChecklistItem,
  useDeleteCaseDocumentFile,
  useDeleteChecklistItem,
  useUpdateChecklistItem,
  useUploadCaseDocument,
  type CaseDocumentFile,
  type ChecklistItem,
  type DocumentType,
} from './documentsApi'

/**
 * Private document checklist for one advisor case. The server recomputes case
 * access on every request and validates transitions, file bytes and caps; this
 * view renders what the API returns. Clients see the same panel without review
 * controls on their own case, including after a share is revoked.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink outline-none transition-colors hover:border-ink focus:border-ink'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const SECONDARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const PRIMARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const SECTION_CLASS = 'rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6'

const DOC_TYPES: DocumentType[] = [
  'identity',
  'payslip',
  'bank_statement',
  'tax_assessment',
  'property_contract',
  'mortgage_statement',
  'other',
]

const STATUS_KEY: Record<string, string> = {
  requested: 'documents.statuses.requested',
  received: 'documents.statuses.received',
  needs_correction: 'documents.statuses.needs_correction',
  verified: 'documents.statuses.verified',
  cancelled: 'documents.statuses.cancelled',
}

const UPLOADABLE = new Set(['requested', 'received', 'needs_correction'])

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function CaseDocumentsPanel({
  caseId,
  variant = 'advisor',
}: {
  caseId: string
  variant?: 'advisor' | 'client'
}) {
  const { t } = useTranslation()
  const checklistQuery = useCaseChecklist(caseId)
  const createItem = useCreateChecklistItem(caseId)
  const updateItem = useUpdateChecklistItem(caseId)
  const deleteItem = useDeleteChecklistItem(caseId)
  const uploadDocument = useUploadCaseDocument(caseId)
  const deleteFile = useDeleteCaseDocumentFile(caseId)

  const [formOpen, setFormOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [docType, setDocType] = useState<DocumentType>('payslip')
  const [required, setRequired] = useState(true)
  const [dueDate, setDueDate] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [rowError, setRowError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [noteEditingId, setNoteEditingId] = useState<string | null>(null)
  const [noteDraft, setNoteDraft] = useState('')
  const [uploadingId, setUploadingId] = useState<string | null>(null)

  const data = checklistQuery.data
  const items = data?.items ?? []
  const canManage = Boolean(data?.canManage)
  const canUpload = Boolean(data?.canUpload)
  const isClient = variant === 'client'

  function resetForm() {
    setTitle('')
    setDocType('payslip')
    setRequired(true)
    setDueDate('')
    setFormError(null)
    setFormOpen(false)
  }

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setNotice(null)
    const trimmed = title.trim()
    if (!trimmed) {
      setFormError('crm.errors.invalid')
      return
    }
    try {
      await createItem.mutateAsync({
        title: trimmed,
        docType,
        required,
        dueDate: dueDate || null,
      })
      setNotice('documents.requestedNotice')
      resetForm()
    } catch (error) {
      setFormError(crmErrorKey(error))
    }
  }

  async function onStatus(
    item: ChecklistItem,
    status: 'requested' | 'verified' | 'cancelled',
  ) {
    setRowError(null)
    setNotice(null)
    setBusyId(item.id)
    try {
      await updateItem.mutateAsync({ id: item.id, status })
      setNotice('documents.saved')
    } catch (error) {
      setRowError(crmErrorKey(error))
    } finally {
      setBusyId(null)
    }
  }

  async function onSaveCorrection(item: ChecklistItem) {
    setRowError(null)
    setNotice(null)
    setBusyId(item.id)
    try {
      await updateItem.mutateAsync({
        id: item.id,
        status: 'needs_correction',
        note: noteDraft.trim() ? noteDraft.trim() : null,
      })
      setNotice('documents.saved')
      setNoteEditingId(null)
      setNoteDraft('')
    } catch (error) {
      setRowError(crmErrorKey(error))
    } finally {
      setBusyId(null)
    }
  }

  async function onDelete(item: ChecklistItem) {
    setRowError(null)
    setNotice(null)
    setBusyId(item.id)
    try {
      await deleteItem.mutateAsync(item.id)
      setNotice('documents.saved')
      if (noteEditingId === item.id) {
        setNoteEditingId(null)
        setNoteDraft('')
      }
    } catch (error) {
      setRowError(crmErrorKey(error))
    } finally {
      setBusyId(null)
    }
  }

  async function onUpload(item: ChecklistItem | null, event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    setRowError(null)
    setNotice(null)
    setUploadingId(item?.id ?? 'general')
    try {
      await uploadDocument.mutateAsync({
        file,
        checklistItemId: item?.id ?? null,
      })
      setNotice('documents.saved')
    } catch (error) {
      setRowError(crmErrorKey(error))
    } finally {
      setUploadingId(null)
      input.value = ''
    }
  }

  async function onDeleteFile(file: CaseDocumentFile) {
    setRowError(null)
    setNotice(null)
    setUploadingId(file.id)
    try {
      await deleteFile.mutateAsync(file.id)
      setNotice('documents.fileDeleted')
    } catch (error) {
      setRowError(crmErrorKey(error))
    } finally {
      setUploadingId(null)
    }
  }

  function renderFiles(files: CaseDocumentFile[]) {
    if (files.length === 0) {
      return (
        <p className="mt-2 text-xs text-ink-muted" data-testid="case-document-files-empty">
          {t('documents.filesEmpty')}
        </p>
      )
    }
    return (
      <ul className="mt-2 flex flex-col gap-1.5" data-testid="case-document-files">
        {files.map((file) => (
          <li
            key={file.id}
            className="flex flex-col gap-2 rounded-lg border border-line-soft bg-surface-card px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
            data-testid="case-document-file"
          >
            <div className="min-w-0">
              <p className="break-words text-sm text-ink" data-testid="case-document-filename">
                {file.filename}
              </p>
              <p className="text-xs text-ink-muted">{formatFileSize(file.size)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={`/api/case-documents/${encodeURIComponent(file.id)}`}
                className={SECONDARY_BUTTON_CLASS}
                data-testid="case-document-download"
              >
                {t('documents.download')}
              </a>
              {file.canDelete && (
                <button
                  type="button"
                  onClick={() => void onDeleteFile(file)}
                  disabled={uploadingId === file.id}
                  className={SECONDARY_BUTTON_CLASS}
                  data-testid="case-document-file-delete"
                >
                  {t('documents.deleteFile')}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section className={SECTION_CLASS} data-testid="crm-case-documents">
      <h3 className="text-base font-semibold text-ink">{t('documents.caseHeading')}</h3>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        {t(isClient ? 'documents.caseClientHint' : 'documents.caseHint')}
      </p>

      {checklistQuery.isPending && (
        <LoadingIndicator
          testId="case-documents-loading"
          label={t('documents.loading')}
          className="mt-4 w-full"
        />
      )}
      {checklistQuery.isError && (
        <p role="alert" className="mt-3 text-sm text-danger" data-testid="case-documents-load-error">
          {t('documents.loadError')}
        </p>
      )}
      {!checklistQuery.isPending && !checklistQuery.isError && items.length === 0 && (
        <p className="mt-3 text-sm text-ink-muted" data-testid="case-documents-empty">
          {t('documents.empty')}
        </p>
      )}

      {rowError && (
        <div className="mt-3">
          <FieldError message={t(rowError)} testId="case-document-row-error" />
        </div>
      )}
      {notice && (
        <p role="status" className="mt-3 text-sm text-ink" data-testid="case-document-notice">
          {t(notice)}
        </p>
      )}

      <ul className="mt-4 flex flex-col gap-3">
        {items.map((item) => {
          const busy = busyId === item.id
          return (
            <li
              key={item.id}
              className="rounded-xl border border-line-soft bg-surface-page p-3"
              data-testid="case-document-item"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p
                    className="text-sm font-semibold text-ink"
                    data-testid="case-document-title"
                  >
                    {item.title}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span>{t(`documents.docTypes.${item.docType}`)}</span>
                    {' ~ '}
                    <span
                      className="rounded-full border border-line-soft bg-surface-card px-2 py-0.5 text-ink"
                      data-testid="case-document-status"
                    >
                      {t(STATUS_KEY[item.status] ?? 'documents.statuses.requested')}
                    </span>
                    {' ~ '}
                    <span>
                      {t(item.required ? 'documents.requiredTag' : 'documents.optionalTag')}
                    </span>
                    {' ~ '}
                    <span>
                      {item.dueDate
                        ? t('documents.dueValue', { date: item.dueDate })
                        : t('documents.noDue')}
                    </span>
                  </p>
                  {item.note && (
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-ink">
                      <span className="text-ink-muted">{t('documents.noteLabel')}: </span>
                      {item.note}
                    </p>
                  )}
                </div>
              </div>

              {item.canManage && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.status !== 'verified' && item.status !== 'cancelled' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setRowError(null)
                          setNotice(null)
                          setNoteEditingId(item.id)
                          setNoteDraft(item.note ?? '')
                        }}
                        disabled={busy}
                        className={SECONDARY_BUTTON_CLASS}
                        data-testid="case-document-needs-correction"
                      >
                        {t('documents.reviewNeedsCorrection')}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onStatus(item, 'verified')}
                        disabled={busy}
                        className={SECONDARY_BUTTON_CLASS}
                        data-testid="case-document-verify"
                      >
                        {t('documents.reviewVerified')}
                      </button>
                    </>
                  )}
                  {UPLOADABLE.has(item.status) && item.status !== 'requested' && (
                    <button
                      type="button"
                      onClick={() => void onStatus(item, 'requested')}
                      disabled={busy}
                      className={SECONDARY_BUTTON_CLASS}
                      data-testid="case-document-reopen"
                    >
                      {t('documents.reviewReopen')}
                    </button>
                  )}
                  {item.status !== 'verified' && item.status !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => void onStatus(item, 'cancelled')}
                      disabled={busy}
                      className={SECONDARY_BUTTON_CLASS}
                      data-testid="case-document-cancel"
                    >
                      {t('documents.reviewCancel')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onDelete(item)}
                    disabled={busy}
                    className={SECONDARY_BUTTON_CLASS}
                    data-testid="case-document-delete"
                  >
                    {busy ? t('documents.deleting') : t('documents.deleteItem')}
                  </button>
                </div>
              )}

              {item.canManage && noteEditingId === item.id && (
                <div
                  className="mt-3 flex flex-col gap-2 border-t border-line-soft pt-3"
                  data-testid="case-document-correction-form"
                >
                  <label className="flex flex-col gap-1 text-sm text-ink-muted">
                    <span>{t('documents.noteLabel')}</span>
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={noteDraft}
                      onChange={(event) => setNoteDraft(event.target.value)}
                      placeholder={t('documents.notePlaceholder')}
                      className={`${INPUT_CLASS} resize-y`}
                      data-testid="case-document-note-input"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void onSaveCorrection(item)}
                      disabled={busy}
                      className={PRIMARY_BUTTON_CLASS}
                      data-testid="case-document-correction-save"
                    >
                      {busy ? t('documents.saving') : t('documents.save')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNoteEditingId(null)
                        setNoteDraft('')
                      }}
                      disabled={busy}
                      className={SECONDARY_BUTTON_CLASS}
                      data-testid="case-document-correction-cancel"
                    >
                      {t('documents.cancel')}
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-3 border-t border-line-soft pt-3">
                <p className="text-xs font-medium text-ink-muted">
                  {t('documents.filesHeading')}
                </p>
                {renderFiles(item.files)}
                {canUpload && UPLOADABLE.has(item.status) && (
                  <label className="mt-2 flex flex-col gap-1 text-sm text-ink-muted">
                    <span>{t('documents.uploadLabel')}</span>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                      disabled={uploadingId === item.id}
                      onChange={(event) => void onUpload(item, event)}
                      className="text-sm text-ink"
                      data-testid="case-document-upload-input"
                    />
                    <span className="text-xs text-ink-muted">
                      {uploadingId === item.id
                        ? t('documents.uploading')
                        : t('documents.uploadHint')}
                    </span>
                  </label>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      {data && (data.generalFiles.length > 0 || canUpload) && (
        <div className="mt-5 border-t border-line-soft pt-4" data-testid="case-document-general">
          <p className="text-xs font-medium text-ink-muted">{t('documents.filesHeading')}</p>
          {renderFiles(data.generalFiles)}
          {canUpload && (
            <label className="mt-2 flex flex-col gap-1 text-sm text-ink-muted">
              <span>{t('documents.uploadLabel')}</span>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                disabled={uploadingId === 'general'}
                onChange={(event) => void onUpload(null, event)}
                className="text-sm text-ink"
                data-testid="case-document-general-upload"
              />
              <span className="text-xs text-ink-muted">{t('documents.uploadHint')}</span>
            </label>
          )}
        </div>
      )}

      {canManage && (
        <div className="mt-5 border-t border-line-soft pt-4">
          {!formOpen ? (
            <button
              type="button"
              onClick={() => {
                resetForm()
                setFormOpen(true)
              }}
              className={PRIMARY_BUTTON_CLASS}
              data-testid="case-document-add-toggle"
            >
              {t('documents.addHeading')}
            </button>
          ) : (
            <form
              onSubmit={onCreate}
              className="flex flex-col gap-3"
              data-testid="case-document-form"
            >
              <h4 className="text-sm font-semibold text-ink">{t('documents.addHeading')}</h4>
              <label className="flex flex-col gap-1 text-sm text-ink-muted">
                <span>{t('documents.titleLabel')}</span>
                <input
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={t('documents.titlePlaceholder')}
                  className={INPUT_CLASS}
                  data-testid="case-document-title-input"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm text-ink-muted">
                  <span>{t('documents.docTypeLabel')}</span>
                  <FlipSelect
                    value={docType}
                    onChange={(value) => setDocType(value as DocumentType)}
                    className={INPUT_CLASS}
                    testId="case-document-type-select"
                  >
                    {DOC_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {t(`documents.docTypes.${type}`)}
                      </option>
                    ))}
                  </FlipSelect>
                </label>
                <label className="flex flex-col gap-1 text-sm text-ink-muted">
                  <span>{t('documents.dueDateLabel')}</span>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                    className={INPUT_CLASS}
                    dir="ltr"
                    data-testid="case-document-due-input"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={required}
                  onChange={(event) => setRequired(event.target.checked)}
                  data-testid="case-document-required-input"
                />
                <span>{t('documents.requiredLabel')}</span>
              </label>
              {formError && (
                <FieldError message={t(formError)} testId="case-document-form-error" />
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={createItem.isPending}
                  aria-busy={createItem.isPending}
                  className={PRIMARY_BUTTON_CLASS}
                  data-testid="case-document-submit"
                >
                  {createItem.isPending ? t('documents.adding') : t('documents.addSubmit')}
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className={SECONDARY_BUTTON_CLASS}
                  data-testid="case-document-cancel"
                >
                  {t('documents.cancel')}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  )
}
