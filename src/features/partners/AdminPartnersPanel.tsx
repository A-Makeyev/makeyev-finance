'use client'

import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { AppModal } from '@/components/ui/AppModal'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { FieldError } from '@/components/ui/FieldError'
import { FlipSelect } from '@/components/ui/FlipSelect'
import { LoadingIndicator } from '@/components/ui/LoadingIndicator'
import { PendingContent } from '@/components/ui/PendingContent'
import { PARTNER_CATEGORIES } from '@/lib/partners'
import {
  useAdminPartners,
  useAdminReferrals,
  useCreatePartner,
  useDeletePartner,
  useUpdatePartner,
  useUpdateReferralStatus,
} from './api'
import type {
  AdminReferralStatus,
  Partner,
  PartnerCategory,
  PartnerInput,
  PartnerReferral,
} from './types'

/**
 * Admin-only partner directory management and referral queue (Step 40).
 *
 * The server re-checks the admin role on every call. Internal notes are
 * admin-only and never appear in the public directory response. Withdrawn
 * referrals are shown without contact details because withdrawal cleared them.
 */

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-page px-3 py-2 text-sm text-ink placeholder:text-ink-muted outline-none transition-colors hover:border-ink focus:border-ink'
const PRIMARY_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-surface-page transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50'
const SECONDARY_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-lg border border-line-strong bg-surface-raised px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-50'
const DANGER_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-lg border border-line-soft bg-surface-card px-3 py-1.5 text-sm font-semibold text-danger transition-colors hover:border-danger disabled:cursor-not-allowed disabled:opacity-50'
const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card'

const REFERRAL_ACTIONS: Array<{ status: AdminReferralStatus; labelKey: string }> = [
  { status: 'requested', labelKey: 'partners.admin.markRequested' },
  { status: 'contacted', labelKey: 'partners.admin.markContacted' },
  { status: 'closed', labelKey: 'partners.admin.markClosed' },
]

function formatTimestamp(value: string, locale: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(date)
}

function trimOrNull(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

interface PartnerFormState {
  name: string
  category: PartnerCategory
  serviceRegion: string
  specialty: string
  contactEmail: string
  phone: string
  website: string
  affiliate: boolean
  affiliateTerms: string
  internalNotes: string
  enabled: boolean
}

function emptyPartnerForm(): PartnerFormState {
  return {
    name: '',
    category: PARTNER_CATEGORIES[0],
    serviceRegion: '',
    specialty: '',
    contactEmail: '',
    phone: '',
    website: '',
    affiliate: false,
    affiliateTerms: '',
    internalNotes: '',
    enabled: true,
  }
}

function partnerToForm(partner: Partner): PartnerFormState {
  return {
    name: partner.name,
    category: partner.category,
    serviceRegion: partner.serviceRegion ?? '',
    specialty: partner.specialty ?? '',
    contactEmail: partner.contactEmail ?? '',
    phone: partner.phone ?? '',
    website: partner.website ?? '',
    affiliate: partner.affiliate,
    affiliateTerms: partner.affiliateTerms ?? '',
    internalNotes: partner.internalNotes ?? '',
    enabled: partner.enabled,
  }
}

function PartnerFormModal({
  editing,
  onClose,
  onSaved,
}: {
  editing: Partner | null
  onClose: () => void
  onSaved: () => void
}) {
  const { t, i18n } = useTranslation()
  const createMutation = useCreatePartner()
  const updateMutation = useUpdatePartner()
  const [form, setForm] = useState<PartnerFormState>(() =>
    editing ? partnerToForm(editing) : emptyPartnerForm(),
  )
  const [error, setError] = useState<string | null>(null)
  const pending = createMutation.isPending || updateMutation.isPending

  function updateField<K extends keyof PartnerFormState>(key: K, value: PartnerFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!form.name.trim() || (form.affiliate && !form.affiliateTerms.trim())) {
      setError(t('partners.admin.saveError'))
      return
    }
    const input: PartnerInput = {
      name: form.name.trim(),
      category: form.category,
      serviceRegion: trimOrNull(form.serviceRegion),
      specialty: trimOrNull(form.specialty),
      contactEmail: trimOrNull(form.contactEmail)?.toLowerCase() ?? null,
      phone: trimOrNull(form.phone),
      website: trimOrNull(form.website),
      affiliate: form.affiliate,
      affiliateTerms: form.affiliate ? trimOrNull(form.affiliateTerms) : null,
      internalNotes: trimOrNull(form.internalNotes),
      enabled: form.enabled,
    }
    try {
      if (editing) {
        await updateMutation.mutateAsync({ id: editing.id, ...input })
      } else {
        await createMutation.mutateAsync(input)
      }
      onSaved()
    } catch {
      setError(t('partners.admin.saveError'))
    }
  }

  return (
    <AppModal
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      dir={i18n.dir()}
      testId="admin-partner-modal"
      contentClassName="max-w-[640px]"
    >
      <form onSubmit={onSubmit} className="p-6" noValidate>
        <h3 className="mb-4 pe-10 text-lg font-bold text-ink">
          {editing ? t('partners.admin.editTitle') : t('partners.admin.addTitle')}
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium text-ink-muted sm:col-span-2">
            <span className="mb-1 block">{t('partners.admin.nameLabel')}</span>
            <input
              type="text"
              maxLength={100}
              value={form.name}
              onChange={(event) => updateField('name', event.target.value)}
              placeholder={t('partners.admin.namePlaceholder')}
              className={INPUT_CLASS}
              data-testid="admin-partner-name"
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            <span className="mb-1 block">{t('partners.admin.categoryLabel')}</span>
            <FlipSelect
              value={form.category}
              onChange={(value) => updateField('category', value as PartnerCategory)}
              className={INPUT_CLASS}
              testId="admin-partner-category"
            >
              {PARTNER_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {t(`partners.categories.${category}`)}
                </option>
              ))}
            </FlipSelect>
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            <span className="mb-1 block">{t('partners.admin.serviceRegionLabel')}</span>
            <input
              type="text"
              maxLength={100}
              value={form.serviceRegion}
              onChange={(event) => updateField('serviceRegion', event.target.value)}
              className={INPUT_CLASS}
              data-testid="admin-partner-region"
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            <span className="mb-1 block">{t('partners.admin.specialtyLabel')}</span>
            <input
              type="text"
              maxLength={160}
              value={form.specialty}
              onChange={(event) => updateField('specialty', event.target.value)}
              className={INPUT_CLASS}
              data-testid="admin-partner-specialty"
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            <span className="mb-1 block">{t('partners.admin.contactEmailLabel')}</span>
            <input
              type="email"
              dir="ltr"
              maxLength={254}
              value={form.contactEmail}
              onChange={(event) => updateField('contactEmail', event.target.value)}
              className={`${INPUT_CLASS} text-start`}
              data-testid="admin-partner-email"
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            <span className="mb-1 block">{t('partners.admin.phoneLabel')}</span>
            <input
              type="tel"
              dir="ltr"
              maxLength={40}
              value={form.phone}
              onChange={(event) => updateField('phone', event.target.value)}
              className={`${INPUT_CLASS} text-start`}
              data-testid="admin-partner-phone"
            />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            <span className="mb-1 block">{t('partners.admin.websiteLabel')}</span>
            <input
              type="url"
              dir="ltr"
              maxLength={300}
              value={form.website}
              onChange={(event) => updateField('website', event.target.value)}
              placeholder={t('partners.admin.websitePlaceholder')}
              className={`${INPUT_CLASS} text-start`}
              data-testid="admin-partner-website"
            />
          </label>
          <label className="flex items-start gap-2 rounded-lg border border-line-soft bg-surface-soft p-3 text-sm text-ink sm:col-span-2">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(event) => updateField('enabled', event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-soft-blue"
              data-testid="admin-partner-enabled"
            />
            <span className="text-xs leading-relaxed">{t('partners.admin.enabledLabel')}</span>
          </label>
          <label className="flex items-start gap-2 rounded-lg border border-line-soft bg-surface-soft p-3 text-sm text-ink sm:col-span-2">
            <input
              type="checkbox"
              checked={form.affiliate}
              onChange={(event) => updateField('affiliate', event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-soft-blue"
              data-testid="admin-partner-affiliate"
            />
            <span className="text-xs leading-relaxed">{t('partners.admin.affiliateLabel')}</span>
          </label>
          <label className="block text-xs font-medium text-ink-muted sm:col-span-2">
            <span className="mb-1 block">{t('partners.admin.affiliateTermsLabel')}</span>
            <textarea
              rows={2}
              maxLength={600}
              value={form.affiliateTerms}
              onChange={(event) => updateField('affiliateTerms', event.target.value)}
              className={INPUT_CLASS}
              data-testid="admin-partner-terms"
            />
            <span className="mt-1 block font-normal leading-relaxed text-ink-muted">
              {t('partners.admin.affiliateTermsHint')}
            </span>
          </label>
          <label className="block text-xs font-medium text-ink-muted sm:col-span-2">
            <span className="mb-1 block">{t('partners.admin.internalNotesLabel')}</span>
            <textarea
              rows={3}
              maxLength={1000}
              value={form.internalNotes}
              onChange={(event) => updateField('internalNotes', event.target.value)}
              className={INPUT_CLASS}
              data-testid="admin-partner-notes"
            />
          </label>
        </div>

        {error && (
          <div className="mt-3">
            <FieldError message={error} testId="admin-partner-error" />
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className={`${PRIMARY_BUTTON_CLASS} relative ${FOCUS_RING}`}
            data-testid="admin-partner-submit"
          >
            <PendingContent pending={pending}>
              {pending ? t('partners.admin.saving') : t('partners.admin.save')}
            </PendingContent>
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className={`${SECONDARY_BUTTON_CLASS} ${FOCUS_RING}`}
            data-testid="admin-partner-cancel"
          >
            {t('partners.admin.cancel')}
          </button>
        </div>
      </form>
    </AppModal>
  )
}

export function AdminPartnersPanel() {
  const { t, i18n } = useTranslation()
  const partnersQuery = useAdminPartners(true)
  const referralsQuery = useAdminReferrals(true)
  const deleteMutation = useDeletePartner()
  const statusMutation = useUpdateReferralStatus()

  const [editor, setEditor] = useState<Partner | null | undefined>(undefined)
  const [pendingDelete, setPendingDelete] = useState<Partner | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [referralError, setReferralError] = useState<string | null>(null)

  const partners = partnersQuery.data ?? []
  const referrals = referralsQuery.data ?? []

  async function confirmDelete() {
    if (!pendingDelete) return
    try {
      await deleteMutation.mutateAsync(pendingDelete.id)
      setPendingDelete(null)
      setActionError(null)
    } catch {
      setPendingDelete(null)
      setActionError(t('partners.admin.deleteError'))
    }
  }

  async function updateStatus(id: string, status: AdminReferralStatus) {
    setReferralError(null)
    try {
      await statusMutation.mutateAsync({ id, status })
    } catch {
      setReferralError(t('partners.admin.statusUpdateError'))
    }
  }

  return (
    <div className="flex flex-col gap-6" data-testid="admin-partners">
      <section className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-ink">{t('partners.admin.heading')}</h2>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-muted">
              {t('partners.admin.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditor(null)}
            className={`${PRIMARY_BUTTON_CLASS} shrink-0 ${FOCUS_RING}`}
            data-testid="admin-partner-add"
          >
            {t('partners.admin.addPartner')}
          </button>
        </div>

        <h3 className="mt-5 text-base font-semibold text-ink">
          {t('partners.admin.partnersHeading')}
        </h3>

        {actionError && (
          <div className="mt-3">
            <FieldError message={actionError} testId="admin-partner-action-error" />
          </div>
        )}
        {partnersQuery.isPending && (
          <LoadingIndicator
            testId="admin-partners-loading"
            label={t('partners.admin.partnersLoading')}
            className="mt-4 w-full"
          />
        )}
        {partnersQuery.isError && (
          <p role="alert" className="mt-4 text-sm text-danger" data-testid="admin-partners-error">
            {t('partners.admin.partnersLoadError')}
          </p>
        )}
        {!partnersQuery.isPending && !partnersQuery.isError && partners.length === 0 && (
          <p className="mt-4 text-sm text-ink-muted" data-testid="admin-partners-empty">
            {t('partners.admin.partnersEmpty')}
          </p>
        )}
        {partners.length > 0 && (
          <ul className="mt-3 grid gap-3 lg:grid-cols-2">
            {partners.map((partner) => (
              <li key={partner.id}>
                <article
                  className="flex h-full flex-col rounded-xl border border-line-soft bg-surface-raised p-4"
                  data-testid="admin-partner-card"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="break-words text-base font-semibold text-ink">
                        {partner.name}
                      </h4>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {t(`partners.categories.${partner.category}`)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <span className="rounded-full border border-line-soft bg-surface-soft px-2 py-0.5 text-[11px] font-medium text-ink">
                        {t(
                          partner.enabled
                            ? 'partners.admin.statusEnabled'
                            : 'partners.admin.statusDisabled',
                        )}
                      </span>
                      {partner.affiliate && (
                        <span className="rounded-full border border-line-soft bg-surface-soft px-2 py-0.5 text-[11px] font-medium text-ink">
                          {t('partners.directory.affiliateBadge')}
                        </span>
                      )}
                    </div>
                  </div>

                  <dl className="mt-3 flex flex-col gap-1 text-sm leading-5 text-ink-muted">
                    {partner.serviceRegion && (
                      <div className="flex gap-1">
                        <dt className="shrink-0 font-medium text-ink">
                          {t('partners.directory.serviceRegion')}:
                        </dt>
                        <dd className="min-w-0 break-words">{partner.serviceRegion}</dd>
                      </div>
                    )}
                    {partner.specialty && (
                      <div className="flex gap-1">
                        <dt className="shrink-0 font-medium text-ink">
                          {t('partners.directory.specialty')}:
                        </dt>
                        <dd className="min-w-0 break-words">{partner.specialty}</dd>
                      </div>
                    )}
                    {partner.contactEmail && (
                      <div className="flex gap-1">
                        <dt className="shrink-0 font-medium text-ink">
                          {t('partners.directory.contactEmail')}:
                        </dt>
                        <dd className="min-w-0 break-words" dir="ltr">
                          {partner.contactEmail}
                        </dd>
                      </div>
                    )}
                    {partner.phone && (
                      <div className="flex gap-1">
                        <dt className="shrink-0 font-medium text-ink">
                          {t('partners.directory.phone')}:
                        </dt>
                        <dd className="min-w-0 break-words" dir="ltr">
                          {partner.phone}
                        </dd>
                      </div>
                    )}
                    {partner.website && (
                      <div className="flex gap-1">
                        <dt className="shrink-0 font-medium text-ink">
                          {t('partners.directory.website')}:
                        </dt>
                        <dd className="min-w-0 break-all" dir="ltr">
                          {partner.website}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {partner.affiliate && partner.affiliateTerms && (
                    <p className="mt-2 rounded-lg border border-line-soft bg-surface-soft px-3 py-2 text-xs leading-relaxed text-ink">
                      {t('partners.directory.affiliateTerms', { terms: partner.affiliateTerms })}
                    </p>
                  )}
                  {partner.internalNotes && (
                    <p className="mt-2 rounded-lg border border-line-soft bg-surface-page px-3 py-2 text-xs leading-relaxed text-ink-muted">
                      <span className="font-medium text-ink">
                        {t('partners.admin.internalNotesLabel')}:
                      </span>{' '}
                      {partner.internalNotes}
                    </p>
                  )}

                  <div className="mt-auto flex flex-wrap gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => setEditor(partner)}
                      className={`${SECONDARY_BUTTON_CLASS} ${FOCUS_RING}`}
                      data-testid="admin-partner-edit"
                    >
                      {t('partners.admin.edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(partner)}
                      disabled={deleteMutation.isPending}
                      className={`${DANGER_BUTTON_CLASS} ${FOCUS_RING}`}
                      data-testid="admin-partner-delete"
                    >
                      {t('partners.admin.delete')}
                    </button>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-line-soft bg-surface-card p-5 sm:p-6">
        <h3 className="text-lg font-semibold text-ink">
          {t('partners.admin.referralsHeading')}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          {t('partners.admin.referralsHint')}
        </p>

        {referralError && (
          <div className="mt-3">
            <FieldError message={referralError} testId="admin-referral-error" />
          </div>
        )}
        {referralsQuery.isPending && (
          <LoadingIndicator
            testId="admin-referrals-loading"
            label={t('partners.admin.referralsLoading')}
            className="mt-4 w-full"
          />
        )}
        {referralsQuery.isError && (
          <p role="alert" className="mt-4 text-sm text-danger" data-testid="admin-referrals-error">
            {t('partners.admin.referralsLoadError')}
          </p>
        )}
        {!referralsQuery.isPending && !referralsQuery.isError && referrals.length === 0 && (
          <p className="mt-4 text-sm text-ink-muted" data-testid="admin-referrals-empty">
            {t('partners.admin.referralsEmpty')}
          </p>
        )}
        {referrals.length > 0 && (
          <ul className="mt-4 flex flex-col gap-3">
            {referrals.map((referral) => (
              <AdminReferralCard
                key={referral.id}
                referral={referral}
                locale={i18n.language}
                pending={statusMutation.isPending}
                onStatus={(status) => void updateStatus(referral.id, status)}
              />
            ))}
          </ul>
        )}
      </section>

      {editor !== undefined && (
        <PartnerFormModal
          key={editor?.id ?? 'new'}
          editing={editor}
          onClose={() => setEditor(undefined)}
          onSaved={() => setEditor(undefined)}
        />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null)
        }}
        title={t('partners.admin.deleteTitle')}
        body={t('partners.admin.deleteBody')}
        confirmLabel={t('partners.admin.deleteConfirm')}
        cancelLabel={t('partners.admin.cancel')}
        onConfirm={() => void confirmDelete()}
        pending={deleteMutation.isPending}
        testId="admin-partner-delete-dialog"
      />
    </div>
  )
}

function AdminReferralCard({
  referral,
  locale,
  pending,
  onStatus,
}: {
  referral: PartnerReferral
  locale: string
  pending: boolean
  onStatus: (status: AdminReferralStatus) => void
}) {
  const { t } = useTranslation()
  const withdrawn = referral.status === 'withdrawn'
  const actions = REFERRAL_ACTIONS.filter((action) => action.status !== referral.status)

  return (
    <li>
      <article
        className="rounded-xl border border-line-soft bg-surface-raised p-4"
        data-testid="admin-referral-card"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="break-words text-base font-semibold text-ink">
              {referral.partnerName}
            </h4>
            <p className="mt-0.5 text-xs text-ink-muted">
              {t(`partners.categories.${referral.partnerCategory}`)}
            </p>
          </div>
          <span className="rounded-full border border-line-soft bg-surface-soft px-2 py-0.5 text-[11px] font-medium text-ink">
            {t(`partners.referrals.status.${referral.status}`)}
          </span>
        </div>

        <p className="mt-2 text-xs text-ink-muted">
          {t('partners.admin.consentAt', {
            date: formatTimestamp(referral.consentAt, locale),
          })}
        </p>

        {withdrawn ? (
          <p className="mt-3 rounded-lg border border-line-soft bg-surface-soft px-3 py-2 text-xs leading-relaxed text-ink-muted">
            {t('partners.admin.withdrawnNoContact')}
          </p>
        ) : (
          <>
            <dl className="mt-3 flex flex-col gap-1 text-sm leading-5 text-ink-muted">
              {referral.contactEmail && (
                <div className="flex gap-1">
                  <dt className="shrink-0 font-medium text-ink">
                    {t('partners.admin.contactEmail')}:
                  </dt>
                  <dd className="min-w-0 break-words" dir="ltr">
                    {referral.contactEmail}
                  </dd>
                </div>
              )}
              {referral.phone && (
                <div className="flex gap-1">
                  <dt className="shrink-0 font-medium text-ink">{t('partners.admin.phone')}:</dt>
                  <dd className="min-w-0 break-words" dir="ltr">
                    {referral.phone}
                  </dd>
                </div>
              )}
              {referral.note && (
                <div className="flex gap-1">
                  <dt className="shrink-0 font-medium text-ink">{t('partners.admin.note')}:</dt>
                  <dd className="min-w-0 break-words">{referral.note}</dd>
                </div>
              )}
            </dl>
            <div className="mt-3 flex flex-wrap gap-2">
              {actions.map((action) => (
                <button
                  key={action.status}
                  type="button"
                  onClick={() => onStatus(action.status)}
                  disabled={pending}
                  className={`${SECONDARY_BUTTON_CLASS} ${FOCUS_RING}`}
                  data-testid={`admin-referral-status-${action.status}`}
                >
                  {t(action.labelKey)}
                </button>
              ))}
            </div>
          </>
        )}
      </article>
    </li>
  )
}
