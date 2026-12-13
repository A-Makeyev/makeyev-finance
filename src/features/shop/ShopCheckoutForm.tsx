'use client'

import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { setCheckoutField,
  useShopState,
  type CheckoutDraft,
} from './cartStore'
import { decideEmailPrefill } from './checkoutEmail'
import type { SavedAddressView } from './adminAddress'

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2.5 text-base text-ink placeholder:text-ink-muted'
const LABEL_CLASS = 'block text-sm font-medium text-ink-muted'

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
  /** The account email that was offered once, so deleting it does not refill. */
  const emailPrefilled = useRef<string | null>(null)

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
    // Offer it once per account: an existing draft wins, and once the buyer
    // clears or replaces the field, the effect must not put it back.
    const decision = decideEmailPrefill(defaultEmail, draft.email, emailPrefilled.current)
    emailPrefilled.current = decision.offered
    if (decision.prefill) setCheckoutField('email', decision.prefill)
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
      <legend className="text-lg font-semibold text-ink">{t('shop.checkoutForm.title')}</legend>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
        {t('shop.checkoutForm.intro')}
      </p>
      {savedAddresses && savedAddresses.length > 0 && (
        <div className="mt-3">
          <span className={`${LABEL_CLASS} mb-1`}>
            {t('shop.checkoutForm.savedAddress')}
          </span>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={t('shop.checkoutForm.savedAddress')}
            data-testid="shop-checkout-saved-address"
          >
            {savedAddresses.map((address) => (
              <button
                key={address.id}
                type="button"
                onClick={() => applySavedAddress(address)}
                className="rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-start text-sm text-ink transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
                data-testid={`shop-checkout-saved-address-${address.id}`}
              >
                <span className="block font-semibold">{address.label}</span>
                <span className="mt-0.5 block text-ink-muted">
                  {address.street}, {address.city}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          {/* No dir override: like the auth fields, the email follows the page
              direction, so Hebrew text and the caret start at the right edge. */}
          <Field
            name="email"
            label={t('shop.checkoutForm.email')}
            draft={draft}
            type="email"
            inputMode="email"
            autoComplete="email"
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
      <p className="mt-2.5 text-sm text-ink-muted">{t('shop.checkoutForm.country')}</p>
      {error && (
        <p className="mt-2 text-sm text-danger" role="alert" data-testid="shop-checkout-error">
          {error}
        </p>
      )}
    </fieldset>
  )
}
