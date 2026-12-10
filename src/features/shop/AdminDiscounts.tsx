'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { formatCurrency } from '@/lib/format'
import { AdminShell, AdminStatGrid } from './AdminShell'
import { AppSelect } from '@/components/ui/AppSelect'
import {
  SHOP_DISCOUNT_KINDS,
  type ShopDiscountKind,
} from './discount'
import {
  EMPTY_DISCOUNT_ACTION_STATE,
  type AdminDiscountView,
  type DiscountActionState,
} from './adminDiscount'
import {
  createDiscountAction,
  setDiscountActiveAction,
} from '@/server/shop/discountActions'

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink placeholder:text-ink-muted'
const LABEL_CLASS = 'block text-xs font-medium text-ink-muted'
const PRIMARY_BUTTON_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-surface-page transition-opacity hover:opacity-90 disabled:opacity-50'
const SECONDARY_BUTTON_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft'

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={PRIMARY_BUTTON_CLASS}>
      {pending ? '...' : label}
    </button>
  )
}

function Message({ state }: { state: DiscountActionState }) {
  const { t } = useTranslation()
  if (state.message === '') return null
  const key = `shop.admin.discounts.messages.${state.message}`
  const text = t(key)
  return (
    <p
      role="status"
      className={`mt-3 rounded-lg px-3 py-2 text-sm ${
        state.ok ? 'bg-surface-soft text-ink' : 'bg-danger/10 text-danger'
      }`}
      data-testid="admin-discount-message"
    >
      {text === key ? t('shop.admin.discounts.messages.error') : text}
    </p>
  )
}

function ValueLabel({ discount }: { discount: AdminDiscountView }) {
  const { t } = useTranslation()
  if (discount.kind === 'percent') {
    return <>{t('shop.admin.discounts.percentValue', { percent: discount.value })}</>
  }
  if (discount.kind === 'fixed') {
    return <>{t('shop.admin.discounts.fixedValue', { amount: formatCurrency(discount.value) })}</>
  }
  return <>{t('shop.admin.discounts.kinds.free_shipping')}</>
}

function CreateDiscount({ save }: { save: string }) {
  const { t } = useTranslation()
  const [state, action] = useActionState(createDiscountAction, EMPTY_DISCOUNT_ACTION_STATE)

  return (
    <section className="mt-6 rounded-xl border border-line-soft bg-surface-card p-5" data-testid="admin-discount-create">
      <h2 className="text-lg font-semibold text-ink">{t('shop.admin.discounts.add')}</h2>
      <form action={action} className="mt-4 grid gap-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className={LABEL_CLASS}>
            <span className="mb-1 block">{t('shop.admin.discounts.code')}</span>
            <input
              name="code"
              required
              maxLength={32}
              dir="ltr"
              placeholder="STONKS10"
              className={`${INPUT_CLASS} uppercase`}
              data-testid="admin-discount-code"
            />
          </label>
          <label className={LABEL_CLASS}>
            <span className="mb-1 block">{t('shop.admin.discounts.kind')}</span>
            <AppSelect name="kind" defaultValue="percent" testId="admin-discount-kind">
              {SHOP_DISCOUNT_KINDS.map((kind: ShopDiscountKind) => (
                <option key={kind} value={kind}>
                  {t(`shop.admin.discounts.kinds.${kind}`)}
                </option>
              ))}
            </AppSelect>
          </label>
          <label className={LABEL_CLASS}>
            <span className="mb-1 block">{t('shop.admin.discounts.value')}</span>
            <input
              name="value"
              inputMode="decimal"
              className={INPUT_CLASS}
              placeholder={t('shop.admin.discounts.valueHint')}
              data-testid="admin-discount-value"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className={LABEL_CLASS}>
            <span className="mb-1 block">{t('shop.admin.discounts.minSubtotal')}</span>
            <input
              name="minSubtotal"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              className={INPUT_CLASS}
              data-testid="admin-discount-min-subtotal"
            />
          </label>
          <label className={LABEL_CLASS}>
            <span className="mb-1 block">{t('shop.admin.discounts.startsAt')}</span>
            <input type="date" name="startsAt" className={INPUT_CLASS} />
          </label>
          <label className={LABEL_CLASS}>
            <span className="mb-1 block">{t('shop.admin.discounts.endsAt')}</span>
            <input type="date" name="endsAt" className={INPUT_CLASS} />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className={LABEL_CLASS}>
            <span className="mb-1 block">{t('shop.admin.discounts.maxRedemptions')}</span>
            <input
              name="maxRedemptions"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              className={INPUT_CLASS}
              placeholder={t('shop.admin.discounts.noLimit')}
              data-testid="admin-discount-max"
            />
          </label>
          <label className={LABEL_CLASS}>
            <span className="mb-1 block">{t('shop.admin.discounts.perUserLimit')}</span>
            <input
              name="perUserLimit"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              className={INPUT_CLASS}
              placeholder={t('shop.admin.discounts.noLimit')}
              data-testid="admin-discount-per-user"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton label={save} />
          <span className="text-xs text-ink-muted">{t('shop.admin.discounts.createHint')}</span>
        </div>
        <Message state={state} />
      </form>
    </section>
  )
}

function DiscountCard({ discount, labels }: { discount: AdminDiscountView; labels: { pause: string; resume: string } }) {
  const { t, i18n } = useTranslation()
  const [state, action] = useActionState(setDiscountActiveAction, EMPTY_DISCOUNT_ACTION_STATE)
  const dateFormatter = new Intl.DateTimeFormat(i18n.language.startsWith('en') ? 'en-GB' : 'he-IL', {
    dateStyle: 'medium',
    timeZone: 'Asia/Jerusalem',
  })
  const date = (value: string) => (value === '' ? null : dateFormatter.format(new Date(value)))

  return (
    <article
      className={`rounded-xl border border-line-soft bg-surface-card p-4 ${
        discount.active ? '' : 'opacity-70'
      }`}
      data-testid={`admin-discount-${discount.code}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-mono text-base font-semibold text-ink" dir="ltr">
            {discount.code}
          </h3>
          <p className="mt-1 text-sm text-ink">
            <ValueLabel discount={discount} />
          </p>
          <p className="mt-1 flex flex-wrap gap-2 text-xs text-ink-muted">
            <span>{t('shop.admin.discounts.usage', { count: discount.redeemedCount })}</span>
            {discount.maxRedemptions !== null && (
              <span>
                {t('shop.admin.discounts.usageOfMax', { max: discount.maxRedemptions })}
              </span>
            )}
            {discount.minSubtotal !== null && discount.minSubtotal > 0 && (
              <span>
                {t('shop.admin.discounts.minimumShort', {
                  amount: formatCurrency(discount.minSubtotal),
                })}
              </span>
            )}
            {discount.perUserLimit !== null && (
              <span>
                {t('shop.admin.discounts.perUserShort', { count: discount.perUserLimit })}
              </span>
            )}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {discount.startsAt === '' && discount.endsAt === ''
              ? t('shop.admin.discounts.always')
              : t('shop.admin.discounts.dates', {
                  start: date(discount.startsAt) ?? t('shop.admin.discounts.now'),
                  end: date(discount.endsAt) ?? t('shop.admin.discounts.noEnd'),
                })}
          </p>
          {!discount.active && (
            <p className="mt-1 text-xs font-semibold text-danger">
              {t('shop.admin.discounts.paused')}
            </p>
          )}
        </div>

        <form action={action} className="flex items-center gap-2">
          <input type="hidden" name="id" value={discount.id} />
          <input type="hidden" name="active" value={discount.active ? 'false' : 'true'} />
          <button type="submit" className={SECONDARY_BUTTON_CLASS}>
            {discount.active ? labels.pause : labels.resume}
          </button>
        </form>
      </div>
      <Message state={state} />
    </article>
  )
}

export function AdminDiscounts({ discounts }: { discounts: AdminDiscountView[] }) {
  const { t } = useTranslation()
  const labels = {
    save: t('shop.admin.discounts.save'),
    pause: t('shop.admin.discounts.pause'),
    resume: t('shop.admin.discounts.resume'),
  }
  const activeCount = discounts.filter((discount) => discount.active).length
  const pausedCount = discounts.length - activeCount
  const redemptions = discounts.reduce((total, discount) => total + discount.redeemedCount, 0)

  return (
    <AdminShell active="discounts">
      <div>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="admin-discounts-title">
          {t('shop.admin.discounts.title')}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
          {t('shop.admin.discounts.intro')}
        </p>
      </div>

      <div className="mt-5">
        <AdminStatGrid
          stats={[
            {
              label: t('shop.admin.stats.totalCoupons'),
              value: discounts.length,
              testid: 'admin-stat-total-coupons',
            },
            {
              label: t('shop.admin.stats.activeCoupons'),
              value: activeCount,
              testid: 'admin-stat-active-coupons',
            },
            {
              label: t('shop.admin.stats.pausedCoupons'),
              value: pausedCount,
              testid: 'admin-stat-paused-coupons',
            },
            {
              label: t('shop.admin.stats.totalRedemptions'),
              value: redemptions,
              testid: 'admin-stat-redemptions',
            },
          ]}
        />
      </div>

      <CreateDiscount save={labels.save} />

        <section className="mt-8" data-testid="admin-discount-list">
          <h2 className="text-lg font-semibold text-ink">
            {t('shop.admin.discounts.count', { count: discounts.length })}
          </h2>
          {discounts.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">{t('shop.admin.discounts.empty')}</p>
          ) : (
            <div className="mt-3 grid gap-3">
              {discounts.map((discount) => (
                <DiscountCard key={discount.id} discount={discount} labels={labels} />
              ))}
            </div>
          )}
      </section>
    </AdminShell>
  )
}
