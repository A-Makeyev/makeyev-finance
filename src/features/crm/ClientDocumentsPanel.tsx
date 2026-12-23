'use client'

import { useTranslation } from 'react-i18next'
import { useClientCaseShares } from './api'
import { CaseDocumentsPanel } from './CaseDocumentsPanel'

/**
 * Client view of the document checklist on every share of one saved mix.
 * Revoked shares stay visible here because the client keeps access to their
 * own requested documents and uploaded files after an advisor is revoked; the
 * server enforces that access on every call.
 */
export function ClientDocumentsPanel({ mixId }: { mixId: string }) {
  const { t } = useTranslation()
  const sharesQuery = useClientCaseShares(true)
  const shares = (sharesQuery.data ?? []).filter((share) => share.mixId === mixId)
  if (sharesQuery.isPending || sharesQuery.isError || shares.length === 0) return null

  return (
    <div className="flex flex-col gap-4" data-testid="client-documents">
      {shares.map((share) => (
        <div key={share.id} className="flex flex-col gap-2">
          <p className="text-xs text-ink-muted" data-testid="client-documents-advisor">
            {share.advisorEmail ?? share.advisorName ?? t('crm.clientLabel')}
          </p>
          <CaseDocumentsPanel caseId={share.id} variant="client" />
        </div>
      ))}
    </div>
  )
}
