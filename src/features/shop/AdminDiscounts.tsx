'use client'

import { useActionState, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { FaCalendarAlt } from 'react-icons/fa'
import { formatCurrency } from '@/lib/format'
import { AdminShell, AdminStatGrid } from './AdminShell'
import { AppSelect } from '@/components/ui/AppSelect'
import { ConfirmForm } from '@/components/ui/ConfirmDialog'
import { PendingContent } from '@/components/ui/PendingContent'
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
  deleteDiscountAction,
  setDiscountActiveAction,
} from '@/server/shop/discountActions'

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink placeholder:text-ink-muted'
const LABEL_CLASS = 'block text-sm font-medium text-ink-muted'
const PRIMARY_BUTTON_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-surface-page transition-opacity hover:opacity-90 disabled:opacity-50'
const SECONDARY_BUTTON_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft'

function SubmitButton({ label }: { label: string }) {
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

function CreateDiscount({
  save,
  products,
}: {
  save: string
  products: { slug: string; name: string; active: boolean }[]
}) {
  const { t, i18n } = useTranslation()
  const [state, action] = useActionState(createDiscountAction, EMPTY_DISCOUNT_ACTION_STATE)
  const [scope, setScope] = useState<'all' | 'selected'>('all')
  const selectable = products.filter((product) => product.active)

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
            <span className="relative block">
              <input
                type="date"
                name="startsAt"
                dir={i18n.dir()}
                className={`${INPUT_CLASS} admin-date-input pe-9 text-start`}
              />
              <FaCalendarAlt
                className="pointer-events-none absolute end-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                aria-hidden
              />
            </span>
          </label>
          <label className={LABEL_CLASS}>
            <span className="mb-1 block">{t('shop.admin.discounts.endsAt')}</span>
            <span className="relative block">
              <input
                type="date"
                name="endsAt"
                dir={i18n.dir()}
                className={`${INPUT_CLASS} admin-date-input pe-9 text-start`}
              />
              <FaCalendarAlt
                className="pointer-events-none absolute end-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                aria-hidden
              />
            </span>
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

        {/* Which products the code covers. "All products" leaves the code
            unscoped; picking specific products stores their slugs on the code
            and the checkout only discounts those lines. */}
        <fieldset
          className={`rounded-lg border border-line-soft bg-surface-page/60 p-3 ${
            scope === 'all' ? 'w-fit max-w-full' : ''
          }`}
        >
          <legend className="px-1 text-xs font-medium text-ink-muted">
            {t('shop.admin.discounts.scope')}
          </legend>
          <div className="flex flex-wrap gap-4">
            <label className="inline-flex items-center gap-2 text-sm text-ink">
              <input
                type="radio"
                name="scope"
                value="all"
                checked={scope === 'all'}
                onChange={() => setScope('all')}
                className="h-4 w-4 accent-[var(--admin-accent)]"
              />
              {t('shop.admin.discounts.allProducts')}
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-ink">
              <input
                type="radio"
                name="scope"
                value="selected"
                checked={scope === 'selected'}
                onChange={() => setScope('selected')}
                className="h-4 w-4 accent-[var(--admin-accent)]"
                data-testid="admin-discount-scope-selected"
              />
              {t('shop.admin.discounts.selectedProducts')}
            </label>
          </div>
          {scope === 'selected' && (
            <div className="mt-3">
              {selectable.length === 0 ? (
                <p className="text-xs text-ink-muted">
                  {t('shop.admin.discounts.noProducts')}
                </p>
              ) : (
                <ul
                  className="grid max-h-56 gap-1.5 overflow-y-auto rounded-md border border-line-soft bg-surface-card p-2 sm:grid-cols-2"
                  data-testid="admin-discount-products"
                >
                  {selectable.map((product) => (
                    <li key={product.slug}>
                      <label className="flex items-center gap-2 rounded px-1 py-0.5 text-sm text-ink hover:bg-surface-soft">
                        <input
                          type="checkbox"
                          name="productIds"
                          value={product.slug}
                          className="h-4 w-4 shrink-0 accent-[var(--admin-accent)]"
                        />
                        <span className="min-w-0 truncate">{product.name}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-1 text-[11px] text-ink-muted">
                {t('shop.admin.discounts.scopeHint')}
              </p>
            </div>
          )}
        </fieldset>

        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton label={save} />
        </div>
        <Message state={state} />
      </form>
    </section>
  )
}

function DiscountCard({
  discount,
  products,
  labels,
}: {
  discount: AdminDiscountView
  products: { slug: string; name: string; active: boolean }[]
  labels: { pause: string; resume: string; delete: string }
}) {
  const { t, i18n } = useTranslation()
  const [state, action] = useActionState(setDiscountActiveAction, EMPTY_DISCOUNT_ACTION_STATE)
  const [deleteState, deleteAction] = useActionState(
    deleteDiscountAction,
    EMPTY_DISCOUNT_ACTION_STATE,
  )
  const [copied, setCopied] = useState(false)

  async function copyCode() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(discount.code)
      } else {
        const area = document.createElement('textarea')
        area.value = discount.code
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        document.execCommand('copy')
        document.body.removeChild(area)
      }
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard access can be blocked; the code stays selectable by hand.
    }
  }
  const dateFormatter = new Intl.DateTimeFormat(i18n.language.startsWith('en') ? 'en-GB' : 'he-IL', {
    dateStyle: 'medium',
    timeZone: 'Asia/Jerusalem',
  })
  const date = (value: string) => (value === '' ? null : dateFormatter.format(new Date(value)))
  const names = new Map(products.map((product) => [product.slug, product.name]))
  const assignment =
    discount.productIds === null
      ? t('shop.admin.discounts.appliesToAll')
      : discount.productIds.length === 0
        ? t('shop.admin.discounts.appliesToNone')
        : t('shop.admin.discounts.appliesTo', {
            products: discount.productIds
              .map((slug) => names.get(slug) ?? slug)
              .join(', '),
          })

  const hasConditions =
    (discount.minSubtotal !== null && discount.minSubtotal > 0) ||
    discount.perUserLimit !== null

  return (
    <article
      className={`flex h-full flex-col rounded-xl border border-line-soft bg-surface-card p-3.5 ${
        discount.active ? '' : 'opacity-70'
      }`}
      data-testid={`admin-discount-${discount.code}`}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h3 className="inline-flex min-w-0">
              <button
                type="button"
                onClick={copyCode}
                title={t('shop.admin.discounts.copyCode')}
                aria-label={t('shop.admin.discounts.copyCode')}
                className="inline-flex cursor-pointer items-center rounded-lg border border-line-strong bg-surface-soft px-3 py-1 font-mono text-base font-bold tracking-wide text-ink shadow-sm transition-colors hover:bg-surface-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                data-testid={`admin-discount-copy-${discount.code}`}
              >
                <span dir="ltr">{discount.code}</span>
              </button>
            </h3>
            {copied && (
              <span
                role="status"
                className="rounded-full bg-soft-green/15 px-2 py-0.5 text-[11px] font-semibold text-soft-green"
                data-testid={`admin-discount-copied-${discount.code}`}
              >
                {t('shop.admin.discounts.copied')}
              </span>
            )}
          </div>
          <span
            className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none ${
              discount.active
                ? 'bg-soft-green/15 text-soft-green'
                : 'bg-danger/10 text-danger'
            }`}
          >
            {discount.active
              ? t('shop.admin.discounts.active')
              : t('shop.admin.discounts.paused')}
          </span>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-1.5">
          <p className="text-sm font-semibold leading-snug text-ink">
            <ValueLabel discount={discount} />
          </p>
          <p
            className="inline-flex items-center rounded-full border border-line-strong bg-surface-soft px-2.5 py-1 text-xs font-semibold tabular-nums text-ink"
            data-testid={`admin-discount-usage-${discount.code}`}
          >
            {t('shop.admin.discounts.usage', { count: discount.redeemedCount })}
            {discount.maxRedemptions !== null && (
              <> {t('shop.admin.discounts.usageOfMax', { max: discount.maxRedemptions })}</>
            )}
          </p>
        </div>
        <div className="my-2 px-1 space-y-0.5 border-t border-line-soft pt-2 leading-tight">
          {hasConditions && (
            <p className="flex flex-wrap items-center gap-x-1 gap-y-0 !text-sm text-ink-muted">
              {discount.minSubtotal !== null && discount.minSubtotal > 0 && (
                <span>
                  {t('shop.admin.discounts.minimumShort', {
                    amount: formatCurrency(discount.minSubtotal),
                  })}
                </span>
              )}
              {discount.minSubtotal !== null &&
                discount.minSubtotal > 0 &&
                discount.perUserLimit !== null && <span aria-hidden>·</span>}
              {discount.perUserLimit !== null && (
                <span>
                  {t('shop.admin.discounts.perUserShort', { count: discount.perUserLimit })}
                </span>
              )}
            </p>
          )}
          <p className="!text-sm text-ink-muted">
            {discount.startsAt === '' && discount.endsAt === ''
              ? t('shop.admin.discounts.always')
              : t('shop.admin.discounts.dates', {
                  start: date(discount.startsAt) ?? t('shop.admin.discounts.now'),
                  end: date(discount.endsAt) ?? t('shop.admin.discounts.noEnd'),
                })}
          </p>
          <p
            className="!text-sm text-ink-muted"
            data-testid={`admin-discount-products-${discount.code}`}
          >
            {assignment}
          </p>
        </div>
      </div>

      <div className="mt-auto grid grid-cols-2 gap-2 border-t border-line-soft pt-3">
        <form action={action} className="w-full">
          <input type="hidden" name="id" value={discount.id} />
          <input type="hidden" name="active" value={discount.active ? 'false' : 'true'} />
          <button type="submit" className={`${SECONDARY_BUTTON_CLASS} w-full`}>
            {discount.active ? labels.pause : labels.resume}
          </button>
        </form>
        <ConfirmForm
          action={deleteAction}
          confirmTitle={t('shop.admin.discounts.deleteConfirmTitle')}
          confirmBody={t('shop.admin.discounts.deleteConfirm')}
          confirmLabel={labels.delete}
          cancelLabel={t('shop.admin.discounts.cancel')}
          className="w-full"
          buttonClassName="inline-flex w-full items-center justify-center rounded-lg border border-line-strong px-4 py-2 text-sm font-semibold text-danger transition-colors hover:border-danger/40 hover:bg-danger/10"
          buttonContent={labels.delete}
          buttonTestId={`admin-discount-delete-${discount.code}`}
          dialogTestId={`admin-discount-delete-dialog-${discount.code}`}
        >
          <input type="hidden" name="id" value={discount.id} />
        </ConfirmForm>
      </div>
      <Message state={state} />
      <Message state={deleteState} />
    </article>
  )
}

export function AdminDiscounts({
  discounts,
  products,
}: {
  discounts: AdminDiscountView[]
  products: { slug: string; name: string; active: boolean }[]
}) {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const labels = {
    save: t('shop.admin.discounts.save'),
    pause: t('shop.admin.discounts.pause'),
    resume: t('shop.admin.discounts.resume'),
    delete: t('shop.admin.discounts.delete'),
  }
  const activeCount = discounts.filter((discount) => discount.active).length
  const pausedCount = discounts.length - activeCount
  const redemptions = discounts.reduce((total, discount) => total + discount.redeemedCount, 0)
  const productNames = new Map(products.map((product) => [product.slug, product.name]))
  const needle = search.trim().toLowerCase()
  const filteredDiscounts = discounts.filter(
    (discount) =>
      needle === '' ||
      discount.code.toLowerCase().includes(needle) ||
      (discount.productIds ?? []).some(
        (slug) =>
          slug.toLowerCase().includes(needle) ||
          (productNames.get(slug) ?? '').toLowerCase().includes(needle),
      ),
  )

  return (
    <AdminShell active="discounts">
      <div>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="admin-discounts-title">
          {t('shop.admin.discounts.title')}
        </h1>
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

      <CreateDiscount save={labels.save} products={products} />

      <section className="mt-8" data-testid="admin-discount-list">
        <h2 className="text-lg font-semibold text-ink">
          {t('shop.admin.discounts.count', { count: filteredDiscounts.length })}
        </h2>
        {discounts.length > 0 && (
          <label className="mt-3 block w-full text-xs text-ink-muted sm:w-[calc(50%-0.375rem)] xl:w-[calc(33.333%-0.5rem)]">
            <span className="sr-only">{t('shop.admin.discounts.searchLabel')}</span>
            <div className="relative">
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                maxLength={80}
                placeholder={t('shop.admin.discounts.searchPlaceholder')}
                className={`${INPUT_CLASS} pe-9`}
                data-testid="admin-discounts-search"
              />
              {search !== '' && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label={t('shop.admin.discounts.clearSearch')}
                  className="absolute end-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-lg leading-none text-ink-muted hover:bg-surface-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                  data-testid="admin-discounts-search-clear"
                >
                  ×
                </button>
              )}
            </div>
          </label>
        )}
        {discounts.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">{t('shop.admin.discounts.empty')}</p>
        ) : filteredDiscounts.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted" data-testid="admin-discounts-no-matches">
            {t('shop.admin.discounts.noMatches')}
          </p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredDiscounts.map((discount) => (
              <DiscountCard
                key={discount.id}
                discount={discount}
                products={products}
                labels={labels}
              />
            ))}
          </div>
        )}
      </section>
    </AdminShell>
  )
}
