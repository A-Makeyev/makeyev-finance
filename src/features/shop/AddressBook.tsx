'use client'

import { useActionState, useEffect, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { AppModal } from '@/components/ui/AppModal'
import { AppSelect } from '@/components/ui/AppSelect'
import { ConfirmForm } from '@/components/ui/ConfirmDialog'
import { PendingContent } from '@/components/ui/PendingContent'
import {
  deleteAddressAction,
  saveAddressAction,
  setDefaultAddressAction,
} from '@/server/shop/addressActions'
import { SHOP_POSTAL_MAX_LENGTH } from './address'
import { shopCountryName, shopCountryOptions } from './countries'
import { SHOP_DOMESTIC_COUNTRY } from './shipping'
import {
  EMPTY_ADDRESS_ACTION_STATE,
  type AddressActionState,
  type SavedAddressView,
} from './adminAddress'

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink placeholder:text-ink-muted'
const LABEL_CLASS = 'block text-xs font-medium text-ink-muted'
const PRIMARY_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-surface-page transition-opacity hover:opacity-90 disabled:opacity-50'
const SECONDARY_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-lg border border-line-strong px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft'
const PRESET_LABELS: Record<string, string[]> = {
  home: ['בית', 'home'],
  work: ['עבודה', 'work'],
  office: ['משרד', 'office'],
}

/** Translates the common preset labels; free-text labels stay as typed. */
function displayLabel(label: string, t: (key: string) => string): string {
  const value = label.trim().toLocaleLowerCase()
  const preset = Object.keys(PRESET_LABELS).find((key) =>
    PRESET_LABELS[key].includes(value),
  )
  return preset ? t(`shop.addresses.presets.${preset}`) : label
}

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      aria-label={pending ? label : undefined}
      className={`${PRIMARY_BUTTON_CLASS} relative`}
    >
      <PendingContent pending={pending}>{label}</PendingContent>
    </button>
  )
}

function Message({ state, errorsOnly = false }: { state: AddressActionState; errorsOnly?: boolean }) {
  const { t } = useTranslation()
  if (state.message === '') return null
  if (errorsOnly && state.ok) return null
  const key = `shop.addresses.messages.${state.message}`
  const text = t(key)
  return (
    <p
      role="status"
      className={`mt-2 text-xs ${state.ok ? 'text-ink-muted' : 'text-danger'}`}
      data-testid="profile-address-message"
    >
      {text === key ? t('shop.addresses.messages.error') : text}
    </p>
  )
}

function AddressFields({ address }: { address?: SavedAddressView }) {
  const { t, i18n } = useTranslation()
  const countryOptions = shopCountryOptions(i18n.language)
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className={`${LABEL_CLASS} sm:col-span-2`}>
        <span className="mb-1 block">{t('shop.addresses.label')}</span>
        <input
          name="label"
          maxLength={40}
          defaultValue={address?.label ?? ''}
          placeholder={t('shop.addresses.labelHint')}
          className={INPUT_CLASS}
        />
      </label>
      <label className={`${LABEL_CLASS} sm:col-span-2`}>
        <span className="mb-1 block">{t('shop.addresses.fullName')}</span>
        <input
          name="fullName"
          required
          maxLength={80}
          autoComplete="name"
          defaultValue={address?.fullName ?? ''}
          className={INPUT_CLASS}
        />
      </label>
      <label className={LABEL_CLASS}>
        <span className="mb-1 block">{t('shop.addresses.phone')}</span>
        <input
          name="phone"
          type="tel"
          dir={i18n.dir()}
          required
          maxLength={24}
          autoComplete="tel"
          defaultValue={address?.phone ?? ''}
          className={INPUT_CLASS}
        />
      </label>
      <label className={LABEL_CLASS}>
        <span className="mb-1 block">{t('shop.addresses.country')}</span>
        <AppSelect
          name="countryCode"
          defaultValue={address?.countryCode || SHOP_DOMESTIC_COUNTRY}
          ariaLabel={t('shop.addresses.country')}
        >
          {countryOptions.map((option) => (
            <option key={option.code} value={option.code}>
              {option.name}
            </option>
          ))}
        </AppSelect>
      </label>
      <label className={LABEL_CLASS}>
        <span className="mb-1 block">{t('shop.addresses.postalCode')}</span>
        <input
          name="postalCode"
          required
          maxLength={SHOP_POSTAL_MAX_LENGTH}
          inputMode="text"
          autoComplete="postal-code"
          defaultValue={address?.postalCode ?? ''}
          className={INPUT_CLASS}
        />
      </label>
      <label className={`${LABEL_CLASS} sm:col-span-2`}>
        <span className="mb-1 block">{t('shop.addresses.street')}</span>
        <input
          name="street"
          required
          maxLength={120}
          autoComplete="address-line1"
          defaultValue={address?.street ?? ''}
          className={INPUT_CLASS}
        />
      </label>
      <label className={LABEL_CLASS}>
        <span className="mb-1 block">{t('shop.addresses.apartment')}</span>
        <input
          name="apartment"
          maxLength={80}
          autoComplete="address-line2"
          defaultValue={address?.apartment ?? ''}
          className={INPUT_CLASS}
        />
      </label>
      <label className={LABEL_CLASS}>
        <span className="mb-1 block">{t('shop.addresses.city')}</span>
        <input
          name="city"
          required
          maxLength={80}
          autoComplete="address-level2"
          defaultValue={address?.city ?? ''}
          className={INPUT_CLASS}
        />
      </label>
      <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2">
        <input type="checkbox" name="isDefault" defaultChecked={address?.isDefault ?? false} />
        {t('shop.addresses.makeDefault')}
      </label>
    </div>
  )
}

function CreateAddress() {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState(false)
  const [state, action] = useActionState(saveAddressAction, EMPTY_ADDRESS_ACTION_STATE)

  // Close the modal and show a toast once the server confirms the new address.
  useEffect(() => {
    if (!state.ok || state.message !== 'created') return
    setOpen(false)
    setToast(true)
    const timer = window.setTimeout(() => setToast(false), 3000)
    return () => window.clearTimeout(timer)
  }, [state])

  return (
    <div className="mt-4" data-testid="profile-address-create">
      <button type="button" className={PRIMARY_BUTTON_CLASS} onClick={() => setOpen(true)}>
        {t('shop.addresses.add')}
      </button>
      <AppModal
        open={open}
        onOpenChange={setOpen}
        dir={i18n.dir()}
        testId="profile-address-create-modal"
        contentClassName="max-w-[520px]"
      >
        <div className="p-6">
          <h3 className="mb-4 pe-10 text-lg font-bold text-ink">{t('shop.addresses.add')}</h3>
          {/* React resets an uncontrolled form after its action; keep the
              typed address (including the country) when it is refused. */}
          <form action={action} onReset={(event) => event.preventDefault()}>
            <AddressFields />
            <div className="mt-4 flex items-center gap-3">
              <Submit label={t('shop.addresses.save')} />
            </div>
            <Message state={state} errorsOnly />
          </form>
        </div>
      </AppModal>
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="profile-address-toast"
          className="pointer-events-none fixed bottom-24 left-1/2 z-[3000] -translate-x-1/2"
        >
          <div className="flex items-center gap-2.5 whitespace-nowrap rounded-full bg-ink/90 px-5 py-2.5 text-sm font-semibold text-surface-card shadow-[0_4px_14px_0_rgba(15,15,15,0.35)] backdrop-blur-sm">
            {t('shop.addresses.messages.created')}
          </div>
        </div>
      )}
    </div>
  )
}

function SavedAddress({ address }: { address: SavedAddressView }) {
  const { t, i18n } = useTranslation()
  const [editing, setEditing] = useState(false)
  const [saveState, saveAction] = useActionState(
    saveAddressAction,
    EMPTY_ADDRESS_ACTION_STATE,
  )
  const [deleteState, deleteAction] = useActionState(
    deleteAddressAction,
    EMPTY_ADDRESS_ACTION_STATE,
  )
  const [defaultState, defaultAction] = useActionState(
    setDefaultAddressAction,
    EMPTY_ADDRESS_ACTION_STATE,
  )

  return (
    <article
      className="flex h-full flex-col rounded-xl border border-line-soft bg-surface-raised p-3"
      data-testid={`profile-address-${address.id}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 break-words text-base font-semibold text-ink">
          {displayLabel(address.label, t)}
        </p>
        {address.isDefault && (
          <span className="shrink-0 rounded-full bg-surface-soft px-2 py-0.5 text-xs font-bold text-ink-muted">
            {t('shop.addresses.defaultBadge')}
          </span>
        )}
      </div>
      <dl className="mt-2 space-y-1 text-sm leading-5 text-ink-muted">
        <div className="flex gap-1">
          <dt className="shrink-0 font-medium text-ink">{t('shop.addresses.name')}:</dt>
          <dd className="min-w-0 break-words">{address.fullName}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="shrink-0 font-medium text-ink">{t('shop.addresses.phone')}:</dt>
          <dd className="min-w-0 break-words">
            <span dir="ltr">{address.phone}</span>
          </dd>
        </div>
        <div className="flex gap-1">
          <dt className="shrink-0 font-medium text-ink">{t('shop.addresses.address')}:</dt>
          <dd className="min-w-0 break-words">
            {address.street}
            {address.apartment ? `, ${address.apartment}` : ''}, {address.city},{' '}
            {shopCountryName(address.countryCode || SHOP_DOMESTIC_COUNTRY, i18n.language)},{' '}
            <span dir="ltr">{address.postalCode}</span>
          </dd>
        </div>
      </dl>

      {editing && (
        <form
          action={saveAction}
          onReset={(event) => event.preventDefault()}
          className="mt-3 border-t border-line-soft pt-3"
        >
          <input type="hidden" name="id" value={address.id} />
          <AddressFields address={address} />
          <div className="mt-3">
            <Submit label={t('shop.addresses.save')} />
          </div>
          <Message state={saveState} />
        </form>
      )}

      <Message state={deleteState} />
      <Message state={defaultState} />

      <div className="mt-auto flex flex-wrap justify-start gap-2 pt-3">
        {!address.isDefault && (
          <form action={defaultAction}>
            <input type="hidden" name="id" value={address.id} />
            <button
              type="submit"
              className={SECONDARY_BUTTON_CLASS}
              data-testid={`profile-address-choose-${address.id}`}
            >
              {t('shop.addresses.choose')}
            </button>
          </form>
        )}
        <button
          type="button"
          onClick={() => setEditing((value) => !value)}
          className={SECONDARY_BUTTON_CLASS}
          data-testid={`profile-address-edit-${address.id}`}
        >
          {t('shop.addresses.edit')}
        </button>
        <ConfirmForm
          action={deleteAction}
          confirmTitle={t('shop.addresses.deleteConfirmTitle')}
          confirmBody={t('shop.addresses.deleteConfirm')}
          confirmLabel={t('shop.addresses.delete')}
          cancelLabel={t('shop.addresses.cancel')}
          buttonClassName={`${SECONDARY_BUTTON_CLASS} text-danger`}
          buttonContent={t('shop.addresses.delete')}
          buttonTestId={`profile-address-delete-${address.id}`}
          dialogTestId={`profile-address-delete-dialog-${address.id}`}
        >
          <input type="hidden" name="id" value={address.id} />
        </ConfirmForm>
      </div>
    </article>
  )
}

/** Saved addresses for the profile, plus the create form. */
export function AddressBook({ addresses }: { addresses: SavedAddressView[] }) {
  const { t } = useTranslation()
  return (
    <section
      className="mt-5 rounded-2xl border border-line-soft bg-surface-card p-5"
      data-testid="profile-addresses"
    >
      <h2 className="text-lg font-semibold text-ink">{t('shop.addresses.title')}</h2>

      {addresses.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">{t('shop.addresses.empty')}</p>
      ) : (
        <div
          className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
          data-testid="profile-address-list"
        >
          {addresses.map((address) => (
            <SavedAddress key={address.id} address={address} />
          ))}
        </div>
      )}

      <CreateAddress />
    </section>
  )
}
