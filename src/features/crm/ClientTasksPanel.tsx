'use client'

import { useTranslation } from 'react-i18next'
import { useClientCaseShares } from './api'
import { CaseTasksPanel } from './CaseTasksPanel'

/**
 * Client read-only view of advisor tasks on the shares of one saved mix.
 * Revoked shares are hidden. The per-case task request enforces ownership on
 * the server, so a client can only read tasks on their own case.
 */
export function ClientTasksPanel({ mixId }: { mixId: string }) {
  const { t } = useTranslation()
  const sharesQuery = useClientCaseShares(true)
  const shares = (sharesQuery.data ?? []).filter(
    (share) => share.mixId === mixId && share.status !== 'revoked',
  )
  if (sharesQuery.isPending || sharesQuery.isError || shares.length === 0) return null

  return (
    <div className="flex flex-col gap-4" data-testid="client-tasks">
      {shares.map((share) => (
        <div key={share.id} className="flex flex-col gap-2">
          <p className="text-xs text-ink-muted" data-testid="client-tasks-advisor">
            {share.advisorEmail ?? share.advisorName ?? t('crm.clientLabel')}
          </p>
          <CaseTasksPanel caseId={share.id} pipeline={[]} variant="client" />
        </div>
      ))}
    </div>
  )
}
