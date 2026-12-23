'use client'

import { useTranslation } from 'react-i18next'
import { useClientCaseShares } from './api'
import { CaseBankLettersPanel } from './CaseBankLettersPanel'

/**
 * Client view of approved bank letters on every share of one saved mix.
 * Revoked shares stay visible here because the client keeps access to their
 * own approved letters after an advisor is revoked; the server enforces that
 * access and hides drafts from clients on every call.
 */
export function ClientBankLettersPanel({ mixId }: { mixId: string }) {
  const { t } = useTranslation()
  const sharesQuery = useClientCaseShares(true)
  const shares = (sharesQuery.data ?? []).filter((share) => share.mixId === mixId)
  if (sharesQuery.isPending || sharesQuery.isError || shares.length === 0) return null

  return (
    <div className="flex flex-col gap-4" data-testid="client-bank-letters-panel">
      {shares.map((share) => (
        <div key={share.id} className="flex flex-col gap-2">
          <p className="text-xs text-ink-muted" data-testid="client-bank-letters-advisor">
            {share.advisorEmail ?? share.advisorName ?? t('crm.clientLabel')}
          </p>
          <CaseBankLettersPanel caseId={share.id} variant="client" />
        </div>
      ))}
    </div>
  )
}
