'use client'

import { useTranslation } from 'react-i18next'
import { FaSignOutAlt } from 'react-icons/fa'
import { authClient } from '@/lib/auth-client'
import { useRouter } from '@/router'
import { DealWorkspace } from '@/features/cases/DealWorkspace'
import { AdvisorCrmWorkspace } from '@/features/crm/AdvisorCrmWorkspace'

/**
 * The body of a gated segment (/client and /advisor). The server page already
 * verified the session and role; this component owns the signed-in chrome
 * (title, account email, sign out) and picks the area's workspace.
 *
 * /client shows the signed-in account's own saved mixes, notes, sharing and
 * support tickets. /advisor shows the advisor CRM workspace; every CRM read
 * and write is still authorized on the server from the session.
 */
export function GatedArea({
  area,
  email,
  role = 'client',
}: {
  area: 'advisor' | 'client'
  email: string
  role?: 'client' | 'advisor' | 'admin'
}) {
  const { t, i18n } = useTranslation()
  const router = useRouter()

  const title = area === 'advisor' ? t('auth.advisorTitle') : t('auth.clientTitle')
  const body = area === 'advisor' ? t('auth.advisorBody') : t('auth.clientBody')

  async function signOut() {
    await authClient.signOut()
    router.push('/')
  }

  return (
    <div
      className="below-chrome min-h-screen bg-surface-page px-4 pb-20 pt-28"
      dir={i18n.dir()}
      data-testid="gated-area"
    >
      <div className="mx-auto w-full max-w-6xl">
        <header className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h1
                className="text-2xl font-semibold text-ink sm:text-3xl"
                data-testid="gated-title"
              >
                {title}
              </h1>
              <p className="mt-2 text-ink-muted" data-testid="gated-body">
                {body}
              </p>
              <p className="mt-3 text-sm text-ink-muted" data-testid="gated-session">
                {t('auth.signedInAs')} <bdi dir="ltr">{email}</bdi>
              </p>
            </div>
            <button
              type="button"
              data-testid="gated-sign-out"
              onClick={signOut}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-raised px-4 py-2 font-medium text-ink transition-colors hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card"
            >
              <FaSignOutAlt aria-hidden="true" />
              {t('auth.signOut')}
            </button>
          </div>
        </header>

        {/* The shell already owns the document's <main> landmark, so this
            section is a plain container rather than a nested <main>. */}
        <div className="mt-6">
          {area === 'advisor' ? (
            <AdvisorCrmWorkspace email={email} role={role} />
          ) : (
            <DealWorkspace email={email} area="client" />
          )}
        </div>
      </div>
    </div>
  )
}
