'use client'

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AppModal } from '@/components/ui/AppModal'
import { renderReportHtml } from './reportHtml'
import {
  buildReport,
  reportFilename,
  type ReportLocale,
  type ReportModel,
  type ReportSource,
} from './reportModel'

export interface ReportButtonProps {
  getSource: () => ReportSource
  disabled?: boolean
  className?: string
}

interface GeneratedReport {
  model: ReportModel
  html: string
}

function localeFromLanguage(language: string | undefined): ReportLocale {
  const base = language?.toLowerCase().split('-')[0]
  return base === 'en' ? 'en' : 'he'
}

function ModuleCheckbox({
  checked,
  onChange,
  label,
  testId,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  testId: string
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-[4px] border border-line-soft bg-surface-soft px-3 py-2 text-sm text-ink">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        data-testid={testId}
        className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--calc-teal)]"
      />
      <span>{label}</span>
    </label>
  )
}

/**
 * Opens the report dialog for the current calculation snapshot.
 *
 * The module toggles only control optional extra sections. Inputs, assumptions
 * and the disclaimer are always rendered, so an advisor-only metric can never
 * hide the assumptions needed to interpret it. The report itself is built at
 * click time from the same persisted input shape the calculator and comparison
 * save, and recalculated by the shared engine.
 */
export function ReportButton({ getSource, disabled = false, className }: ReportButtonProps) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const [includeYearlySchedule, setIncludeYearlySchedule] = useState(true)
  const [includeMonthlySchedule, setIncludeMonthlySchedule] = useState(false)
  const [includeAdvisorMetrics, setIncludeAdvisorMetrics] = useState(false)
  const [sideError, setSideError] = useState(false)

  function generate(): GeneratedReport | null {
    try {
      const model = buildReport(getSource(), {
        includeYearlySchedule,
        includeMonthlySchedule,
        includeAdvisorMetrics,
        now: new Date(),
      })
      const html = renderReportHtml(model, localeFromLanguage(i18n.language))
      setSideError(false)
      return { model, html }
    } catch {
      setSideError(true)
      return null
    }
  }

  function download() {
    const generated = generate()
    if (!generated) return
    const blob = new Blob([generated.html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = reportFilename(generated.model)
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function openReport() {
    const generated = generate()
    if (!generated) return
    const blob = new Blob([generated.html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.target = '_blank'
    anchor.rel = 'noopener noreferrer'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    // Give the new tab time to read the blob before the URL is released.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  return (
    <>
      <button
        type="button"
        className={className ?? 'reset-button'}
        onClick={() => {
          setSideError(false)
          setOpen(true)
        }}
        disabled={disabled}
        data-testid="report-button"
        aria-haspopup="dialog"
      >
        {t('reports.button')}
      </button>
      <AppModal
        open={open}
        onOpenChange={setOpen}
        testId="report-dialog"
        dir={i18n.dir()}
        tone="teal"
        contentClassName="max-w-[480px]"
      >
        <div className="p-6">
          <h3 className="mb-2 text-[20px] font-bold leading-tight text-ink">
            {t('reports.dialogTitle')}
          </h3>
          <p className="mb-4 text-sm leading-relaxed text-ink-muted">
            {t('reports.dialogIntro')}
          </p>
          <fieldset className="mb-3">
            <legend className="mb-2 text-sm font-semibold text-ink">
              {t('reports.modulesHeading')}
            </legend>
            <div className="flex flex-col gap-2">
              <ModuleCheckbox
                checked={includeYearlySchedule}
                onChange={setIncludeYearlySchedule}
                label={t('reports.moduleYearlySchedule')}
                testId="report-yearly-schedule"
              />
              <ModuleCheckbox
                checked={includeMonthlySchedule}
                onChange={setIncludeMonthlySchedule}
                label={t('reports.moduleMonthlySchedule')}
                testId="report-monthly-schedule"
              />
              <ModuleCheckbox
                checked={includeAdvisorMetrics}
                onChange={setIncludeAdvisorMetrics}
                label={t('reports.moduleAdvisorMetrics')}
                testId="report-advisor-metrics"
              />
            </div>
          </fieldset>
          <p className="mb-4 text-xs leading-relaxed text-ink-muted">
            {t('reports.assumptionsAlways')}
          </p>
          {sideError && (
            <p role="alert" className="mb-3 text-sm text-danger" data-testid="report-error">
              {t('reports.actionError')}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={download}
              data-testid="report-download"
              className="rounded-[5px] bg-[var(--calc-teal)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--calc-teal-deep)]"
            >
              {t('reports.download')}
            </button>
            <button
              type="button"
              onClick={openReport}
              data-testid="report-open"
              className="rounded-[5px] border border-line-strong bg-surface-card px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-[var(--calc-teal)]"
            >
              {t('reports.open')}
            </button>
          </div>
        </div>
      </AppModal>
    </>
  )
}
