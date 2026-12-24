'use client'

import { useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { AppModal } from '@/components/ui/AppModal'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { DateField } from '@/components/ui/DateField'
import { FieldError } from '@/components/ui/FieldError'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { PendingContent } from '@/components/ui/PendingContent'
import { formatCurrency, formatRatePercent } from '@/lib/format'
import { formatDateOnly } from '@/lib/rateValidity'
import { buildDashboard } from './dashboard'
import { FinancialDashboard } from './FinancialDashboard'
import {
  useDeleteFinancialProfile,
  useFinancialProfile,
  useSaveFinancialProfile,
} from './api'
import {
  SECTION_FIELDS,
  countProfileEntries,
  draftToEntry,
  emptyEntryDraft,
  entryToDraft,
  toProfilePayload,
  withSection,
  type AnySectionEntry,
  type EntryDraft,
  type FieldDef,
} from './profileForm'
import {
  PROFILE_SECTION_KEYS,
  type FinancialProfilePayload,
  type ProfileEntry,
  type ProfileSectionKey,
} from './types'

/**
 * The signed-in user's manual financial profile on /profile: mortgages, other
 * loans, pension/retirement balances, insurance, property values and household
 * income. Every saved record is manual entry, the UI says so next to each
 * record, and unknown values stay "not entered" instead of zero.
 *
 * All reads and writes go through /api/financial-profile, which derives the
 * owner from the session and re-validates every value on the server. Each
 * change sends the whole profile (the server owns one document per user), so
 * this component always builds the next payload from the latest loaded copy.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-sm text-ink placeholder:text-ink-muted outline-none transition-colors hover:border-ink focus:border-ink'
const PRIMARY_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-surface-page transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50'
const SECONDARY_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-lg border border-line-strong bg-surface-raised px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-50'
const DANGER_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-lg border border-line-soft bg-surface-card px-3 py-1.5 text-sm font-semibold text-danger transition-colors hover:border-danger disabled:cursor-not-allowed disabled:opacity-50'
const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

function newEntryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // Fallback for a browser without randomUUID: still a UUID v4 shape.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16)
    const digit = char === 'x' ? value : (value & 0x3) | 0x8
    return digit.toString(16)
  })
}

/** Empty payload for an account whose first entry is about to be saved. */
function emptyProfilePayload(): FinancialProfilePayload {
  return {
    mortgages: [],
    otherLoans: [],
    pensions: [],
    insurances: [],
    properties: [],
    incomes: [],
  }
}

function displayValue(field: FieldDef, value: unknown, t: TFunction, locale: string): string {
  if (field.kind === 'money' && typeof value === 'number') return formatCurrency(value)
  if (field.kind === 'percent' && typeof value === 'number') return `${formatRatePercent(value)}%`
  if (field.kind === 'date' && typeof value === 'string') return formatDateOnly(value, locale)
  if (field.kind === 'boolean') {
    return t(value === true ? 'financialProfile.reminderOn' : 'financialProfile.reminderOff')
  }
  if (field.kind === 'select' && typeof value === 'string') {
    const namespace =
      field.key === 'policyType' ? 'financialProfile.policyTypes' : 'calculator.trackTypes'
    const key = `${namespace}.${value}`
    const label = t(key)
    return label === key ? value : label
  }
  return String(value)
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: FieldDef
  value: string
  onChange: (value: string) => void
}) {
  const { t } = useTranslation()
  const id = `finance-field-${field.key}`
  const label = t(`financialProfile.fields.${field.key}`)
  if (field.kind === 'boolean') {
    return (
      <label
        htmlFor={id}
        className="flex items-start gap-2 rounded-lg border border-line-soft bg-surface-soft p-3 text-sm text-ink"
      >
        <input
          id={id}
          type="checkbox"
          checked={value === 'true'}
          onChange={(event) => onChange(event.target.checked ? 'true' : 'false')}
          className="mt-0.5 h-4 w-4 shrink-0 accent-soft-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card"
          data-testid={id}
        />
        <span className="min-w-0">
          <span className="block text-xs font-medium text-ink">{label}</span>
          {(field.key === 'renewalReminder' || field.key === 'resetReminder') && (
            <span className="mt-0.5 block text-xs leading-relaxed text-ink-muted">
              {t(
                field.key === 'renewalReminder'
                  ? 'financialProfile.fields.renewalReminderHint'
                  : 'financialProfile.fields.resetReminderHint',
              )}
            </span>
          )}
        </span>
      </label>
    )
  }
  const selectNamespace =
    field.key === 'policyType' ? 'financialProfile.policyTypes' : 'calculator.trackTypes'
  return (
    <label className="block text-xs font-medium text-ink-muted" htmlFor={id}>
      <span className="mb-1 flex flex-wrap items-center gap-1">
        <span>{label}</span>
        {!field.required && (
          <span className="font-normal text-ink-muted">({t('financialProfile.optional')})</span>
        )}
      </span>
      {field.kind === 'date' ? (
        <span className="input-wrap">
          <DateField
            id={id}
            value={value}
            onChange={onChange}
            placeholder={t('financialProfile.dateFormat')}
            testId={id}
          />
        </span>
      ) : field.kind === 'select' ? (
        <FlipSelect
          value={value}
          onChange={onChange}
          selectId={id}
          testId={id}
          className={INPUT_CLASS}
        >
          {!field.required && (
            <option value="">{t('financialProfile.notEntered')}</option>
          )}
          {(field.options ?? []).map((option) => (
            <option key={option} value={option}>
              {t(`${selectNamespace}.${option}`)}
            </option>
          ))}
        </FlipSelect>
      ) : (
        <input
          id={id}
          type="text"
          inputMode={field.kind === 'text' ? undefined : 'decimal'}
          dir={field.kind === 'text' ? undefined : 'ltr'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={field.kind === 'text' ? 60 : 16}
          required={field.required}
          placeholder={
            field.key === 'label' ? t('financialProfile.fields.labelPlaceholder') : undefined
          }
          className={INPUT_CLASS}
          data-testid={id}
        />
      )}
    </label>
  )
}

interface EditorState {
  section: ProfileSectionKey
  entryId: string | null
  draft: EntryDraft
}

function EntryForm({
  editor,
  pending,
  error,
  onChangeDraft,
  onCancel,
  onSubmit,
}: {
  editor: EditorState
  pending: boolean
  error: string | null
  onChangeDraft: (draft: EntryDraft) => void
  onCancel: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const { t } = useTranslation()
  const { section, draft, entryId } = editor
  const title = entryId
    ? t('financialProfile.editTitle')
    : t(`financialProfile.sections.${section}.addTitle`)

  return (
    <form onSubmit={onSubmit} className="p-6" noValidate>
      <h3 className="mb-4 pe-10 text-lg font-bold text-ink">{title}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {SECTION_FIELDS[section].map((field) => (
          <FieldInput
            key={field.key}
            field={field}
            value={draft.values[field.key] ?? ''}
            onChange={(value) =>
              onChangeDraft({ ...draft, values: { ...draft.values, [field.key]: value } })
            }
          />
        ))}
      </div>

      <fieldset className="mt-4 rounded-xl border border-line-soft bg-surface-soft p-3">
        <legend className="px-1 text-xs font-semibold text-ink">
          {t('financialProfile.sourceHeading')}
        </legend>
        <p className="mb-3 text-xs leading-relaxed text-ink-muted">
          {t('financialProfile.sourceStampedNote')}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <FieldInput
            field={{ key: 'asOfDate', kind: 'date' }}
            value={draft.asOfDate}
            onChange={(value) => onChangeDraft({ ...draft, asOfDate: value })}
          />
          <FieldInput
            field={{ key: 'lastVerifiedAt', kind: 'date' }}
            value={draft.lastVerifiedAt}
            onChange={(value) => onChangeDraft({ ...draft, lastVerifiedAt: value })}
          />
        </div>
      </fieldset>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className={`${PRIMARY_BUTTON_CLASS} relative ${FOCUS_RING}`}
          data-testid="finance-entry-save"
        >
          <PendingContent pending={pending}>
            {pending ? t('financialProfile.saving') : t('financialProfile.save')}
          </PendingContent>
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className={`${SECONDARY_BUTTON_CLASS} ${FOCUS_RING}`}
          data-testid="finance-entry-cancel"
        >
          {t('financialProfile.cancel')}
        </button>
      </div>
      {error && (
        <div className="mt-3">
          <FieldError message={error} testId="finance-entry-error" />
        </div>
      )}
    </form>
  )
}

function EntryCard({
  section,
  entry,
  busy,
  onEdit,
  onDelete,
}: {
  section: ProfileSectionKey
  entry: ProfileEntry
  busy: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const { t, i18n } = useTranslation()
  const record = entry as unknown as Record<string, unknown>
  const pairs = SECTION_FIELDS[section]
    .filter((field) => field.key !== 'label' && record[field.key] != null)
    .map((field) => [field, record[field.key]] as const)

  return (
    <article
      id={`finance-entry-${entry.id}`}
      className="flex h-full scroll-mt-28 flex-col rounded-xl border border-line-soft bg-surface-raised p-3"
      data-testid={`finance-entry-${entry.id}`}
    >
      <p className="break-words text-sm font-semibold text-ink">{entry.label}</p>
      {pairs.length > 0 && (
        <dl className="mt-2 flex flex-col gap-1 text-sm leading-5 text-ink-muted">
          {pairs.map(([field, value]) => (
            <div key={field.key} className="flex gap-1">
              <dt className="shrink-0 font-medium text-ink">
                {t(`financialProfile.fields.${field.key}`)}:
              </dt>
              <dd className="min-w-0 break-words">
                {displayValue(field, value, t, i18n.language)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p
        className="mt-2 text-xs leading-relaxed text-ink-muted"
        data-testid="finance-entry-provenance"
      >
        {t('financialProfile.source')}: {t(`financialProfile.sourceKinds.${entry.provenance.source}`)}
        {' ~ '}
        {t('financialProfile.asOf')}:{' '}
        {entry.provenance.asOfDate
          ? formatDateOnly(entry.provenance.asOfDate, i18n.language)
          : t('financialProfile.notEntered')}
        {' ~ '}
        {t('financialProfile.lastVerified')}:{' '}
        {entry.provenance.lastVerifiedAt
          ? formatDateOnly(entry.provenance.lastVerifiedAt, i18n.language)
          : t('financialProfile.notEntered')}
      </p>
      <div className="mt-auto flex flex-wrap gap-2 pt-3">
        <button
          type="button"
          onClick={onEdit}
          disabled={busy}
          className={`${SECONDARY_BUTTON_CLASS} ${FOCUS_RING}`}
          data-testid={`finance-edit-${entry.id}`}
        >
          {t('financialProfile.edit')}
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={busy}
          className={`${DANGER_BUTTON_CLASS} ${FOCUS_RING}`}
          data-testid={`finance-delete-${entry.id}`}
        >
          {t('financialProfile.delete')}
        </button>
      </div>
    </article>
  )
}

export function FinancialProfileSection() {
  const { t, i18n } = useTranslation()
  const { data: profile = null, isPending, isError } = useFinancialProfile(true)
  const saveMutation = useSaveFinancialProfile()
  const deleteMutation = useDeleteFinancialProfile()

  const [editor, setEditor] = useState<EditorState | null>(null)
  const [editorError, setEditorError] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<{
    section: ProfileSectionKey
    entryId: string
  } | null>(null)
  const [deleteProfileOpen, setDeleteProfileOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const busy = saveMutation.isPending || deleteMutation.isPending
  const hasEntries = profile !== null && countProfileEntries(profile) > 0
  // Recomputed when the saved profile changes. Only rendered after the client
  // fetched the profile, so "today" never differs between server and client.
  const dashboard = useMemo(
    () => (profile && hasEntries ? buildDashboard(profile, new Date()) : null),
    [profile, hasEntries],
  )

  function openAdd(section: ProfileSectionKey) {
    setEditor({ section, entryId: null, draft: emptyEntryDraft(section) })
    setEditorError(null)
  }

  function openEdit(section: ProfileSectionKey, entry: ProfileEntry) {
    setEditor({ section, entryId: entry.id, draft: entryToDraft(section, entry) })
    setEditorError(null)
  }

  function currentPayload(): FinancialProfilePayload {
    return profile ? toProfilePayload(profile) : emptyProfilePayload()
  }

  async function persistSection(section: ProfileSectionKey, entries: AnySectionEntry[]) {
    await saveMutation.mutateAsync(withSection(currentPayload(), section, entries))
  }

  async function submitEditor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editor) return
    const result = draftToEntry(editor.section, editor.draft, editor.entryId ?? newEntryId())
    if (!result.ok) {
      setEditorError(t('financialProfile.invalid'))
      return
    }
    const existing = currentPayload()[editor.section] as AnySectionEntry[]
    const next = editor.entryId
      ? existing.map((item) => (item.id === editor.entryId ? result.entry : item))
      : [...existing, result.entry]
    try {
      await persistSection(editor.section, next)
      setEditor(null)
      setEditorError(null)
      setActionError(null)
    } catch {
      setEditorError(t('financialProfile.saveError'))
    }
  }

  async function confirmDeleteEntry() {
    if (!pendingDelete) return
    const existing = currentPayload()[pendingDelete.section] as AnySectionEntry[]
    try {
      await persistSection(
        pendingDelete.section,
        existing.filter((item) => item.id !== pendingDelete.entryId),
      )
      setPendingDelete(null)
      setActionError(null)
    } catch {
      setPendingDelete(null)
      setActionError(t('financialProfile.saveError'))
    }
  }

  async function confirmDeleteProfile() {
    try {
      await deleteMutation.mutateAsync()
      setDeleteProfileOpen(false)
      setActionError(null)
    } catch {
      setDeleteProfileOpen(false)
      setActionError(t('financialProfile.deleteError'))
    }
  }

  return (
    <section
      className="mt-5 rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
      data-testid="profile-finances"
      aria-labelledby="profile-finances-heading"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 id="profile-finances-heading" className="text-lg font-semibold text-ink">
            {t('financialProfile.title')}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">
            {t('financialProfile.subtitle')}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            {t('financialProfile.manualNote')}
          </p>
        </div>
        {hasEntries && (
          <div className="flex shrink-0 flex-wrap gap-2">
            <a
              href="/api/financial-profile/export"
              download
              className={`${SECONDARY_BUTTON_CLASS} ${FOCUS_RING}`}
              data-testid="finance-export"
            >
              {t('financialProfile.export')}
            </a>
            <button
              type="button"
              onClick={() => setDeleteProfileOpen(true)}
              disabled={busy}
              className={`${DANGER_BUTTON_CLASS} ${FOCUS_RING}`}
              data-testid="finance-delete-profile"
            >
              {t('financialProfile.deleteProfile')}
            </button>
          </div>
        )}
      </div>

      {isPending && (
        <LoadingIndicator
          testId="finance-loading"
          label={t('financialProfile.loading')}
          className="mt-5 w-full"
        />
      )}
      {isError && (
        <p role="alert" data-testid="finance-load-error" className="mt-4 text-sm text-danger">
          {t('financialProfile.loadError')}
        </p>
      )}
      {actionError && (
        <div className="mt-3">
          <FieldError message={actionError} testId="finance-action-error" />
        </div>
      )}

      {!isPending && !isError && (
        <div className="mt-5 flex flex-col gap-4">
          {dashboard && profile && (
            <FinancialDashboard profile={profile} model={dashboard} onEdit={openEdit} />
          )}
          {PROFILE_SECTION_KEYS.map((section) => {
            const entries = (profile?.[section] ?? []) as ProfileEntry[]
            return (
              <div
                key={section}
                className="rounded-xl border border-line-soft bg-surface-page p-4"
                data-testid={`finance-section-${section}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-ink">
                    {t(`financialProfile.sections.${section}.title`)}
                  </h3>
                  <button
                    type="button"
                    onClick={() => openAdd(section)}
                    disabled={busy}
                    className={`${SECONDARY_BUTTON_CLASS} ${FOCUS_RING}`}
                    data-testid={`finance-add-${section}`}
                  >
                    {t('financialProfile.add')}
                  </button>
                </div>
                {entries.length === 0 ? (
                  <p
                    className="mt-2 text-sm text-ink-muted"
                    data-testid={`finance-empty-${section}`}
                  >
                    {t('financialProfile.emptySection')}
                  </p>
                ) : (
                  <ul className="mt-3 grid gap-3 lg:grid-cols-2">
                    {entries.map((entry) => (
                      <li key={entry.id}>
                        <EntryCard
                          section={section}
                          entry={entry}
                          busy={busy}
                          onEdit={() => openEdit(section, entry)}
                          onDelete={() => setPendingDelete({ section, entryId: entry.id })}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )
          })}
        </div>
      )}

      {editor && (
        <AppModal
          open
          onOpenChange={(open) => {
            if (!open) {
              setEditor(null)
              setEditorError(null)
            }
          }}
          dir={i18n.dir()}
          testId="finance-entry-modal"
          contentClassName="max-w-[560px]"
        >
          <EntryForm
            editor={editor}
            pending={saveMutation.isPending}
            error={editorError}
            onChangeDraft={(draft) => setEditor({ ...editor, draft })}
            onCancel={() => {
              setEditor(null)
              setEditorError(null)
            }}
            onSubmit={submitEditor}
          />
        </AppModal>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null)
        }}
        title={t('financialProfile.deleteTitle')}
        body={t('financialProfile.deleteBody')}
        confirmLabel={t('financialProfile.delete')}
        cancelLabel={t('financialProfile.cancel')}
        onConfirm={() => void confirmDeleteEntry()}
        pending={saveMutation.isPending}
        testId="finance-delete-entry-dialog"
      />
      <ConfirmDialog
        open={deleteProfileOpen}
        onOpenChange={setDeleteProfileOpen}
        title={t('financialProfile.deleteProfileTitle')}
        body={t('financialProfile.deleteProfileBody')}
        confirmLabel={t('financialProfile.delete')}
        cancelLabel={t('financialProfile.cancel')}
        onConfirm={() => void confirmDeleteProfile()}
        pending={deleteMutation.isPending}
        testId="finance-delete-profile-dialog"
      />
    </section>
  )
}
