'use client'

import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldError } from '@/components/ui/FieldError'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { useClientMixOptions, useCreateAdvisorCase } from './api'
import { crmErrorKey } from './errors'

/**
 * Admin-only case creation: look up a client by email, choose one of their
 * saved mixes and assign the case to an advisor. The server re-checks the
 * admin role and all target accounts.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-ink outline-none transition-colors hover:border-ink focus:border-ink'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const SECONDARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

const PRIMARY_BUTTON_CLASS = `inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface-soft px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`

export function AdminCaseCreate({ onCreated }: { onCreated?: (caseId: string) => void }) {
  const { t } = useTranslation()
  const [clientEmail, setClientEmail] = useState('')
  const [lookupEmail, setLookupEmail] = useState<string | null>(null)
  const [mixId, setMixId] = useState('')
  const [advisorEmail, setAdvisorEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const optionsQuery = useClientMixOptions(lookupEmail)
  const createCase = useCreateAdvisorCase()

  function onLookup() {
    setError(null)
    setSuccess(false)
    setMixId('')
    const email = clientEmail.trim()
    if (!email) return
    if (email === lookupEmail) {
      void optionsQuery.refetch()
    } else {
      setLookupEmail(email)
    }
  }

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSuccess(false)
    if (!clientEmail.trim() || !mixId || !advisorEmail.trim()) {
      setError('crm.errors.invalid')
      return
    }
    try {
      const result = await createCase.mutateAsync({
        mixId,
        advisorEmail: advisorEmail.trim(),
        clientEmail: lookupEmail ?? clientEmail.trim(),
      })
      setSuccess(true)
      setMixId('')
      setAdvisorEmail('')
      onCreated?.(result.case.id)
    } catch (createError) {
      setError(crmErrorKey(createError))
    }
  }

  const options = optionsQuery.data

  return (
    <section
      className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6"
      data-testid="crm-admin-create"
    >
      <h2 className="text-lg font-semibold text-ink">{t('crm.adminCreateHeading')}</h2>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        {t('crm.adminCreateHint')}
      </p>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-ink-muted">
          <span>{t('crm.adminClientEmailLabel')}</span>
          <input
            type="email"
            dir="ltr"
            maxLength={254}
            value={clientEmail}
            onChange={(event) => {
              setClientEmail(event.target.value)
              setLookupEmail(null)
              setMixId('')
              setError(null)
              setSuccess(false)
            }}
            placeholder={t('caseWorkspace.share.emailPlaceholder')}
            className={`${INPUT_CLASS} text-start`}
            data-testid="crm-admin-client-email"
          />
        </label>
        <button
          type="button"
          onClick={onLookup}
          disabled={!clientEmail.trim() || optionsQuery.isFetching}
          aria-busy={optionsQuery.isFetching}
          className={`${SECONDARY_BUTTON_CLASS} shrink-0`}
          data-testid="crm-admin-load-mixes"
        >
          {t(optionsQuery.isFetching ? 'crm.adminLoadingMixes' : 'crm.adminLoadMixes')}
        </button>
      </div>

      {optionsQuery.isError && (
        <div className="mt-3">
          <FieldError
            message={t(crmErrorKey(optionsQuery.error))}
            testId="crm-admin-mixes-error"
          />
        </div>
      )}

      {options && (
        <form onSubmit={onCreate} className="mt-4 border-t border-line-soft pt-4">
          <p className="text-sm font-medium text-ink" data-testid="crm-admin-client-found">
            {options.client.name ? (
              <>
                {options.client.name} · <bdi dir="ltr">{options.client.email}</bdi>
              </>
            ) : (
              <bdi dir="ltr">{options.client.email}</bdi>
            )}
          </p>
          {options.mixes.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted" data-testid="crm-admin-no-mixes">
              {t('crm.adminNoMixes')}
            </p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm text-ink-muted">
                <span>{t('crm.adminMixLabel')}</span>
                <FlipSelect
                  value={mixId}
                  onChange={setMixId}
                  className={INPUT_CLASS}
                  testId="crm-admin-mix-select"
                >
                  <option value="">{t('crm.adminMixLabel')}</option>
                  {options.mixes.map((mix) => (
                    <option key={mix.id} value={mix.id}>
                      {mix.label}
                    </option>
                  ))}
                </FlipSelect>
              </label>
              <label className="flex flex-col gap-1 text-sm text-ink-muted">
                <span>{t('crm.adminAdvisorEmailLabel')}</span>
                <input
                  type="email"
                  dir="ltr"
                  maxLength={254}
                  value={advisorEmail}
                  onChange={(event) => setAdvisorEmail(event.target.value)}
                  placeholder={t('caseWorkspace.share.emailPlaceholder')}
                  className={`${INPUT_CLASS} text-start`}
                  data-testid="crm-admin-advisor-email"
                />
              </label>
            </div>
          )}

          {error && (
            <div className="mt-3">
              <FieldError message={t(error)} testId="crm-admin-create-error" />
            </div>
          )}
          {success && (
            <p role="status" className="mt-3 text-sm text-ink" data-testid="crm-admin-create-success">
              {t('crm.adminCreated')}
            </p>
          )}
          {options.mixes.length > 0 && (
            <div className="mt-4 flex justify-start">
              <button
                type="submit"
                disabled={!mixId || !advisorEmail.trim() || createCase.isPending}
                aria-busy={createCase.isPending}
                className={PRIMARY_BUTTON_CLASS}
                data-testid="crm-admin-create-submit"
              >
                {t(createCase.isPending ? 'crm.adminCreating' : 'crm.adminCreateSubmit')}
              </button>
            </div>
          )}
        </form>
      )}
    </section>
  )
}
