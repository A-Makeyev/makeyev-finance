'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldError } from '@/components/ui/FieldError'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import {
  useApplyTaskTemplate,
  useCaseTasks,
  useCreateTask,
  useDeleteTask,
  useTaskTemplates,
  useUpdateTask,
  type CrmTask,
  type CrmTaskPriority,
} from './api'
import { crmErrorKey } from './errors'
import { stageLabel } from './stageLabels'

/**
 * Tasks for one advisor case. The server recomputes access for every call;
 * this view only renders what the API returns. Clients see the same list
 * read-only on their case when the variant is 'client'.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink outline-none transition-colors hover:border-ink focus:border-ink'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const SECONDARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const PRIMARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const SECTION_CLASS = 'rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6'

const REMINDER_KEY: Record<string, string> = {
  none: 'tasks.reminderNone',
  pending: 'tasks.reminderPending',
  sending: 'tasks.reminderSending',
  sent: 'tasks.reminderSent',
  failed: 'tasks.reminderFailed',
  cancelled: 'tasks.reminderCancelled',
}

const STATUS_KEY: Record<string, string> = {
  open: 'tasks.statusOpen',
  done: 'tasks.statusDone',
  cancelled: 'tasks.statusCancelled',
}

function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function fromLocalInput(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jerusalem'
  } catch {
    return 'Asia/Jerusalem'
  }
}

function useUiLocale(): 'he' | 'en' {
  const { i18n } = useTranslation()
  return i18n.language?.toLowerCase().startsWith('en') ? 'en' : 'he'
}

export function CaseTasksPanel({
  caseId,
  pipeline,
  variant = 'advisor',
}: {
  caseId: string
  pipeline: Array<{ id: string; name: string | null }>
  variant?: 'advisor' | 'client'
}) {
  const { t } = useTranslation()
  const locale = useUiLocale()
  const tasksQuery = useCaseTasks(caseId)
  const templatesQuery = useTaskTemplates(variant === 'advisor')
  const createTask = useCreateTask(caseId)
  const updateTask = useUpdateTask(caseId)
  const deleteTask = useDeleteTask(caseId)
  const applyTemplate = useApplyTaskTemplate(caseId)

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [ownerEmail, setOwnerEmail] = useState('')
  const [dueLocal, setDueLocal] = useState('')
  const [remindLocal, setRemindLocal] = useState('')
  const [priority, setPriority] = useState<CrmTaskPriority>('normal')
  const [stageId, setStageId] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [rowError, setRowError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [templateId, setTemplateId] = useState('')
  const [applyError, setApplyError] = useState<string | null>(null)
  const [appliedCount, setAppliedCount] = useState<number | null>(null)

  const data = tasksQuery.data
  const tasks = data?.tasks ?? []
  const canManage = Boolean(data?.canManage)
  const templates = templatesQuery.data ?? []
  const isClient = variant === 'client'

  useEffect(() => {
    if (!formOpen) {
      setEditingId(null)
      setFormError(null)
    }
  }, [formOpen])

  useEffect(() => {
    if (editingId) {
      const task = tasks.find((item) => item.id === editingId)
      if (task) {
        setTitle(task.title)
        setNotes(task.notes ?? '')
        setOwnerEmail('')
        setDueLocal(toLocalInput(task.dueAt))
        setRemindLocal(toLocalInput(task.remindAt))
        setPriority(task.priority)
        setStageId(task.stageId ?? '')
        setFormOpen(true)
      }
    }
    // Only react to an explicit edit action, not every list refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId])

  const formatDue = useMemo(() => {
    return (task: CrmTask): string => {
      if (!task.dueAt) return t('tasks.noDue')
      try {
        return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'he-IL', {
          timeZone: task.timeZone,
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date(task.dueAt))
      } catch {
        return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'he-IL', {
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date(task.dueAt))
      }
    }
  }, [locale, t])

  function resetForm() {
    setEditingId(null)
    setTitle('')
    setNotes('')
    setOwnerEmail('')
    setDueLocal('')
    setRemindLocal('')
    setPriority('normal')
    setStageId('')
    setFormError(null)
    setFormOpen(false)
  }

  function openEdit(task: CrmTask) {
    setRowError(null)
    setNotice(null)
    setEditingId(task.id)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setNotice(null)
    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setFormError('crm.errors.invalid')
      return
    }
    const timeZone = browserTimeZone()
    const dueAt = fromLocalInput(dueLocal)
    const remindAt = fromLocalInput(remindLocal)
    try {
      if (editingId) {
        await updateTask.mutateAsync({
          id: editingId,
          title: trimmedTitle,
          notes: notes.trim() ? notes.trim() : null,
          ...(ownerEmail.trim() ? { ownerEmail: ownerEmail.trim() } : {}),
          dueAt,
          remindAt,
          priority,
          stageId: stageId || null,
          timeZone,
          locale,
        })
        setNotice('tasks.saved')
      } else {
        await createTask.mutateAsync({
          title: trimmedTitle,
          notes: notes.trim() ? notes.trim() : null,
          ...(ownerEmail.trim() ? { ownerEmail: ownerEmail.trim() } : {}),
          dueAt,
          remindAt,
          priority,
          stageId: stageId || null,
          timeZone,
          locale,
        })
        setNotice('tasks.created')
      }
      resetForm()
    } catch (error) {
      setFormError(crmErrorKey(error))
    }
  }

  async function onStatus(task: CrmTask, status: 'done' | 'open' | 'cancelled') {
    setRowError(null)
    setNotice(null)
    setBusyId(task.id)
    try {
      await updateTask.mutateAsync({ id: task.id, status })
      setNotice('tasks.saved')
    } catch (error) {
      setRowError(crmErrorKey(error))
    } finally {
      setBusyId(null)
    }
  }

  async function onDelete(task: CrmTask) {
    setRowError(null)
    setNotice(null)
    setBusyId(task.id)
    try {
      await deleteTask.mutateAsync(task.id)
      setNotice('tasks.deleted')
      if (editingId === task.id) resetForm()
    } catch (error) {
      setRowError(crmErrorKey(error))
    } finally {
      setBusyId(null)
    }
  }

  async function onApplyTemplate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setApplyError(null)
    setAppliedCount(null)
    if (!templateId) return
    try {
      const count = await applyTemplate.mutateAsync({
        templateId,
        timeZone: browserTimeZone(),
        locale,
      })
      setAppliedCount(count)
    } catch (error) {
      setApplyError(crmErrorKey(error))
    }
  }

  return (
    <section className={SECTION_CLASS} data-testid="crm-case-tasks">
      <h3 className="text-base font-semibold text-ink">{t('tasks.caseHeading')}</h3>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        {t(isClient ? 'tasks.caseClientHint' : 'tasks.caseHint')}
      </p>

      {tasksQuery.isPending && (
        <LoadingIndicator
          testId="crm-tasks-loading"
          label={t('tasks.loading')}
          className="mt-4 w-full"
        />
      )}
      {tasksQuery.isError && (
        <p role="alert" className="mt-3 text-sm text-danger" data-testid="crm-tasks-load-error">
          {t('tasks.loadError')}
        </p>
      )}
      {!tasksQuery.isPending && !tasksQuery.isError && tasks.length === 0 && (
        <p className="mt-3 text-sm text-ink-muted" data-testid="crm-tasks-empty">
          {t('tasks.caseEmpty')}
        </p>
      )}

      {rowError && (
        <div className="mt-3">
          <FieldError message={t(rowError)} testId="crm-task-row-error" />
        </div>
      )}
      {notice && (
        <p role="status" className="mt-3 text-sm text-ink" data-testid="crm-task-notice">
          {t(notice)}
        </p>
      )}

      <ul className="mt-4 flex flex-col gap-2">
        {tasks.map((task) => (
          <li
            key={task.id}
            className="rounded-xl border border-line-soft bg-surface-page p-3"
            data-testid="crm-task-row"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink" data-testid="crm-task-title">
                  {task.title}
                </p>
                {task.notes && (
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-ink-muted">
                    {task.notes}
                  </p>
                )}
                <p className="mt-1 text-xs text-ink-muted">
                  <span>{formatDue(task)}</span>
                  {' ~ '}
                  <span>{t(`tasks.priorityLabels.${task.priority}`)}</span>
                  {task.owner && (
                    <>
                      {' ~ '}
                      <span>{task.owner.name ?? task.owner.email ?? task.owner.id}</span>
                    </>
                  )}
                  {!task.owner && (
                    <>
                      {' ~ '}
                      <span>{t('tasks.ownerUnassigned')}</span>
                    </>
                  )}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <span
                    className="rounded-full border border-line-soft bg-surface-card px-2 py-0.5 text-ink"
                    data-testid="crm-task-status"
                  >
                    {t(STATUS_KEY[task.status] ?? 'tasks.statusOpen')}
                  </span>
                  {task.remindAt && (
                    <span data-testid="crm-task-reminder">
                      {t(REMINDER_KEY[task.reminderState] ?? 'tasks.reminderNone')}
                    </span>
                  )}
                </p>
              </div>
              {canManage && (
                <div className="flex flex-wrap gap-2">
                  {task.status === 'open' ? (
                    <button
                      type="button"
                      onClick={() => void onStatus(task, 'done')}
                      disabled={busyId === task.id}
                      className={SECONDARY_BUTTON_CLASS}
                      data-testid="crm-task-complete"
                    >
                      {t('tasks.complete')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void onStatus(task, 'open')}
                      disabled={busyId === task.id}
                      className={SECONDARY_BUTTON_CLASS}
                      data-testid="crm-task-reopen"
                    >
                      {t('tasks.reopen')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(task)}
                    disabled={busyId === task.id}
                    className={SECONDARY_BUTTON_CLASS}
                    data-testid="crm-task-edit"
                  >
                    {t('tasks.edit')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDelete(task)}
                    disabled={busyId === task.id}
                    className={SECONDARY_BUTTON_CLASS}
                    data-testid="crm-task-delete"
                  >
                    {busyId === task.id ? t('tasks.deleting') : t('tasks.delete')}
                  </button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>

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
              data-testid="crm-task-add-toggle"
            >
              {t('tasks.addHeading')}
            </button>
          ) : (
            <form onSubmit={onSubmit} className="flex flex-col gap-3" data-testid="crm-task-form">
              <h4 className="text-sm font-semibold text-ink">
                {t(editingId ? 'tasks.editHeading' : 'tasks.addHeading')}
              </h4>
              <label className="flex flex-col gap-1 text-sm text-ink-muted">
                <span>{t('tasks.titleLabel')}</span>
                <input
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={t('tasks.titlePlaceholder')}
                  className={INPUT_CLASS}
                  data-testid="crm-task-title-input"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm text-ink-muted">
                <span>{t('tasks.notesLabel')}</span>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder={t('tasks.notesPlaceholder')}
                  className={`${INPUT_CLASS} resize-y`}
                  data-testid="crm-task-notes-input"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm text-ink-muted">
                  <span>{t('tasks.dueLabel')}</span>
                  <input
                    type="datetime-local"
                    value={dueLocal}
                    onChange={(event) => {
                      setDueLocal(event.target.value)
                      if (!event.target.value) setRemindLocal('')
                    }}
                    className={INPUT_CLASS}
                    dir="ltr"
                    data-testid="crm-task-due-input"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm text-ink-muted">
                  <span>{t('tasks.reminderLabel')}</span>
                  <input
                    type="datetime-local"
                    value={remindLocal}
                    disabled={!dueLocal}
                    onChange={(event) => setRemindLocal(event.target.value)}
                    className={INPUT_CLASS}
                    dir="ltr"
                    data-testid="crm-task-remind-input"
                  />
                </label>
              </div>
              <p className="text-xs leading-relaxed text-ink-muted">{t('tasks.reminderHint')}</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1 text-sm text-ink-muted">
                  <span>{t('tasks.priorityLabel')}</span>
                  <FlipSelect
                    value={priority}
                    onChange={(value) => setPriority(value as CrmTaskPriority)}
                    className={INPUT_CLASS}
                    testId="crm-task-priority-select"
                  >
                    {(['low', 'normal', 'high'] as const).map((level) => (
                      <option key={level} value={level}>
                        {t(`tasks.priorityLabels.${level}`)}
                      </option>
                    ))}
                  </FlipSelect>
                </label>
                <label className="flex flex-col gap-1 text-sm text-ink-muted">
                  <span>{t('tasks.stageLabel')}</span>
                  <FlipSelect
                    value={stageId}
                    onChange={setStageId}
                    className={INPUT_CLASS}
                    testId="crm-task-stage-select"
                  >
                    <option value="">{t('tasks.stageNone')}</option>
                    {pipeline.map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {stageLabel(stage.id, stage.name, (key) => t(key))}
                      </option>
                    ))}
                  </FlipSelect>
                </label>
                <label className="flex flex-col gap-1 text-sm text-ink-muted">
                  <span>{t('tasks.ownerLabel')}</span>
                  <input
                    type="email"
                    dir="ltr"
                    maxLength={254}
                    value={ownerEmail}
                    onChange={(event) => setOwnerEmail(event.target.value)}
                    placeholder={t('crm.collaboratorEmailPlaceholder')}
                    className={`${INPUT_CLASS} text-start`}
                    data-testid="crm-task-owner-input"
                  />
                </label>
              </div>
              {formError && (
                <FieldError message={t(formError)} testId="crm-task-form-error" />
              )}
              <div className="flex flex-wrap justify-start gap-2">
                <button
                  type="submit"
                  disabled={createTask.isPending || updateTask.isPending}
                  aria-busy={createTask.isPending || updateTask.isPending}
                  className={PRIMARY_BUTTON_CLASS}
                  data-testid="crm-task-submit"
                >
                  {t(
                    createTask.isPending || updateTask.isPending
                      ? 'tasks.saving'
                      : editingId
                        ? 'tasks.save'
                        : 'tasks.create',
                  )}
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className={SECONDARY_BUTTON_CLASS}
                  data-testid="crm-task-cancel"
                >
                  {t('tasks.cancel')}
                </button>
              </div>
            </form>
          )}

          <div className="mt-5 border-t border-line-soft pt-4">
            <h4 className="text-sm font-semibold text-ink">{t('tasks.templates.applyLabel')}</h4>
            {templates.length === 0 ? (
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                {t('tasks.templates.applyEmpty')}
              </p>
            ) : (
              <form onSubmit={onApplyTemplate} className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
                <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-ink-muted">
                  <span>{t('tasks.templates.selectTemplate')}</span>
                  <FlipSelect
                    value={templateId}
                    onChange={setTemplateId}
                    className={INPUT_CLASS}
                    testId="crm-template-apply-select"
                  >
                    <option value="">{t('tasks.templates.selectTemplate')}</option>
                    {templates.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </FlipSelect>
                </label>
                <button
                  type="submit"
                  disabled={!templateId || applyTemplate.isPending}
                  aria-busy={applyTemplate.isPending}
                  className={`${SECONDARY_BUTTON_CLASS} shrink-0`}
                  data-testid="crm-template-apply-submit"
                >
                  {t(applyTemplate.isPending ? 'tasks.templates.applying' : 'tasks.templates.apply')}
                </button>
              </form>
            )}
            {applyError && (
              <div className="mt-2">
                <FieldError message={t(applyError)} testId="crm-template-apply-error" />
              </div>
            )}
            {appliedCount !== null && (
              <p role="status" className="mt-2 text-sm text-ink" data-testid="crm-template-applied">
                {t('tasks.templates.applied', { count: appliedCount })}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
