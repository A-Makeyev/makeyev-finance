'use client'

import { useActionState, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ConfirmForm } from '@/components/ui/ConfirmDialog'
import {
  deleteAddressAction,
  saveAddressAction,
  setDefaultAddressAction,
} from '@/server/shop/addressActions'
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
  'inline-flex items-center justify-center rounded-lg border border-line-strong px-2.5 py-1 text-[11px] font-semibold text-ink transition-colors hover:bg-surface-soft'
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
    <button type="submit" disabled={pending} className={PRIMARY_BUTTON_CLASS}>
      {pending ? '...' : label}
    </button>
  )
}

function Message({ state }: { state: AddressActionState }) {
  const { t } = useTranslation()
  if (state.message === '') return null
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
        <span className="mb-1 block">{t('shop.addresses.postalCode')}</span>
        <input
          name="postalCode"
          required
          maxLength={10}
          inputMode="numeric"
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
  const { t } = useTranslation()
  const [state, action] = useActionState(saveAddressAction, EMPTY_ADDRESS_ACTION_STATE)
  return (
    <details className="mt-4" data-testid="profile-address-create">
      <summary className={`${PRIMARY_BUTTON_CLASS} cursor-pointer list-none`}>
        {t('shop.addresses.add')}
      </summary>
      <form action={action} className="mt-3 rounded-xl border border-line-soft bg-surface-card p-4">
        <AddressFields />
        <div className="mt-3">
          <Submit label={t('shop.addresses.save')} />
        </div>
        <Message state={state} />
      </form>
    </details>
  )
}

function SavedAddress({ address }: { address: SavedAddressView }) {
  const { t } = useTranslation()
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
      <div className="min-w-0">
        <p className="text-[11px] font-semibold text-ink">
          {displayLabel(address.label, t)}
          {address.isDefault && (
            <span className="ms-2 rounded-full bg-surface-soft px-1.5 py-0.5 text-[9px] font-bold text-ink-muted">
              {t('shop.addresses.defaultBadge')}
            </span>
          )}
        </p>
        <div className="mt-1.5 space-y-0.5 text-[10px] leading-[14px] text-ink-muted">
          <p className="break-words">
            <span className="font-medium text-ink">{t('shop.addresses.name')}:</span>{' '}
            {address.fullName}
          </p>
          <p className="break-words">
            <span className="font-medium text-ink">{t('shop.addresses.address')}:</span>{' '}
            {address.street}
            {address.apartment ? `, ${address.apartment}` : ''}, {address.city}{' '}
            <span dir="ltr">{address.postalCode}</span>
          </p>
          <p className="break-words">
            <span className="font-medium text-ink">{t('shop.addresses.phone')}:</span>{' '}
            <span dir="ltr">{address.phone}</span>
          </p>
        </div>
      </div>

      {editing && (
        <form action={saveAction} className="mt-3 border-t border-line-soft pt-3">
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
