'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldError } from '@/components/ui/FieldError'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { formatCurrency, formatRatePercent } from '@/lib/format'
import type { PropertyPurpose } from '@/lib/amortization'
import { dealOverviewFromSavedMix } from '@/features/advisor/dealOverview'
import {
  useAcceptAdvisorCase,
  useAddCollaborator,
  useAddCrmCaseNote,
  useCrmCaseNotes,
  useRemoveCollaborator,
  useUpdateAdvisorCase,
  type AdvisorCaseDetail,
} from './api'
import { CaseBankLettersPanel } from './CaseBankLettersPanel'
import { CaseDocumentsPanel } from './CaseDocumentsPanel'
import { CaseTasksPanel } from './CaseTasksPanel'
import { CaseSurveysPanel } from './CaseSurveysPanel'
import { crmErrorKey } from './errors'
import { stageLabel } from './stageLabels'

/**
 * One advisor case: live deal figures from the client's saved mix, stage and
 * next-action controls, reassignment, explicit collaborator sharing with
 * immediate removal, audit history and shared case notes. Editing controls are
 * shown only for roles the server accepts; the server still enforces each call.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink outline-none transition-colors hover:border-ink focus:border-ink'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const SECONDARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const PRIMARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const SECTION_CLASS = 'rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6'

const STATUS_KEY: Record<string, string> = {
  pending: 'crm.statusPending',
  active: 'crm.statusActive',
  revoked: 'crm.statusRevoked',
}

const ACCESS_KEY: Record<string, string> = {
  admin: 'crm.accessAdmin',
  assignedAdvisor: 'crm.accessAssigned',
  collaborator: 'crm.accessCollaborator',
  client: 'crm.accessClient',
}

const HISTORY_KEY: Record<string, string> = {
  created: 'crm.historyCreated',
  accepted: 'crm.historyAccepted',
  assigned: 'crm.historyAssigned',
  stageChanged: 'crm.historyStageChanged',
  nextActionChanged: 'crm.historyNextActionChanged',
  collaboratorAdded: 'crm.historyCollaboratorAdded',
  collaboratorRemoved: 'crm.historyCollaboratorRemoved',
  revoked: 'crm.historyRevoked',
}

const HISTORY_ROLE_KEY: Record<string, string> = {
  client: 'crm.historyByClient',
  advisor: 'crm.historyByAdvisor',
  admin: 'crm.historyByAdmin',
}

const PURPOSE_KEY: Record<PropertyPurpose, string> = {
  first: 'calculator.purposeFirst',
  upgrade: 'calculator.purposeUpgrade',
  investment: 'calculator.purposeInvestment',
}

export function CaseDetailPanel({
  detail,
  viewerEmail,
  onCaseLeft,
}: {
  detail: AdvisorCaseDetail
  viewerEmail: string
  onCaseLeft: () => void
}) {
  const { t, i18n } = useTranslation()
  const acceptCase = useAcceptAdvisorCase()
  const updateCase = useUpdateAdvisorCase()
  const reassignCase = useUpdateAdvisorCase()
  const addCollaborator = useAddCollaborator()
  const removeCollaborator = useRemoveCollaborator()
  const notesQuery = useCrmCaseNotes(detail.id)
  const addNote = useAddCrmCaseNote(detail.id)

  const [stageId, setStageId] = useState(detail.stageId)
  const [nextAction, setNextAction] = useState(detail.nextAction)
  const [workflowError, setWorkflowError] = useState<string | null>(null)
  const [workflowSaved, setWorkflowSaved] = useState(false)

  const [acceptError, setAcceptError] = useState<string | null>(null)

  const [reassignEmail, setReassignEmail] = useState('')
  const [reassignError, setReassignError] = useState<string | null>(null)
  const [reassigned, setReassigned] = useState(false)

  const [collabEmail, setCollabEmail] = useState('')
  const [collabError, setCollabError] = useState<string | null>(null)
  const [collabAdded, setCollabAdded] = useState(false)
  const [removeError, setRemoveError] = useState<string | null>(null)
  const [removingId, setRemovingId] = useState<string | null>(null)

  const [noteDraft, setNoteDraft] = useState('')
  const [noteError, setNoteError] = useState<string | null>(null)

  useEffect(() => {
    setWorkflowError(null)
    setWorkflowSaved(false)
    setAcceptError(null)
    setReassignEmail('')
    setReassignError(null)
    setReassigned(false)
    setCollabEmail('')
    setCollabError(null)
    setCollabAdded(false)
    setRemoveError(null)
  }, [detail.id])

  useEffect(() => {
    setStageId(detail.stageId)
    setNextAction(detail.nextAction)
  }, [detail.id, detail.stageId, detail.nextAction])

  const canManage = detail.access === 'admin' || detail.access === 'assignedAdvisor'
  const isRevoked = detail.status === 'revoked'
  const overview = detail.mix ? dealOverviewFromSavedMix(detail.mix) : null
  const dirty = stageId !== detail.stageId || nextAction.trim() !== detail.nextAction
  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    [i18n.language],
  )
  const notes = notesQuery.data ?? []
  const hasCurrentStage = detail.pipeline.some((stage) => stage.id === detail.stageId)

  async function onAccept() {
    setAcceptError(null)
    try {
      await acceptCase.mutateAsync(detail.id)
    } catch (error) {
      setAcceptError(crmErrorKey(error))
    }
  }

  async function onSaveWorkflow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setWorkflowError(null)
    setWorkflowSaved(false)
    if (!dirty) return
    const patch: { id: string; stageId?: string; nextAction?: string } = { id: detail.id }
    if (stageId !== detail.stageId) patch.stageId = stageId
    if (nextAction.trim() !== detail.nextAction) patch.nextAction = nextAction.trim()
    try {
      await updateCase.mutateAsync(patch)
      setWorkflowSaved(true)
    } catch (error) {
      setWorkflowError(crmErrorKey(error))
    }
  }

  async function onReassign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setReassignError(null)
    setReassigned(false)
    const email = reassignEmail.trim()
    if (!email) return
    try {
      await reassignCase.mutateAsync({ id: detail.id, assignedAdvisorEmail: email })
      setReassignEmail('')
      setReassigned(true)
      if (detail.access === 'assignedAdvisor') onCaseLeft()
    } catch (error) {
      setReassignError(crmErrorKey(error))
    }
  }

  async function onAddCollaborator(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCollabError(null)
    setCollabAdded(false)
    const email = collabEmail.trim()
    if (!email) return
    try {
      await addCollaborator.mutateAsync({ id: detail.id, advisorEmail: email })
      setCollabEmail('')
      setCollabAdded(true)
    } catch (error) {
      setCollabError(crmErrorKey(error))
    }
  }

  async function onRemoveCollaborator(advisorId: string, isSelf: boolean) {
    setRemoveError(null)
    setRemovingId(advisorId)
    try {
      await removeCollaborator.mutateAsync({ id: detail.id, advisorId })
      if (isSelf && detail.access === 'collaborator') onCaseLeft()
    } catch (error) {
      setRemoveError(crmErrorKey(error))
    } finally {
      setRemovingId(null)
    }
  }

  async function onAddNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNoteError(null)
    const body = noteDraft.trim()
    if (!body) return
    try {
      await addNote.mutateAsync(body)
      setNoteDraft('')
    } catch (error) {
      setNoteError(crmErrorKey(error))
    }
  }

  const viewerLower = viewerEmail.trim().toLowerCase()

  return (
    <div className="flex flex-col gap-6" data-testid="crm-case-detail">
      <section className={SECTION_CLASS}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs text-ink-muted">{t('crm.detailHeading')}</p>
            <h2 className="mt-1 text-xl font-semibold text-ink" data-testid="crm-case-client">
              {detail.clientName ?? detail.clientEmail ?? t('crm.clientLabel')}
            </h2>
            {detail.clientName && detail.clientEmail && (
              <p className="mt-0.5 break-all text-start text-sm text-ink-muted" dir="ltr">
                {detail.clientEmail}
              </p>
            )}
            <p className="mt-1 text-sm text-ink-muted" data-testid="crm-case-mix-label">
              {detail.mixLabel ?? detail.mix?.label ?? detail.mixId}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className="rounded-full border border-line-soft bg-surface-soft px-2.5 py-0.5 text-xs font-medium text-ink"
                data-testid="crm-case-status"
              >
                {t(STATUS_KEY[detail.status] ?? 'crm.statusPending')}
              </span>
              <span
                className="rounded-full border border-line-soft bg-surface-page px-2.5 py-0.5 text-xs text-ink-muted"
                data-testid="crm-case-access"
              >
                {t(ACCESS_KEY[detail.access] ?? 'crm.accessCollaborator')}
              </span>
            </div>
          </div>
        </div>

        {detail.status === 'pending' && detail.access === 'assignedAdvisor' && (
          <div className="mt-4 rounded-xl border border-line-soft bg-surface-soft p-4">
            <p className="text-sm leading-relaxed text-ink">{t('crm.pendingAcceptHint')}</p>
            {acceptError && (
              <div className="mt-2">
                <FieldError message={t(acceptError)} testId="crm-accept-error" />
              </div>
            )}
            <div className="mt-3 flex justify-start">
              <button
                type="button"
                onClick={() => void onAccept()}
                disabled={acceptCase.isPending}
                aria-busy={acceptCase.isPending}
                className={PRIMARY_BUTTON_CLASS}
                data-testid="crm-accept"
              >
                {t(acceptCase.isPending ? 'crm.accepting' : 'crm.accept')}
              </button>
            </div>
          </div>
        )}
      </section>

      <section className={SECTION_CLASS} data-testid="crm-case-deal">
        <h3 className="text-base font-semibold text-ink">{t('crm.dealHeading')}</h3>
        {!detail.mix || !overview ? (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-line-soft bg-surface-soft px-3 py-2 text-sm text-ink"
            data-testid="crm-mix-missing"
          >
            {t('crm.mixMissing')}
          </p>
        ) : (
          <>
            <p className="mt-1 text-xs text-ink-muted">{t('crm.mixLiveHint')}</p>
            {!overview.hasScenario && (
              <p
                role="note"
                className="mt-3 rounded-lg border border-line-soft bg-surface-soft px-3 py-2 text-xs leading-relaxed text-ink"
              >
                {t('caseWorkspace.legacyScenarioNote')}
              </p>
            )}
            {!overview.valid && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-line-soft bg-surface-soft px-3 py-2 text-xs leading-relaxed text-ink"
                data-testid="crm-deal-invalid"
              >
                {t('caseWorkspace.invalidMixWarning')}
              </p>
            )}
            <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-xs text-ink-muted">{t('caseWorkspace.propertyValue')}</dt>
                <dd className="mt-1 text-lg font-bold text-ink tabular-nums" data-testid="crm-deal-property">
                  {overview.propertyValue !== null
                    ? formatCurrency(overview.propertyValue)
                    : t('caseWorkspace.notEntered')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('caseWorkspace.equity')}</dt>
                <dd className="mt-1 text-lg font-bold text-ink tabular-nums" data-testid="crm-deal-equity">
                  {overview.equity !== null
                    ? formatCurrency(overview.equity)
                    : t('caseWorkspace.notEntered')}
                </dd>
                {overview.equitySource === 'derived' && (
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {t('caseWorkspace.equityDerivedNote')}
                  </p>
                )}
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('caseWorkspace.income')}</dt>
                <dd className="mt-1 text-lg font-bold text-ink tabular-nums" data-testid="crm-deal-income">
                  {overview.income !== null
                    ? formatCurrency(overview.income)
                    : t('caseWorkspace.notEntered')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('caseWorkspace.mortgageAmount')}</dt>
                <dd className="mt-1 text-lg font-bold text-ink tabular-nums" data-testid="crm-deal-loan">
                  {formatCurrency(overview.requestedLoan)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('caseWorkspace.monthlyPayment')}</dt>
                <dd className="mt-1 text-lg font-bold text-ink tabular-nums" data-testid="crm-deal-payment">
                  {formatCurrency(overview.monthlyPayment)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">{t('caseWorkspace.purpose')}</dt>
                <dd className="mt-1 text-lg font-bold text-ink" data-testid="crm-deal-purpose">
                  {overview.purpose
                    ? t(PURPOSE_KEY[overview.purpose])
                    : t('caseWorkspace.notEntered')}
                </dd>
              </div>
            </dl>
            <div className="mt-5">
              <h4 className="text-sm font-semibold text-ink">
                {t('caseWorkspace.tracksHeading')}
              </h4>
              <ul className="mt-2 flex flex-col gap-1.5" data-testid="crm-deal-tracks">
                {overview.tracks.map((track, index) => (
                  <li
                    key={index}
                    className="rounded-lg border border-line-soft bg-surface-page px-3 py-2 text-sm text-ink"
                  >
                    {t('caseWorkspace.trackLine', {
                      type: t(`calculator.trackTypes.${track.type}`),
                      amount: formatCurrency(track.amount),
                      rate: formatRatePercent(track.annualRatePercent),
                      term: t('caseWorkspace.trackTerm', { count: track.years }),
                    })}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </section>

      <section className={SECTION_CLASS} data-testid="crm-case-workflow">
        <h3 className="text-base font-semibold text-ink">{t('crm.workflowHeading')}</h3>
        {canManage ? (
          <>
            <form onSubmit={onSaveWorkflow} className="mt-4 flex flex-col gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm text-ink-muted">
                  <span>{t('crm.stageLabel')}</span>
                  <FlipSelect
                    value={stageId}
                    onChange={(value) => {
                      setStageId(value)
                      setWorkflowSaved(false)
                    }}
                    className={INPUT_CLASS}
                    testId="crm-stage-select"
                  >
                    {!hasCurrentStage && (
                      <option value={detail.stageId}>
                        {stageLabel(detail.stageId, detail.stageName, (key) => t(key))}
                      </option>
                    )}
                    {detail.pipeline.map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {stageLabel(stage.id, stage.name, (key) => t(key))}
                      </option>
                    ))}
                  </FlipSelect>
                </label>
                <label className="flex flex-col gap-1 text-sm text-ink-muted">
                  <span>{t('crm.nextActionLabel')}</span>
                  <input
                    type="text"
                    maxLength={200}
                    value={nextAction}
                    onChange={(event) => {
                      setNextAction(event.target.value)
                      setWorkflowSaved(false)
                    }}
                    placeholder={t('crm.nextActionPlaceholder')}
                    className={INPUT_CLASS}
                    data-testid="crm-next-action-input"
                  />
                </label>
              </div>
              {workflowError && (
                <FieldError message={t(workflowError)} testId="crm-workflow-error" />
              )}
              {workflowSaved && (
                <p role="status" className="text-sm text-ink" data-testid="crm-workflow-saved">
                  {t('crm.workflowSaved')}
                </p>
              )}
              <div className="flex justify-start">
                <button
                  type="submit"
                  disabled={!dirty || updateCase.isPending}
                  aria-busy={updateCase.isPending}
                  className={PRIMARY_BUTTON_CLASS}
                  data-testid="crm-workflow-save"
                >
                  {t(updateCase.isPending ? 'crm.savingWorkflow' : 'crm.saveWorkflow')}
                </button>
              </div>
            </form>

            {!isRevoked && (
              <div className="mt-5 border-t border-line-soft pt-4">
                <h4 className="text-sm font-semibold text-ink">{t('crm.reassignHeading')}</h4>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  {t('crm.reassignHint')}
                </p>
                <form onSubmit={onReassign} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                  <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-ink-muted">
                    <span>{t('crm.reassignEmailLabel')}</span>
                    <input
                      type="email"
                      dir="ltr"
                      maxLength={254}
                      value={reassignEmail}
                      onChange={(event) => {
                        setReassignEmail(event.target.value)
                        setReassigned(false)
                      }}
                      placeholder={t('caseWorkspace.share.emailPlaceholder')}
                      className={`${INPUT_CLASS} text-start`}
                      data-testid="crm-reassign-email"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={!reassignEmail.trim() || reassignCase.isPending}
                    aria-busy={reassignCase.isPending}
                    className={`${SECONDARY_BUTTON_CLASS} shrink-0`}
                    data-testid="crm-reassign-submit"
                  >
                    {t(reassignCase.isPending ? 'crm.reassigning' : 'crm.reassignSubmit')}
                  </button>
                </form>
                {reassignError && (
                  <div className="mt-2">
                    <FieldError message={t(reassignError)} testId="crm-reassign-error" />
                  </div>
                )}
                {reassigned && (
                  <p role="status" className="mt-2 text-sm text-ink" data-testid="crm-reassign-success">
                    {t('crm.reassigned')}
                  </p>
                )}
              </div>
            )}
          </>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-ink-muted" data-testid="crm-workflow-readonly">
            {t('crm.readOnlyWorkflowHint')}
          </p>
        )}
      </section>

      <section className={SECTION_CLASS} data-testid="crm-case-collaborators">
        <h3 className="text-base font-semibold text-ink">{t('crm.collaboratorsHeading')}</h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          {t('crm.collaboratorsHint')}
        </p>
        {detail.collaborators.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted" data-testid="crm-collaborators-empty">
            {t('crm.collaboratorsEmpty')}
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {detail.collaborators.map((collaborator) => {
              const isSelf =
                detail.access === 'collaborator' &&
                collaborator.email?.toLowerCase() === viewerLower
              const canRemove = canManage || isSelf
              return (
                <li
                  key={collaborator.id}
                  className="flex flex-col gap-2 rounded-xl border border-line-soft bg-surface-page p-3 sm:flex-row sm:items-center sm:justify-between"
                  data-testid="crm-collaborator-row"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {collaborator.name ?? collaborator.email ?? collaborator.id}
                      {isSelf && (
                        <span className="ms-2 text-xs text-ink-muted">
                          ({t('crm.collaboratorYou')})
                        </span>
                      )}
                    </p>
                    {collaborator.name && collaborator.email && (
                      <p className="text-start text-xs text-ink-muted" dir="ltr">
                        {collaborator.email}
                      </p>
                    )}
                  </div>
                  {canRemove && !isRevoked && (
                    <button
                      type="button"
                      onClick={() => void onRemoveCollaborator(collaborator.id, isSelf)}
                      disabled={removingId === collaborator.id}
                      className={SECONDARY_BUTTON_CLASS}
                      data-testid="crm-collaborator-remove"
                    >
                      {t(
                        removingId === collaborator.id
                          ? 'crm.collaboratorRemoving'
                          : isSelf
                            ? 'crm.collaboratorLeave'
                            : 'crm.collaboratorRemove',
                      )}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {removeError && (
          <div className="mt-2">
            <FieldError message={t(removeError)} testId="crm-collaborator-remove-error" />
          </div>
        )}
        {canManage && !isRevoked && (
          <form onSubmit={onAddCollaborator} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-ink-muted">
              <span>{t('crm.collaboratorAddLabel')}</span>
              <input
                type="email"
                dir="ltr"
                maxLength={254}
                value={collabEmail}
                onChange={(event) => {
                  setCollabEmail(event.target.value)
                  setCollabAdded(false)
                }}
                placeholder={t('crm.collaboratorEmailPlaceholder')}
                className={`${INPUT_CLASS} text-start`}
                data-testid="crm-collaborator-email"
              />
            </label>
            <button
              type="submit"
              disabled={!collabEmail.trim() || addCollaborator.isPending}
              className={`${SECONDARY_BUTTON_CLASS} shrink-0`}
              data-testid="crm-collaborator-add"
            >
              {t(addCollaborator.isPending ? 'crm.collaboratorAdding' : 'crm.collaboratorAdd')}
            </button>
          </form>
        )}
        {collabError && (
          <div className="mt-2">
            <FieldError message={t(collabError)} testId="crm-collaborator-error" />
          </div>
        )}
        {collabAdded && (
          <p role="status" className="mt-2 text-sm text-ink" data-testid="crm-collaborator-added">
            {t('crm.collaboratorAdded')}
          </p>
        )}
      </section>

      <section className={SECTION_CLASS} data-testid="crm-case-history">
        <h3 className="text-base font-semibold text-ink">{t('crm.historyHeading')}</h3>
        <ol className="mt-3 flex flex-col gap-2">
          {detail.history.map((entry, index) => {
            const action = t(HISTORY_KEY[entry.action] ?? 'crm.historyCreated')
            const stageEntry =
              entry.action === 'stageChanged' && entry.detail
                ? detail.pipeline.find((stage) => stage.id === entry.detail)
                : undefined
            const detailText =
              entry.action === 'stageChanged' && entry.detail
                ? ` ~ ${stageLabel(entry.detail, stageEntry?.name ?? null, (key) => t(key))}`
                : ''
            return (
              <li
                key={`${entry.at}-${entry.action}-${index}`}
                className="rounded-lg border border-line-soft bg-surface-page px-3 py-2 text-sm text-ink"
                data-testid="crm-history-entry"
              >
                <span className="font-medium">{action}</span>
                {detailText}
                <span className="ms-2 text-xs text-ink-muted">
                  {t(HISTORY_ROLE_KEY[entry.actorRole] ?? 'crm.historyByAdvisor')}
                  {' ~ '}
                  <time dateTime={entry.at}>{dateFormatter.format(new Date(entry.at))}</time>
                </span>
              </li>
            )
          })}
        </ol>
      </section>

      <CaseTasksPanel caseId={detail.id} pipeline={detail.pipeline} />

      <CaseDocumentsPanel caseId={detail.id} />

      <CaseBankLettersPanel caseId={detail.id} />

      <CaseSurveysPanel caseId={detail.id} />

      <section className={SECTION_CLASS} data-testid="crm-case-notes">
        <h3 className="text-base font-semibold text-ink">{t('crm.notesHeading')}</h3>
        <p className="mt-1 text-xs text-ink-muted">{t('crm.notesHint')}</p>

        {!isRevoked && (
          <form onSubmit={onAddNote} className="mt-4 flex flex-col gap-2">
            <label className="flex flex-col gap-1 text-sm text-ink-muted">
              <span>{t('crm.noteAdd')}</span>
              <textarea
                rows={3}
                maxLength={2000}
                value={noteDraft}
                onChange={(event) => setNoteDraft(event.target.value)}
                placeholder={t('crm.notePlaceholder')}
                className={`${INPUT_CLASS} resize-y`}
                data-testid="crm-note-input"
              />
            </label>
            {noteError && <FieldError message={t(noteError)} testId="crm-note-error" />}
            <div className="flex justify-start">
              <button
                type="submit"
                disabled={!noteDraft.trim() || addNote.isPending}
                aria-busy={addNote.isPending}
                className={PRIMARY_BUTTON_CLASS}
                data-testid="crm-note-add"
              >
                {t(addNote.isPending ? 'crm.noteAdding' : 'crm.noteAdd')}
              </button>
            </div>
          </form>
        )}

        <div className="mt-5 border-t border-line-soft pt-4">
          {notesQuery.isPending && (
            <LoadingIndicator
              testId="crm-notes-loading"
              label={t('crm.notesLoading')}
              className="w-full"
            />
          )}
          {notesQuery.isError && (
            <p role="alert" className="text-sm text-danger" data-testid="crm-notes-load-error">
              {t('crm.notesLoadError')}
            </p>
          )}
          {!notesQuery.isPending && !notesQuery.isError && notes.length === 0 && (
            <p className="text-sm text-ink-muted" data-testid="crm-notes-empty">
              {t('crm.notesEmpty')}
            </p>
          )}
          <ul className="flex flex-col gap-3">
            {notes.map((note) => (
              <li
                key={note.id}
                className="rounded-xl border border-line-soft bg-surface-page p-4"
                data-testid="crm-note"
              >
                <p className="whitespace-pre-wrap text-sm text-ink">{note.body}</p>
                <p className="mt-2 text-xs text-ink-muted">
                  {t(
                    note.authorIsYou
                      ? 'crm.noteByYou'
                      : note.authorIsClient
                        ? 'crm.noteByClient'
                        : 'crm.noteByAdvisor',
                  )}
                  {' ~ '}
                  <time dateTime={note.createdAt}>
                    {dateFormatter.format(new Date(note.createdAt))}
                  </time>
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
