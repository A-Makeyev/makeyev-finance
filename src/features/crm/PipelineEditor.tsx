'use client'

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldError } from '@/components/ui/FieldError'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import {
  useAdvisorPipeline,
  useUpdateAdvisorPipeline,
  type PipelineStage,
  type PipelineStageInput,
} from './api'
import { crmErrorKey } from './errors'
import { isDefaultStageId, stageLabel } from './stageLabels'

/**
 * Per-advisor pipeline settings: rename, add, reorder and remove stages.
 * Default stages keep their localized label until renamed. Removing a stage
 * that has cases is refused by the server and shown inline.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink outline-none transition-colors hover:border-ink focus:border-ink'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const SECONDARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-raised px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const PRIMARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

interface EditableStage {
  /** Stable row key so reordering and removing never remount an input with stale state. */
  key: string
  id: string | null
  /** null means "use the localized default label" for an untouched default stage. */
  name: string | null
  text: string
}

let newStageSequence = 0

function emptyStage(): EditableStage {
  newStageSequence += 1
  return { key: `new-${newStageSequence}`, id: null, name: null, text: '' }
}

function toEditable(stage: PipelineStage, t: (key: string) => string): EditableStage {
  return {
    key: `stage-${stage.id}`,
    id: stage.id,
    name: stage.name,
    text: stageLabel(stage.id, stage.name, t),
  }
}

export function PipelineEditor() {
  const { t } = useTranslation()
  const pipelineQuery = useAdvisorPipeline(true)
  const updatePipeline = useUpdateAdvisorPipeline()

  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<EditableStage[]>([])
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  function openEditor() {
    setDraft((pipelineQuery.data ?? []).map((stage) => toEditable(stage, (key) => t(key))))
    setFormError(null)
    setSaved(false)
    setOpen(true)
  }

  function updateStage(index: number, text: string) {
    setDraft((current) =>
      current.map((stage, i) =>
        i === index ? { ...stage, name: text, text } : stage,
      ),
    )
    setSaved(false)
  }

  function moveStage(index: number, direction: -1 | 1) {
    setDraft((current) => {
      const target = index + direction
      if (target < 0 || target >= current.length) return current
      const next = [...current]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
    setSaved(false)
  }

  function removeStage(index: number) {
    setDraft((current) => current.filter((_, i) => i !== index))
    setSaved(false)
  }

  function addStage() {
    setDraft((current) => [...current, emptyStage()])
    setSaved(false)
  }

  async function onSave() {
    setFormError(null)
    setSaved(false)
    if (draft.some((stage) => stage.text.trim().length === 0)) {
      setFormError('crm.pipelineNeedName')
      return
    }
    const payload: PipelineStageInput[] = draft.map((stage) => ({
      id: stage.id,
      name:
        stage.id !== null && stage.name === null && isDefaultStageId(stage.id)
          ? null
          : stage.text.trim(),
    }))
    try {
      const savedStages = await updatePipeline.mutateAsync(payload)
      setDraft(savedStages.map((stage) => toEditable(stage, (key) => t(key))))
      setSaved(true)
    } catch (error) {
      setFormError(crmErrorKey(error))
    }
  }

  return (
    <section
      className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
      data-testid="crm-pipeline"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-ink">{t('crm.pipelineHeading')}</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            {t('crm.pipelineHint')}
          </p>
        </div>
        {!open && (
          <button
            type="button"
            onClick={openEditor}
            disabled={pipelineQuery.isPending || pipelineQuery.isError}
            className={`${SECONDARY_BUTTON_CLASS} shrink-0 px-3.5 py-2 text-sm`}
            data-testid="crm-pipeline-edit"
          >
            {t('crm.pipelineToggle')}
          </button>
        )}
      </div>

      {pipelineQuery.isPending && (
        <LoadingIndicator
          testId="crm-pipeline-loading"
          label={t('crm.loading')}
          className="mt-4 w-full"
        />
      )}
      {pipelineQuery.isError && (
        <p role="alert" className="mt-3 text-sm text-danger" data-testid="crm-pipeline-error">
          {t('crm.pipelineLoadError')}
        </p>
      )}

      {open && (
        <div className="mt-4 border-t border-line-soft pt-4">
          <ul className="flex flex-col gap-2">
            {draft.map((stage, index) => (
              <li
                key={stage.key}
                className="flex flex-col gap-2 rounded-xl border border-line-soft bg-surface-page p-3 sm:flex-row sm:items-center"
                data-testid="crm-pipeline-row"
              >
                <label className="min-w-0 flex-1 text-sm text-ink-muted">
                  <span className="sr-only">{t('crm.pipelineStageLabel')}</span>
                  <input
                    type="text"
                    maxLength={60}
                    value={stage.text}
                    onChange={(event) => updateStage(index, event.target.value)}
                    placeholder={t('crm.pipelineNewStagePlaceholder')}
                    className={INPUT_CLASS}
                    data-testid="crm-pipeline-stage-input"
                  />
                </label>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => moveStage(index, -1)}
                    disabled={index === 0}
                    aria-label={t('crm.pipelineMoveUp')}
                    title={t('crm.pipelineMoveUp')}
                    className={SECONDARY_BUTTON_CLASS}
                    data-testid="crm-pipeline-move-up"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => moveStage(index, 1)}
                    disabled={index === draft.length - 1}
                    aria-label={t('crm.pipelineMoveDown')}
                    title={t('crm.pipelineMoveDown')}
                    className={SECONDARY_BUTTON_CLASS}
                    data-testid="crm-pipeline-move-down"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => removeStage(index)}
                    disabled={draft.length <= 1}
                    aria-label={t('crm.pipelineRemove')}
                    className={SECONDARY_BUTTON_CLASS}
                    data-testid="crm-pipeline-remove"
                  >
                    {t('crm.pipelineRemove')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {formError && (
            <div className="mt-3">
              <FieldError message={t(formError)} testId="crm-pipeline-form-error" />
            </div>
          )}
          {saved && (
            <p role="status" className="mt-3 text-sm text-ink" data-testid="crm-pipeline-saved">
              {t('crm.pipelineSaved')}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={addStage}
              className={SECONDARY_BUTTON_CLASS}
              data-testid="crm-pipeline-add"
            >
              {t('crm.pipelineAdd')}
            </button>
            <button
              type="button"
              onClick={() => void onSave()}
              disabled={updatePipeline.isPending}
              aria-busy={updatePipeline.isPending}
              className={PRIMARY_BUTTON_CLASS}
              data-testid="crm-pipeline-save"
            >
              {t(updatePipeline.isPending ? 'crm.pipelineSaving' : 'crm.pipelineSave')}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={SECONDARY_BUTTON_CLASS}
              data-testid="crm-pipeline-close"
            >
              {t('crm.pipelineHide')}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
