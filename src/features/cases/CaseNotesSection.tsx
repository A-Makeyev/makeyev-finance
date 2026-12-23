'use client'

import { useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FaEdit, FaRegTrashAlt } from 'react-icons/fa'
import { AppModal } from '@/components/ui/AppModal'
import { FieldError } from '@/components/ui/FieldError'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { PendingContent } from '@/components/ui/PendingContent'
import {
  useAddCaseNote,
  useCaseNotes,
  useDeleteCaseNote,
  useUpdateCaseNote,
  type CaseNote,
} from './api'

/**
 * Dated case notes for one saved mix. Notes are appended to a case log, edited
 * in place and deleted after a confirmation modal. Every action goes through
 * the owner-scoped API; the component never sends a user id.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink outline-none transition-colors hover:border-ink focus:border-ink'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const SECONDARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const PRIMARY_BUTTON_CLASS = `relative inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

export function CaseNotesSection({ mixId }: { mixId: string }) {
  const { t, i18n } = useTranslation()
  const { data, isPending, isError } = useCaseNotes(mixId, true)
  const addNote = useAddCaseNote(mixId)
  const updateNote = useUpdateCaseNote(mixId)
  const deleteNote = useDeleteCaseNote(mixId)

  const [draft, setDraft] = useState('')
  const [addError, setAddError] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const [editError, setEditError] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<CaseNote | null>(null)
  const [deleteError, setDeleteError] = useState(false)

  const notes = data ?? []

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    [i18n.language],
  )

  async function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = draft.trim()
    if (!body) return
    setAddError(false)
    try {
      await addNote.mutateAsync(body)
      setDraft('')
    } catch {
      setAddError(true)
    }
  }

  function startEdit(note: CaseNote) {
    setEditingId(note.id)
    setEditDraft(note.body)
    setEditError(false)
  }

  function cancelEdit() {
    setEditingId(null)
    setEditDraft('')
    setEditError(false)
  }

  async function onSaveEdit(note: CaseNote) {
    const body = editDraft.trim()
    if (!body) return
    setEditError(false)
    try {
      await updateNote.mutateAsync({ id: note.id, body })
      cancelEdit()
    } catch {
      setEditError(true)
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return
    setDeleteError(false)
    try {
      await deleteNote.mutateAsync(pendingDelete.id)
      setPendingDelete(null)
    } catch {
      setDeleteError(true)
    }
  }

  return (
    <section
      className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
      data-testid="case-notes"
    >
      <h2 className="text-lg font-semibold text-ink">{t('caseWorkspace.notesHeading')}</h2>
      <p className="mt-1 text-xs text-ink-muted">{t('caseWorkspace.notesHint')}</p>

      <form onSubmit={onAdd} className="mt-4 flex flex-col gap-2">
        <label className="flex flex-col gap-1 text-sm text-ink-muted">
          <span>{t('caseWorkspace.noteAdd')}</span>
          <textarea
            rows={3}
            maxLength={2000}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t('caseWorkspace.notePlaceholder')}
            className={`${INPUT_CLASS} resize-y`}
            data-testid="case-note-input"
          />
        </label>
        {addError && <FieldError message={t('caseWorkspace.noteAddError')} testId="case-note-add-error" />}
        <div className="flex justify-start">
          <button
            type="submit"
            disabled={!draft.trim() || addNote.isPending}
            aria-busy={addNote.isPending}
            aria-label={addNote.isPending ? t('caseWorkspace.noteAdding') : undefined}
            data-testid="case-note-add"
            className={PRIMARY_BUTTON_CLASS}
          >
            <PendingContent pending={addNote.isPending}>
              {t(addNote.isPending ? 'caseWorkspace.noteAdding' : 'caseWorkspace.noteAdd')}
            </PendingContent>
          </button>
        </div>
      </form>

      <div className="mt-5 border-t border-line-soft pt-4">
        {isPending && (
          <LoadingIndicator
            testId="case-notes-loading"
            label={t('caseWorkspace.notesLoading')}
            className="w-full"
          />
        )}

        {isError && (
          <p role="alert" data-testid="case-notes-error" className="text-sm text-danger">
            {t('caseWorkspace.notesLoadError')}
          </p>
        )}

        {!isPending && !isError && notes.length === 0 && (
          <p className="text-sm text-ink-muted" data-testid="case-notes-empty">
            {t('caseWorkspace.notesEmpty')}
          </p>
        )}

        <ul className="flex flex-col gap-3" data-testid="case-notes-list">
          {notes.map((note) => {
            const editing = editingId === note.id
            const edited = note.updatedAt !== note.createdAt
            return (
              <li
                key={note.id}
                className="rounded-xl border border-line-soft bg-surface-page p-4"
                data-testid="case-note"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <time dateTime={note.createdAt} data-testid="case-note-date">
                      {dateFormatter.format(new Date(note.createdAt))}
                    </time>
                    {edited && (
                      <span data-testid="case-note-edited">{t('caseWorkspace.noteEdited')}</span>
                    )}
                    {note.canEdit === false && (
                      <span data-testid="case-note-from-advisor">
                        {t('caseWorkspace.noteFromAdvisor')}
                      </span>
                    )}
                  </div>
                  {!editing && note.canEdit !== false && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(note)}
                        data-testid="case-note-edit"
                        className={`${SECONDARY_BUTTON_CLASS} !px-2.5 !py-1.5 !text-xs`}
                      >
                        <FaEdit aria-hidden="true" />
                        {t('caseWorkspace.noteEdit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(false)
                          setPendingDelete(note)
                        }}
                        data-testid="case-note-delete"
                        className={`${SECONDARY_BUTTON_CLASS} !px-2.5 !py-1.5 !text-xs`}
                      >
                        <FaRegTrashAlt aria-hidden="true" />
                        {t('caseWorkspace.noteDelete')}
                      </button>
                    </div>
                  )}
                </div>

                {editing ? (
                  <div className="mt-3 flex flex-col gap-2">
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={editDraft}
                      onChange={(event) => setEditDraft(event.target.value)}
                      aria-label={t('caseWorkspace.noteEdit')}
                      className={`${INPUT_CLASS} resize-y`}
                      data-testid="case-note-edit-input"
                    />
                    {editError && (
                      <FieldError
                        message={t('caseWorkspace.noteEditError')}
                        testId="case-note-edit-error"
                      />
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={!editDraft.trim() || updateNote.isPending}
                        aria-busy={updateNote.isPending}
                        aria-label={updateNote.isPending ? t('caseWorkspace.noteSaving') : undefined}
                        onClick={() => onSaveEdit(note)}
                        data-testid="case-note-save"
                        className={PRIMARY_BUTTON_CLASS}
                      >
                        <PendingContent pending={updateNote.isPending}>
                          {t(updateNote.isPending ? 'caseWorkspace.noteSaving' : 'caseWorkspace.noteSave')}
                        </PendingContent>
                      </button>
                      <button
                        type="button"
                        onClick={cancelEdit}
                        data-testid="case-note-cancel"
                        className={SECONDARY_BUTTON_CLASS}
                      >
                        {t('caseWorkspace.noteCancel')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p
                    className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink"
                    data-testid="case-note-body"
                  >
                    {note.body}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      </div>

      <AppModal
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null)
        }}
        testId="delete-case-note-modal"
        dir={i18n.dir()}
        tone="red"
        contentClassName="max-w-[420px]"
      >
        <div className="p-6">
          <h3 className="mb-3 text-[20px] font-bold leading-tight text-ink">
            {t('caseWorkspace.noteDeleteTitle')}
          </h3>
          <p className="text-[15px] leading-relaxed text-ink">{t('caseWorkspace.noteDeleteBody')}</p>
          {deleteError && (
            <FieldError message={t('caseWorkspace.noteDeleteError')} testId="case-note-delete-error" />
          )}
          <div className="mt-6 modal-actions modal-actions-reversed flex-wrap">
            <button
              type="button"
              data-testid="case-note-delete-cancel"
              onClick={() => setPendingDelete(null)}
              className="rounded-[5px] border border-line-strong px-5 py-2 text-[15px] font-medium text-ink-muted transition-colors hover:text-ink"
            >
              {t('caseWorkspace.noteDeleteCancel')}
            </button>
            <button
              type="button"
              data-testid="case-note-delete-confirm"
              disabled={deleteNote.isPending}
              aria-busy={deleteNote.isPending}
              aria-label={deleteNote.isPending ? t('caseWorkspace.noteDeleteConfirm') : undefined}
              onClick={confirmDelete}
              className="relative inline-flex items-center justify-center gap-2 rounded-[5px] bg-soft-red px-5 py-2 text-[15px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <PendingContent pending={deleteNote.isPending} spinnerTestId="case-note-delete-spinner">
                {t('caseWorkspace.noteDeleteConfirm')}
              </PendingContent>
            </button>
          </div>
        </div>
      </AppModal>
    </section>
  )
}
