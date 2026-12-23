'use client'

import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldError } from '@/components/ui/FieldError'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { crmErrorKey } from './errors'
import {
  useCreateDocumentLibraryItem,
  useDeleteDocumentLibraryItem,
  useDocumentLibrary,
  useUpdateDocumentLibraryItem,
  type DocumentLibraryItem,
} from './documentsApi'

/**
 * Official document library: metadata and https links maintained by admins.
 * Every signed-in user can read the list; only admins see the editor. The
 * server enforces the admin role, https-only links and server-set review time.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink outline-none transition-colors hover:border-ink focus:border-ink'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const SECONDARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const PRIMARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const SECTION_CLASS = 'rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6'

export function DocumentLibraryPanel({ isAdmin }: { isAdmin: boolean }) {
  const { t } = useTranslation()
  const libraryQuery = useDocumentLibrary()
  const createItem = useCreateDocumentLibraryItem()
  const updateItem = useUpdateDocumentLibraryItem()
  const deleteItem = useDeleteDocumentLibraryItem()

  const [editingId, setEditingId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [publisher, setPublisher] = useState('')
  const [url, setUrl] = useState('')
  const [language, setLanguage] = useState<'he' | 'en'>('he')
  const [versionLabel, setVersionLabel] = useState('')
  const [effectiveDate, setEffectiveDate] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [rowError, setRowError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const items = libraryQuery.data ?? []

  function resetForm() {
    setEditingId(null)
    setTitle('')
    setPublisher('')
    setUrl('')
    setLanguage('he')
    setVersionLabel('')
    setEffectiveDate('')
    setFormError(null)
    setFormOpen(false)
  }

  function openCreate() {
    resetForm()
    setEditingId(null)
    setFormOpen(true)
  }

  function openEdit(item: DocumentLibraryItem) {
    setRowError(null)
    setNotice(null)
    setEditingId(item.id)
    setTitle(item.title)
    setPublisher(item.publisher)
    setUrl(item.url)
    setLanguage(item.language)
    setVersionLabel(item.versionLabel ?? '')
    setEffectiveDate(item.effectiveDate ?? '')
    setFormError(null)
    setFormOpen(true)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setNotice(null)
    const payload = {
      title: title.trim(),
      publisher: publisher.trim(),
      url: url.trim(),
      language,
      versionLabel: versionLabel.trim() ? versionLabel.trim() : null,
      effectiveDate: effectiveDate || null,
    }
    if (!payload.title || !payload.publisher || !payload.url) {
      setFormError('crm.errors.invalid')
      return
    }
    try {
      if (editingId) {
        await updateItem.mutateAsync({ id: editingId, ...payload })
      } else {
        await createItem.mutateAsync(payload)
      }
      setNotice('documents.library.saved')
      resetForm()
    } catch (error) {
      setFormError(crmErrorKey(error))
    }
  }

  async function onDelete(item: DocumentLibraryItem) {
    setRowError(null)
    setNotice(null)
    setBusyId(item.id)
    try {
      await deleteItem.mutateAsync(item.id)
      setNotice('documents.library.deleted')
      if (editingId === item.id) resetForm()
    } catch (error) {
      setRowError(crmErrorKey(error))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className={SECTION_CLASS} data-testid="document-library">
      <h3 className="text-base font-semibold text-ink">{t('documents.library.heading')}</h3>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        {t('documents.library.hint')}
      </p>

      {libraryQuery.isPending && (
        <LoadingIndicator
          testId="document-library-loading"
          label={t('documents.library.loading')}
          className="mt-4 w-full"
        />
      )}
      {libraryQuery.isError && (
        <p role="alert" className="mt-3 text-sm text-danger" data-testid="document-library-load-error">
          {t('documents.library.loadError')}
        </p>
      )}
      {!libraryQuery.isPending && !libraryQuery.isError && items.length === 0 && (
        <p className="mt-3 text-sm text-ink-muted" data-testid="document-library-empty">
          {t('documents.library.empty')}
        </p>
      )}

      {rowError && (
        <div className="mt-3">
          <FieldError message={t(rowError)} testId="document-library-row-error" />
        </div>
      )}
      {notice && (
        <p role="status" className="mt-3 text-sm text-ink" data-testid="document-library-notice">
          {t(notice)}
        </p>
      )}

      <ul className="mt-4 flex flex-col gap-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="rounded-xl border border-line-soft bg-surface-page p-3"
            data-testid="document-library-item"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-words text-sm font-semibold text-soft-blue underline underline-offset-2"
                  data-testid="document-library-link"
                >
                  {item.title}
                </a>
                <p className="mt-1 text-xs text-ink-muted" data-testid="document-library-meta">
                  <span>{item.publisher}</span>
                  {' ~ '}
                  <span>{t(`documents.library.languages.${item.language}`)}</span>
                  {item.versionLabel && (
                    <>
                      {' ~ '}
                      <span>
                        {t('documents.library.versionLabel')}: {item.versionLabel}
                      </span>
                    </>
                  )}
                  {item.effectiveDate && (
                    <>
                      {' ~ '}
                      <span>
                        {t('documents.library.effectiveDateLabel')}: {item.effectiveDate}
                      </span>
                    </>
                  )}
                </p>
              </div>
              {isAdmin && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    disabled={busyId === item.id}
                    className={SECONDARY_BUTTON_CLASS}
                    data-testid="document-library-edit"
                  >
                    {t('documents.library.edit')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDelete(item)}
                    disabled={busyId === item.id}
                    className={SECONDARY_BUTTON_CLASS}
                    data-testid="document-library-delete"
                  >
                    {busyId === item.id
                      ? t('documents.library.deleting')
                      : t('documents.library.delete')}
                  </button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>

      {isAdmin && (
        <div className="mt-5 border-t border-line-soft pt-4">
          {!formOpen ? (
            <button
              type="button"
              onClick={openCreate}
              className={PRIMARY_BUTTON_CLASS}
              data-testid="document-library-add-toggle"
            >
              {t('documents.library.add')}
            </button>
          ) : (
            <form
              onSubmit={onSubmit}
              className="flex flex-col gap-3"
              data-testid="document-library-form"
            >
              <h4 className="text-sm font-semibold text-ink">
                {t(
                  editingId
                    ? 'documents.library.editHeading'
                    : 'documents.library.addHeading',
                )}
              </h4>
              <label className="flex flex-col gap-1 text-sm text-ink-muted">
                <span>{t('documents.library.titleLabel')}</span>
                <input
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className={INPUT_CLASS}
                  data-testid="document-library-title-input"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm text-ink-muted">
                  <span>{t('documents.library.publisherLabel')}</span>
                  <input
                    type="text"
                    maxLength={120}
                    value={publisher}
                    onChange={(event) => setPublisher(event.target.value)}
                    className={INPUT_CLASS}
                    data-testid="document-library-publisher-input"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm text-ink-muted">
                  <span>{t('documents.library.languageLabel')}</span>
                  <FlipSelect
                    value={language}
                    onChange={(value) => setLanguage(value as 'he' | 'en')}
                    className={INPUT_CLASS}
                    testId="document-library-language-select"
                  >
                    <option value="he">{t('documents.library.languages.he')}</option>
                    <option value="en">{t('documents.library.languages.en')}</option>
                  </FlipSelect>
                </label>
              </div>
              <label className="flex flex-col gap-1 text-sm text-ink-muted">
                <span>{t('documents.library.urlLabel')}</span>
                <input
                  type="url"
                  maxLength={500}
                  dir="ltr"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder={t('documents.library.urlPlaceholder')}
                  className={INPUT_CLASS}
                  data-testid="document-library-url-input"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm text-ink-muted">
                  <span>{t('documents.library.versionLabel')}</span>
                  <input
                    type="text"
                    maxLength={60}
                    value={versionLabel}
                    onChange={(event) => setVersionLabel(event.target.value)}
                    placeholder={t('documents.library.versionPlaceholder')}
                    className={INPUT_CLASS}
                    data-testid="document-library-version-input"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm text-ink-muted">
                  <span>{t('documents.library.effectiveDateLabel')}</span>
                  <input
                    type="date"
                    value={effectiveDate}
                    onChange={(event) => setEffectiveDate(event.target.value)}
                    className={INPUT_CLASS}
                    dir="ltr"
                    data-testid="document-library-effective-input"
                  />
                </label>
              </div>
              {formError && (
                <FieldError message={t(formError)} testId="document-library-form-error" />
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={createItem.isPending || updateItem.isPending}
                  aria-busy={createItem.isPending || updateItem.isPending}
                  className={PRIMARY_BUTTON_CLASS}
                  data-testid="document-library-submit"
                >
                  {createItem.isPending || updateItem.isPending
                    ? t('documents.library.saving')
                    : t('documents.library.save')}
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className={SECONDARY_BUTTON_CLASS}
                  data-testid="document-library-cancel"
                >
                  {t('documents.library.cancel')}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  )
}
