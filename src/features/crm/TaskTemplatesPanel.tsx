'use client'

import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldError } from '@/components/ui/FieldError'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import {
  useAdvisorPipeline,
  useCreateTaskTemplate,
  useDeleteTaskTemplate,
  useTaskTemplates,
  useUpdateTaskTemplate,
  type CrmTaskPriority,
  type CrmTaskTemplateItem,
} from './api'
import { crmErrorKey } from './errors'
import { stageLabel } from './stageLabels'

/**
 * Per-advisor workflow templates. A template is a reusable list of task rows
 * with day offsets. Applying one to a case creates independent tasks; editing
 * or deleting a template never changes tasks already created.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink outline-none transition-colors hover:border-ink focus:border-ink'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const SECONDARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const PRIMARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

interface ItemDraft {
  title: string
  notes: string
  dueOffsetDays: string
  priority: CrmTaskPriority
  stageId: string
}

function emptyItem(): ItemDraft {
  return { title: '', notes: '', dueOffsetDays: '0', priority: 'normal', stageId: '' }
}

export function TaskTemplatesPanel() {
  const { t } = useTranslation()
  const templatesQuery = useTaskTemplates()
  const pipelineQuery = useAdvisorPipeline(true)
  const createTemplate = useCreateTaskTemplate()
  const updateTemplate = useUpdateTaskTemplate()
  const deleteTemplate = useDeleteTaskTemplate()

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [items, setItems] = useState<ItemDraft[]>([emptyItem()])
  const [formError, setFormError] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const templates = templatesQuery.data ?? []
  const stages = pipelineQuery.data ?? []

  function reset() {
    setFormOpen(false)
    setEditingId(null)
    setName('')
    setItems([emptyItem()])
    setFormError(null)
  }

  function startCreate() {
    setFormError(null)
    setNotice(null)
    setEditingId(null)
    setName('')
    setItems([emptyItem()])
    setFormOpen(true)
  }

  function startEdit(templateId: string) {
    const template = templates.find((item) => item.id === templateId)
    if (!template) return
    setFormError(null)
    setNotice(null)
    setEditingId(template.id)
    setName(template.name)
    setItems(
      template.items.map((item) => ({
        title: item.title,
        notes: item.notes ?? '',
        dueOffsetDays: String(item.dueOffsetDays),
        priority: item.priority ?? 'normal',
        stageId: item.stageId ?? '',
      })),
    )
    setFormOpen(true)
  }

  function updateItem(index: number, patch: Partial<ItemDraft>) {
    setItems((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setNotice(null)
    const trimmedName = name.trim()
    if (!trimmedName) {
      setFormError('crm.errors.invalid')
      return
    }
    const built: CrmTaskTemplateItem[] = []
    for (const item of items) {
      const title = item.title.trim()
      const offset = Number(item.dueOffsetDays)
      if (!title || !Number.isInteger(offset) || offset < 0 || offset > 365) {
        setFormError('crm.errors.invalid')
        return
      }
      built.push({
        title,
        ...(item.notes.trim() ? { notes: item.notes.trim() } : {}),
        dueOffsetDays: offset,
        priority: item.priority,
        stageId: item.stageId || null,
      })
    }
    if (built.length === 0) {
      setFormError('crm.errors.invalid')
      return
    }
    try {
      if (editingId) {
        await updateTemplate.mutateAsync({ id: editingId, name: trimmedName, items: built })
        setNotice('tasks.templates.updated')
      } else {
        await createTemplate.mutateAsync({ name: trimmedName, items: built })
        setNotice('tasks.templates.created')
      }
      reset()
    } catch (error) {
      setFormError(crmErrorKey(error))
    }
  }

  async function onDelete(templateId: string) {
    setListError(null)
    setNotice(null)
    setBusyId(templateId)
    try {
      await deleteTemplate.mutateAsync(templateId)
      setNotice('tasks.templates.deleted')
      if (editingId === templateId) reset()
    } catch (error) {
      setListError(crmErrorKey(error))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section
      className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
      data-testid="crm-task-templates"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-ink">{t('tasks.templates.heading')}</h3>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-muted">
            {t('tasks.templates.hint')}
          </p>
        </div>
        {!formOpen && (
          <button
            type="button"
            onClick={startCreate}
            className={`${PRIMARY_BUTTON_CLASS} shrink-0`}
            data-testid="crm-template-new"
          >
            {t('tasks.templates.newTemplate')}
          </button>
        )}
      </div>

      {notice && (
        <p role="status" className="mt-3 text-sm text-ink" data-testid="crm-template-notice">
          {t(notice)}
        </p>
      )}
      {listError && (
        <div className="mt-3">
          <FieldError message={t(listError)} testId="crm-template-list-error" />
        </div>
      )}

      {templatesQuery.isPending && (
        <LoadingIndicator
          testId="crm-templates-loading"
          label={t('tasks.templates.loading')}
          className="mt-4 w-full"
        />
      )}
      {templatesQuery.isError && (
        <p role="alert" className="mt-3 text-sm text-danger" data-testid="crm-templates-load-error">
          {t('tasks.templates.loadError')}
        </p>
      )}
      {!templatesQuery.isPending && !templatesQuery.isError && templates.length === 0 && (
        <p className="mt-3 text-sm text-ink-muted" data-testid="crm-templates-empty">
          {t('tasks.templates.empty')}
        </p>
      )}

      <ul className="mt-4 flex flex-col gap-2">
        {templates.map((template) => (
          <li
            key={template.id}
            className="flex flex-col gap-2 rounded-xl border border-line-soft bg-surface-page p-3 sm:flex-row sm:items-center sm:justify-between"
            data-testid="crm-template-row"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">{template.name}</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {t('tasks.templates.itemCount', { count: template.items.length })}
                {' ~ '}
                {template.items.map((item) => `${item.title} (+${item.dueOffsetDays})`).join(', ')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => startEdit(template.id)}
                disabled={busyId === template.id}
                className={SECONDARY_BUTTON_CLASS}
                data-testid="crm-template-edit"
              >
                {t('tasks.templates.edit')}
              </button>
              <button
                type="button"
                onClick={() => void onDelete(template.id)}
                disabled={busyId === template.id}
                className={SECONDARY_BUTTON_CLASS}
                data-testid="crm-template-delete"
              >
                {busyId === template.id
                  ? t('tasks.templates.deleting')
                  : t('tasks.templates.delete')}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {formOpen && (
        <form
          onSubmit={onSubmit}
          className="mt-5 flex flex-col gap-3 border-t border-line-soft pt-4"
          data-testid="crm-template-form"
        >
          <label className="flex flex-col gap-1 text-sm text-ink-muted">
            <span>{t('tasks.templates.nameLabel')}</span>
            <input
              type="text"
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t('tasks.templates.namePlaceholder')}
              className={INPUT_CLASS}
              data-testid="crm-template-name-input"
            />
          </label>
          <h4 className="text-sm font-semibold text-ink">{t('tasks.templates.itemsHeading')}</h4>
          <div className="flex flex-col gap-3">
            {items.map((item, index) => (
              <div
                key={index}
                className="rounded-xl border border-line-soft bg-surface-page p-3"
                data-testid="crm-template-item"
              >
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="flex flex-col gap-1 text-sm text-ink-muted sm:col-span-2 lg:col-span-1">
                    <span>{t('tasks.templates.itemTitleLabel')}</span>
                    <input
                      type="text"
                      maxLength={120}
                      value={item.title}
                      onChange={(event) => updateItem(index, { title: event.target.value })}
                      placeholder={t('tasks.templates.itemTitlePlaceholder')}
                      className={INPUT_CLASS}
                      data-testid="crm-template-item-title"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-sm text-ink-muted">
                    <span>{t('tasks.templates.itemOffsetLabel')}</span>
                    <input
                      type="number"
                      min={0}
                      max={365}
                      value={item.dueOffsetDays}
                      onChange={(event) =>
                        updateItem(index, { dueOffsetDays: event.target.value })
                      }
                      className={INPUT_CLASS}
                      dir="ltr"
                      data-testid="crm-template-item-offset"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-sm text-ink-muted">
                    <span>{t('tasks.templates.itemPriorityLabel')}</span>
                    <FlipSelect
                      value={item.priority}
                      onChange={(value) => updateItem(index, { priority: value as CrmTaskPriority })}
                      className={INPUT_CLASS}
                      testId="crm-template-item-priority"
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
                      value={item.stageId}
                      onChange={(value) => updateItem(index, { stageId: value })}
                      className={INPUT_CLASS}
                      testId="crm-template-item-stage"
                    >
                      <option value="">{t('tasks.stageNone')}</option>
                      {stages.map((stage) => (
                        <option key={stage.id} value={stage.id}>
                          {stageLabel(stage.id, stage.name, (key) => t(key))}
                        </option>
                      ))}
                    </FlipSelect>
                  </label>
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                  <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-ink-muted">
                    <span>{t('tasks.templates.itemNotesLabel')}</span>
                    <input
                      type="text"
                      maxLength={2000}
                      value={item.notes}
                      onChange={(event) => updateItem(index, { notes: event.target.value })}
                      placeholder={t('tasks.templates.itemNotesPlaceholder')}
                      className={INPUT_CLASS}
                      data-testid="crm-template-item-notes"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setItems((current) => current.filter((_, i) => i !== index))
                    }
                    disabled={items.length <= 1}
                    className={`${SECONDARY_BUTTON_CLASS} shrink-0`}
                    data-testid="crm-template-item-remove"
                  >
                    {t('tasks.templates.removeItem')}
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div>
            <button
              type="button"
              onClick={() => setItems((current) => [...current, emptyItem()])}
              disabled={items.length >= 30}
              className={SECONDARY_BUTTON_CLASS}
              data-testid="crm-template-item-add"
            >
              {t('tasks.templates.addItem')}
            </button>
          </div>
          {formError && (
            <FieldError message={t(formError)} testId="crm-template-form-error" />
          )}
          <div className="flex flex-wrap justify-start gap-2">
            <button
              type="submit"
              disabled={createTemplate.isPending || updateTemplate.isPending}
              aria-busy={createTemplate.isPending || updateTemplate.isPending}
              className={PRIMARY_BUTTON_CLASS}
              data-testid="crm-template-submit"
            >
              {t(
                createTemplate.isPending || updateTemplate.isPending
                  ? 'tasks.templates.saving'
                  : editingId
                    ? 'tasks.templates.save'
                    : 'tasks.templates.add',
              )}
            </button>
            <button
              type="button"
              onClick={reset}
              className={SECONDARY_BUTTON_CLASS}
              data-testid="crm-template-cancel"
            >
              {t('tasks.templates.cancel')}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
