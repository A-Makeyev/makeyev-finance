'use client'

import { useActionState, useEffect, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { formatCurrency } from '@/lib/format'
import { AppSelect } from '@/components/ui/AppSelect'
import { ConfirmForm } from '@/components/ui/ConfirmDialog'
import { PendingContent } from '@/components/ui/PendingContent'
import { AdminShell, AdminStatGrid } from './AdminShell'
import { shopCountryName, shopCountryOptions } from './countries'
import { SHOP_DOMESTIC_COUNTRY } from './shipping'
import {
  EMPTY_SHIPPING_ACTION_STATE,
  type AdminShippingRateView,
  type ShippingActionState,
} from './shippingAdmin'
import {
  createShippingRateAction,
  deleteShippingRateAction,
  setShippingRateActiveAction,
  updateShippingRateAction,
} from '@/server/shop/shippingActions'

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink placeholder:text-ink-muted'
const LABEL_CLASS = 'block text-sm font-medium text-ink-muted'
const PRIMARY_BUTTON_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-surface-page transition-opacity hover:opacity-90 disabled:opacity-50'
const SECONDARY_BUTTON_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft'

function SubmitButton({ label, testId }: { label: string; testId?: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      aria-label={pending ? label : undefined}
      className={`${PRIMARY_BUTTON_CLASS} relative`}
      data-testid={testId}
    >
      <PendingContent pending={pending}>{label}</PendingContent>
    </button>
  )
}

function Message({ state }: { state: ShippingActionState }) {
  const { t } = useTranslation()
  if (state.message === '') return null
  const key = `shop.admin.shipping.messages.${state.message}`
  const text = t(key)
  return (
    <p
      role="status"
      className={`mt-3 rounded-lg px-3 py-2 text-sm ${
        state.ok ? 'bg-surface-soft text-ink' : 'bg-danger/10 text-danger'
      }`}
      data-testid="admin-shipping-message"
    >
      {text === key ? t('shop.admin.shipping.messages.error') : text}
    </p>
  )
}

function CreateShipping({ existingCodes }: { existingCodes: string[] }) {
  const { t, i18n } = useTranslation()
  const [state, action] = useActionState(createShippingRateAction, EMPTY_SHIPPING_ACTION_STATE)
  const options = shopCountryOptions(i18n.language, {
    exclude: [SHOP_DOMESTIC_COUNTRY, ...existingCodes],
  })
  // Controlled and reset-resistant so a refused rate keeps the chosen country
  // and the typed amount. A form action resets the form on its response,
  // which would switch the select to the first option and file the next try
  // under the wrong destination.
  const [country, setCountry] = useState(options[0]?.code ?? '')
  const [rate, setRate] = useState('')
  const selectedCountry = options.some((option) => option.code === country)
    ? country
    : (options[0]?.code ?? '')

  useEffect(() => {
    if (state.ok) {
      setRate('')
      setCountry('')
    }
  }, [state])

  return (
    <section
      className="mt-6 rounded-xl border border-line-soft bg-surface-card p-5"
      data-testid="admin-shipping-create"
    >
      <h2 className="text-lg font-semibold text-ink">{t('shop.admin.shipping.add')}</h2>
      <p className="mt-1 text-sm text-ink-muted">{t('shop.admin.shipping.intro')}</p>
      {options.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted" data-testid="admin-shipping-no-countries">
          {t('shop.admin.shipping.noCountries')}
        </p>
      ) : (
        <form
          action={action}
          onReset={(event) => event.preventDefault()}
          className="mt-4 grid gap-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={LABEL_CLASS}>
              <span className="mb-1 block">{t('shop.admin.shipping.country')}</span>
              <AppSelect
                name="countryCode"
                value={selectedCountry}
                onChange={(value) => setCountry(value)}
                testId="admin-shipping-country"
              >
                {options.map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.name}
                  </option>
                ))}
              </AppSelect>
            </label>
            <label className={LABEL_CLASS}>
              <span className="mb-1 block">{t('shop.admin.shipping.rate')}</span>
              <input
                name="rate"
                inputMode="decimal"
                required
                value={rate}
                onChange={(event) => setRate(event.target.value)}
                className={INPUT_CLASS}
                placeholder={t('shop.admin.shipping.rateHint')}
                data-testid="admin-shipping-rate"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton label={t('shop.admin.shipping.save')} />
          </div>
          <Message state={state} />
        </form>
      )}
    </section>
  )
}

function ShippingRateCard({
  rate,
  labels,
}: {
  rate: AdminShippingRateView
  labels: { saveRate: string; pause: string; resume: string; delete: string }
}) {
  const { t, i18n } = useTranslation()
  const [editing, setEditing] = useState(false)
  const [updateState, updateAction] = useActionState(
    updateShippingRateAction,
    EMPTY_SHIPPING_ACTION_STATE,
  )
  const [toggleState, toggleAction] = useActionState(
    setShippingRateActiveAction,
    EMPTY_SHIPPING_ACTION_STATE,
  )
  const [deleteState, deleteAction] = useActionState(
    deleteShippingRateAction,
    EMPTY_SHIPPING_ACTION_STATE,
  )
  const name = shopCountryName(rate.countryCode, i18n.language)
  const price = rate.rate === 0 ? t('shop.admin.shipping.free') : formatCurrency(rate.rate)

  return (
    <article
      className={`flex h-full flex-col rounded-xl border border-line-soft bg-surface-card p-3.5 ${
        rate.active ? '' : 'opacity-70'
      }`}
      data-testid={`admin-shipping-${rate.countryCode}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words text-base font-bold text-ink">{name}</h3>
          <p className="text-xs font-semibold text-ink-muted" dir="ltr">
            {rate.countryCode}
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${
            rate.active ? 'bg-soft-green/15 text-soft-green' : 'bg-danger/10 text-danger'
          }`}
        >
          {rate.active ? t('shop.admin.shipping.active') : t('shop.admin.shipping.paused')}
        </span>
      </div>

      <p
        className="mt-3 text-lg font-bold tabular-nums text-ink"
        data-testid={`admin-shipping-value-${rate.countryCode}`}
      >
        {price}
      </p>

      {editing && (
        <form action={updateAction} className="mt-3 border-t border-line-soft pt-3">
          <input type="hidden" name="id" value={rate.id} />
          <label className={LABEL_CLASS}>
            <span className="mb-1 block">{t('shop.admin.shipping.rate')}</span>
            <input
              name="rate"
              inputMode="decimal"
              required
              defaultValue={String(rate.rate)}
              className={INPUT_CLASS}
              data-testid={`admin-shipping-edit-rate-${rate.countryCode}`}
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <SubmitButton
              label={labels.saveRate}
              testId={`admin-shipping-save-${rate.countryCode}`}
            />
            <button
              type="button"
              onClick={() => setEditing(false)}
              className={SECONDARY_BUTTON_CLASS}
            >
              {t('shop.admin.shipping.cancel')}
            </button>
          </div>
          <Message state={updateState} />
        </form>
      )}

      <Message state={toggleState} />
      <Message state={deleteState} />

      <div className="mt-auto flex flex-wrap gap-2 border-t border-line-soft pt-3">
        <button
          type="button"
          onClick={() => setEditing((value) => !value)}
          className={SECONDARY_BUTTON_CLASS}
          data-testid={`admin-shipping-edit-${rate.countryCode}`}
        >
          {t('shop.admin.shipping.edit')}
        </button>
        <form action={toggleAction}>
          <input type="hidden" name="id" value={rate.id} />
          <input type="hidden" name="active" value={rate.active ? 'false' : 'true'} />
          <button
            type="submit"
            className={SECONDARY_BUTTON_CLASS}
            data-testid={`admin-shipping-toggle-${rate.countryCode}`}
          >
            {rate.active ? labels.pause : labels.resume}
          </button>
        </form>
        <ConfirmForm
          action={deleteAction}
          confirmTitle={t('shop.admin.shipping.deleteConfirmTitle')}
          confirmBody={t('shop.admin.shipping.deleteConfirm')}
          confirmLabel={labels.delete}
          cancelLabel={t('shop.admin.shipping.cancel')}
          buttonClassName="inline-flex items-center justify-center rounded-lg border border-line-strong px-4 py-2 text-sm font-semibold text-danger transition-colors hover:border-danger/40 hover:bg-danger/10"
          buttonContent={labels.delete}
          buttonTestId={`admin-shipping-delete-${rate.countryCode}`}
          dialogTestId={`admin-shipping-delete-dialog-${rate.countryCode}`}
        >
          <input type="hidden" name="id" value={rate.id} />
        </ConfirmForm>
      </div>
    </article>
  )
}

export function AdminShipping({ rates }: { rates: AdminShippingRateView[] }) {
  const { t } = useTranslation()
  const activeCount = rates.filter((rate) => rate.active).length
  const pausedCount = rates.length - activeCount
  const labels = {
    saveRate: t('shop.admin.shipping.saveRate'),
    pause: t('shop.admin.shipping.pause'),
    resume: t('shop.admin.shipping.resume'),
    delete: t('shop.admin.shipping.delete'),
  }

  return (
    <AdminShell active="shipping">
      <div>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="admin-shipping-title">
          {t('shop.admin.shipping.title')}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-muted">
          {t('shop.admin.shipping.domesticNote')}
        </p>
      </div>

      <div className="mt-5">
        <AdminStatGrid
          stats={[
            {
              label: t('shop.admin.stats.totalShippingRates'),
              value: rates.length,
              testid: 'admin-stat-total-shipping-rates',
            },
            {
              label: t('shop.admin.stats.activeShippingRates'),
              value: activeCount,
              testid: 'admin-stat-active-shipping-rates',
            },
            {
              label: t('shop.admin.stats.pausedShippingRates'),
              value: pausedCount,
              testid: 'admin-stat-paused-shipping-rates',
            },
          ]}
        />
      </div>

      <CreateShipping existingCodes={rates.map((rate) => rate.countryCode)} />

      <section className="mt-8" data-testid="admin-shipping-list">
        <h2 className="text-lg font-semibold text-ink">
          {t('shop.admin.shipping.count', { count: rates.length })}
        </h2>
        {rates.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">{t('shop.admin.shipping.empty')}</p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {rates.map((rate) => (
              <ShippingRateCard key={rate.id} rate={rate} labels={labels} />
            ))}
          </div>
        )}
      </section>
    </AdminShell>
  )
}
