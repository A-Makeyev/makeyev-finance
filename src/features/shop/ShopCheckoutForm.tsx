'use client'

import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { setCheckoutField,
  useShopState,
  type CheckoutDraft,
} from './cartStore'
import type { SavedAddressView } from './adminAddress'

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink placeholder:text-ink-muted'
const LABEL_CLASS = 'block text-xs font-medium text-ink-muted'

function Field({
  name,
  label,
  draft,
  autoComplete,
  type = 'text',
  required = true,
  dir,
  inputMode,
}: {
  name: keyof CheckoutDraft
  label: string
  draft: CheckoutDraft
  autoComplete: string
  type?: string
  required?: boolean
  dir?: 'ltr' | 'rtl'
  inputMode?: 'text' | 'tel' | 'email' | 'numeric'
}) {
  return (
    <label className={LABEL_CLASS}>
      <span className="mb-1 block">{label}</span>
      <input
        name={name}
        type={type}
        required={required}
        dir={dir}
        inputMode={inputMode}
        autoComplete={autoComplete}
        value={draft[name]}
        onChange={(event) => setCheckoutField(name, event.target.value)}
        maxLength={name === 'email' ? 254 : name === 'street' ? 120 : 80}
        className={INPUT_CLASS}
        data-testid={`shop-checkout-${name}`}
      />
    </label>
  )
}

/**
 * Delivery details, required before PayPal. The draft lives in the cart store
 * so it survives a drawer close or a reload; the order endpoint validates every
 * field again, and no price or user id is taken from here.
 */
export function ShopCheckoutForm({
  defaultEmail,
  savedAddresses,
  disabled,
  error,
}: {
  defaultEmail: string | null
  savedAddresses?: SavedAddressView[]
  disabled: boolean
  error: string | null
}) {
  const { t } = useTranslation()
  const state = useShopState()
  const draft = state.checkout

  function applySavedAddress(address: SavedAddressView) {
    setCheckoutField('fullName', address.fullName)
    setCheckoutField('phone', address.phone)
    setCheckoutField('street', address.street)
    setCheckoutField('apartment', address.apartment)
    setCheckoutField('city', address.city)
    setCheckoutField('postalCode', address.postalCode)
  }

  useEffect(() => {
    // A signed-in buyer's email is a convenience prefill, not an authority.
    if (defaultEmail && draft.email.trim() === '') {
      setCheckoutField('email', defaultEmail)
    }
  }, [defaultEmail, draft.email])

  useEffect(() => {
    // Prefill from the default saved address once, so a returning buyer does
    // not retype their delivery details. Only when the draft is still empty.
    if (!savedAddresses || savedAddresses.length === 0) return
    const empty =
      draft.fullName.trim() === '' &&
      draft.street.trim() === '' &&
      draft.city.trim() === '' &&
      draft.postalCode.trim() === ''
    if (!empty) return
    const chosen = savedAddresses.find((address) => address.isDefault) ?? savedAddresses[0]
    applySavedAddress(chosen)
    // Run only when the saved list arrives; the draft guard prevents clobbering edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedAddresses])

  return (
    <fieldset disabled={disabled} data-testid="shop-checkout-form">
      <legend className="text-sm font-semibold text-ink">{t('shop.checkoutForm.title')}</legend>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        {t('shop.checkoutForm.intro')}
      </p>
      {savedAddresses && savedAddresses.length > 0 && (
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">{t('shop.checkoutForm.savedAddress')}</span>
          <select
            className={INPUT_CLASS}
            defaultValue=""
            onChange={(event) => {
              const chosen = savedAddresses.find((address) => address.id === event.target.value)
              if (chosen) applySavedAddress(chosen)
            }}
            data-testid="shop-checkout-saved-address"
          >
            <option value="">{t('shop.checkoutForm.savedAddressPlaceholder')}</option>
            {savedAddresses.map((address) => (
              <option key={address.id} value={address.id}>
                {address.label} - {address.street}, {address.city}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field
            name="email"
            label={t('shop.checkoutForm.email')}
            draft={draft}
            type="email"
            inputMode="email"
            autoComplete="email"
            dir="ltr"
          />
        </div>
        <div className="sm:col-span-2">
          <Field
            name="fullName"
            label={t('shop.checkoutForm.fullName')}
            draft={draft}
            autoComplete="name"
          />
        </div>
        <Field
          name="phone"
          label={t('shop.checkoutForm.phone')}
          draft={draft}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
        />
        <Field
          name="postalCode"
          label={t('shop.checkoutForm.postalCode')}
          draft={draft}
          inputMode="numeric"
          autoComplete="postal-code"
          dir="ltr"
        />
        <div className="sm:col-span-2">
          <Field
            name="street"
            label={t('shop.checkoutForm.street')}
            draft={draft}
            autoComplete="address-line1"
          />
        </div>
        <Field
          name="apartment"
          label={t('shop.checkoutForm.apartment')}
          draft={draft}
          required={false}
          autoComplete="address-line2"
        />
        <Field
          name="city"
          label={t('shop.checkoutForm.city')}
          draft={draft}
          autoComplete="address-level2"
        />
      </div>
      <p className="mt-2 text-xs text-ink-muted">{t('shop.checkoutForm.country')}</p>
      {error && (
        <p className="mt-2 text-xs text-danger" role="alert" data-testid="shop-checkout-error">
          {error}
        </p>
      )}
    </fieldset>
  )
}
