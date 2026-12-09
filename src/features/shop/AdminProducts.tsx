'use client'

import { useActionState, useCallback, useEffect, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link } from '@/router'
import { formatCurrency } from '@/lib/format'
import { AppModal } from '@/components/ui/AppModal'
import {
  SHOP_BADGES,
  SHOP_COLOURS,
  SHOP_THEMES,
  type ShopBadge,
  type ShopColour,
  type ShopTheme,
} from './product'
import { ShopImage } from './ShopImage'
import {
  EMPTY_PRODUCT_ACTION_STATE,
  type AdminProductView,
  type ProductActionState,
} from './adminProduct'
import {
  createProductAction,
  setProductActiveAction,
  updateProductAction,
} from '@/server/shop/productActions'

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink placeholder:text-ink-muted'
const LABEL_CLASS = 'block text-xs font-medium text-ink-muted'
const PRIMARY_BUTTON_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-surface-page transition-opacity hover:opacity-90 disabled:opacity-50'
const SECONDARY_BUTTON_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft'
const SMALL_BUTTON_CLASS =
  'inline-flex shrink-0 items-center justify-center rounded-lg border border-line-strong px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:bg-surface-soft'

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={PRIMARY_BUTTON_CLASS}>
      {pending ? '...' : label}
    </button>
  )
}

function Message({ state }: { state: ProductActionState }) {
  const { t } = useTranslation()
  if (state.message === '') return null
  const key = `shop.admin.products.messages.${state.message}`
  const text = t(key)
  return (
    <p
      role="status"
      className={`mt-3 rounded-lg px-3 py-2 text-sm ${
        state.ok ? 'bg-surface-soft text-ink' : 'bg-danger/10 text-danger'
      }`}
      data-testid="admin-product-message"
    >
      {text === key ? t('shop.admin.products.messages.error') : text}
    </p>
  )
}

function ProductFields({
  product,
  mode,
}: {
  product?: AdminProductView
  mode: 'create' | 'edit'
}) {
  const { t } = useTranslation()
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">{t('shop.admin.products.name')}</span>
          <input
            name="name"
            required
            maxLength={80}
            defaultValue={product?.name ?? ''}
            className={INPUT_CLASS}
            data-testid="admin-product-name"
          />
        </label>
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">{t('shop.admin.products.slug')}</span>
          <input
            name="slug"
            required={mode === 'edit'}
            readOnly={mode === 'edit'}
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            defaultValue={product?.slug ?? ''}
            placeholder={t('shop.admin.products.slugHint')}
            dir="ltr"
            className={`${INPUT_CLASS} read-only:bg-surface-soft`}
            data-testid="admin-product-slug"
          />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">{t('shop.admin.products.colour')}</span>
          <select name="colour" defaultValue={product?.colour ?? 'black'} className={INPUT_CLASS}>
            {SHOP_COLOURS.map((colour: ShopColour) => (
              <option key={colour} value={colour}>
                {t(`shop.colours.${colour}`)}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">{t('shop.admin.products.theme')}</span>
          <select name="theme" defaultValue={product?.theme ?? 'slogans'} className={INPUT_CLASS}>
            {SHOP_THEMES.map((theme: ShopTheme) => (
              <option key={theme} value={theme}>
                {t(`shop.themes.${theme}`)}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">{t('shop.admin.products.badge')}</span>
          <select name="badge" defaultValue={product?.badge ?? ''} className={INPUT_CLASS}>
            <option value="">{t('shop.admin.products.noBadge')}</option>
            {SHOP_BADGES.map((badge: ShopBadge) => (
              <option key={badge} value={badge}>
                {t(`shop.badges.${badge}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Price fields. An empty base price means the env price applies; an
          empty sale price means no sale. The server rejects a sale that is not
          below the base price. */}
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">{t('shop.admin.products.price')}</span>
          <input
            type="number"
            name="price"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            defaultValue={product?.price ?? ''}
            placeholder={t('shop.admin.products.priceFromEnv')}
            className={INPUT_CLASS}
            data-testid="admin-product-price"
          />
        </label>
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">{t('shop.admin.products.salePrice')}</span>
          <input
            type="number"
            name="salePrice"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            defaultValue={product?.salePrice ?? ''}
            className={INPUT_CLASS}
            data-testid="admin-product-sale-price"
          />
        </label>
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">{t('shop.admin.products.saleEndsAt')}</span>
          <input
            type="date"
            name="saleEndsAt"
            defaultValue={product?.saleEndsAt ?? ''}
            className={INPUT_CLASS}
            data-testid="admin-product-sale-end"
          />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">{t('shop.admin.products.descriptionHe')}</span>
          <textarea
            name="descriptionHe"
            required
            maxLength={400}
            rows={3}
            defaultValue={product?.description.he ?? ''}
            dir="rtl"
            className={INPUT_CLASS}
          />
        </label>
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">{t('shop.admin.products.descriptionEn')}</span>
          <textarea
            name="descriptionEn"
            required
            maxLength={400}
            rows={3}
            defaultValue={product?.description.en ?? ''}
            dir="ltr"
            className={INPUT_CLASS}
          />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">
            {mode === 'create'
              ? t('shop.admin.products.backImage')
              : t('shop.admin.products.replaceBack')}
          </span>
          <input
            type="file"
            name="backImage"
            accept="image/png,image/jpeg,image/webp"
            required={mode === 'create'}
            className="block w-full text-sm text-ink-muted file:me-3 file:rounded-md file:border-0 file:bg-surface-soft file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-ink"
          />
        </label>
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">
            {mode === 'create'
              ? t('shop.admin.products.frontImage')
              : t('shop.admin.products.replaceFront')}
          </span>
          <input
            type="file"
            name="frontImage"
            accept="image/png,image/jpeg,image/webp"
            className="block w-full text-sm text-ink-muted file:me-3 file:rounded-md file:border-0 file:bg-surface-soft file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-ink"
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-5">
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" name="featured" defaultChecked={product?.featured ?? false} />
          {t('shop.admin.products.featured')}
        </label>
        {product?.gallery[1] && (
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" name="removeFront" />
            {t('shop.admin.products.removeFront')}
          </label>
        )}
      </div>

      {product && (
        <>
          <input type="hidden" name="currentBack" value={product.gallery[0]} />
          <input type="hidden" name="currentFront" value={product.gallery[1] ?? ''} />
        </>
      )}
    </div>
  )
}

function CreateProduct({ labels }: { labels: { add: string; save: string } }) {
  const { t } = useTranslation()
  const [state, action] = useActionState(createProductAction, EMPTY_PRODUCT_ACTION_STATE)

  return (
    <details className="mt-6 rounded-xl border border-line-soft bg-surface-card p-5" data-testid="admin-product-create">
      <summary className="cursor-pointer text-lg font-semibold text-ink">{labels.add}</summary>
      <form action={action} className="mt-4">
        <ProductFields mode="create" />
        <div className="mt-4 flex items-center gap-3">
          <SubmitButton label={labels.save} />
          <span className="text-xs text-ink-muted">{t('shop.admin.products.imageHint')}</span>
        </div>
        <Message state={state} />
      </form>
    </details>
  )
}

/** The edit form lives inside the modal, so its action state resets each time
 *  the modal is opened instead of showing the previous save message. */
function EditProductForm({
  product,
  labels,
  onClose,
}: {
  product: AdminProductView
  labels: { save: string }
  onClose: () => void
}) {
  const [state, action] = useActionState(updateProductAction, EMPTY_PRODUCT_ACTION_STATE)

  useEffect(() => {
    if (state.ok) onClose()
  }, [state.ok, onClose])

  return (
    <form action={action}>
      <ProductFields product={product} mode="edit" />
      <div className="mt-4 flex items-center gap-3">
        <SubmitButton label={labels.save} />
      </div>
      <Message state={state} />
    </form>
  )
}

function EditProduct({
  product,
  labels,
  activeCouponCount,
}: {
  product: AdminProductView
  labels: { edit: string; save: string; archive: string; restore: string }
  activeCouponCount: number
}) {
  const { t, i18n } = useTranslation()
  const isEnglish = i18n.language.startsWith('en')
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const [archiveState, archiveAction] = useActionState(
    setProductActiveAction,
    EMPTY_PRODUCT_ACTION_STATE,
  )
  const onSale = product.compareAtPrice !== null

  return (
    <article
      className={`flex h-full flex-col rounded-xl border border-line-soft bg-surface-card p-3 ${
        product.active ? '' : 'opacity-70'
      }`}
      data-testid={`admin-product-${product.slug}`}
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-surface-soft">
        <ShopImage
          src={product.gallery[0]}
          alt=""
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover"
        />
        {product.badge && (
          <span className="absolute start-2 top-2 rounded-full bg-ink/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-surface-page">
            {t(`shop.badges.${product.badge}`)}
          </span>
        )}
        {!product.active && (
          <span className="absolute end-2 top-2 rounded-full bg-danger px-2 py-0.5 text-[10px] font-bold text-surface-page">
            {t('shop.admin.products.archived')}
          </span>
        )}
      </div>

      {/* Name and edit share one line: the name truncates, the button keeps its
          width, so every card in the row aligns the same way. */}
      <div className="mt-3 flex items-start justify-between gap-2">
        <h3 className="min-w-0 text-sm font-semibold leading-snug text-ink">{product.name}</h3>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={SMALL_BUTTON_CLASS}
          data-testid={`admin-product-edit-${product.slug}`}
        >
          {labels.edit}
        </button>
      </div>
      <p className="mt-0.5 truncate text-[11px] text-ink-muted" dir="ltr">
        {product.slug}
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-ink-muted">
        <span>{t(`shop.colours.${product.colour}`)}</span>
        <span aria-hidden="true">·</span>
        <span>{t(`shop.themes.${product.theme}`)}</span>
        {product.featured && (
          <>
            <span aria-hidden="true">·</span>
            <span>{t('shop.admin.products.featured')}</span>
          </>
        )}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {onSale ? (
          <span
            className="rounded-full bg-[var(--shop-sale)]/10 px-2 py-0.5 text-[11px] font-semibold text-[var(--shop-sale)]"
            data-testid={`admin-product-sale-${product.slug}`}
          >
            {product.percentOff !== null
              ? t('shop.percentOff', { percent: product.percentOff })
              : t('shop.admin.products.onSale')}
          </span>
        ) : (
          <span className="rounded-full bg-surface-soft px-2 py-0.5 text-[11px] font-medium text-ink-muted">
            {t('shop.admin.products.noSale')}
          </span>
        )}
        {activeCouponCount > 0 && (
          <Link
            to={isEnglish ? '/en/admin/discounts' : '/admin/discounts'}
            className="rounded-full border border-line-soft px-2 py-0.5 text-[11px] font-medium text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink"
            data-testid={`admin-product-coupons-${product.slug}`}
          >
            {t('shop.admin.products.couponsCount', { count: activeCouponCount })}
          </Link>
        )}
        {product.displayPrice !== null && (
          <span className="text-[11px] text-ink-muted">
            {onSale && product.compareAtPrice !== null ? (
              <>
                <span className="font-semibold text-ink">
                  {formatCurrency(product.displayPrice)}
                </span>{' '}
                <span className="line-through">{formatCurrency(product.compareAtPrice)}</span>
              </>
            ) : (
              formatCurrency(product.displayPrice)
            )}
          </span>
        )}
      </div>

      <div className="mt-auto border-t border-line-soft pt-2.5">
        <form
          action={archiveAction}
          className="flex items-center justify-between gap-2"
          onSubmit={(event) => {
            if (!window.confirm(t('shop.admin.products.archiveConfirm'))) {
              event.preventDefault()
            }
          }}
        >
          <input type="hidden" name="slug" value={product.slug} />
          <input type="hidden" name="active" value={product.active ? 'false' : 'true'} />
          <button
            type="submit"
            className="text-[11px] font-semibold text-ink-muted transition-colors hover:text-ink"
            data-testid={`admin-product-archive-${product.slug}`}
          >
            {product.active ? labels.archive : labels.restore}
          </button>
        </form>
        <Message state={archiveState} />
      </div>

      <AppModal
        open={open}
        onOpenChange={setOpen}
        testId={`admin-product-modal-${product.slug}`}
        dir={i18n.dir()}
        contentClassName="!max-w-[720px] p-5"
      >
        <h2 className="pe-8 text-lg font-semibold text-ink">
          {labels.edit}: {product.name}
        </h2>
        <div className="mt-4">
          <EditProductForm product={product} labels={labels} onClose={close} />
        </div>
      </AppModal>
    </article>
  )
}

export function AdminProducts({
  products,
  activeCouponCount,
}: {
  products: AdminProductView[]
  activeCouponCount: number
}) {
  const { t, i18n } = useTranslation()
  const isEnglish = i18n.language.startsWith('en')
  const labels = {
    add: t('shop.admin.products.add'),
    edit: t('shop.admin.products.edit'),
    save: t('shop.admin.products.save'),
    archive: t('shop.admin.products.archive'),
    restore: t('shop.admin.products.restore'),
  }
  const active = products.filter((product) => product.active)
  const archived = products.filter((product) => !product.active)

  return (
    <main className="below-chrome min-h-screen bg-surface-page px-4 pb-20">
      <div className="mx-auto w-full max-w-[1200px] pt-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="admin-products-title">
              {t('shop.admin.products.title')}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
              {t('shop.admin.products.intro')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to={isEnglish ? '/en/admin/discounts' : '/admin/discounts'}
              className={SECONDARY_BUTTON_CLASS}
              data-testid="admin-products-coupons"
            >
              {t('shop.admin.products.couponsActive', { count: activeCouponCount })}
            </Link>
            <Link
              to={isEnglish ? '/en/admin/reviews' : '/admin/reviews'}
              className={SECONDARY_BUTTON_CLASS}
            >
              {t('shop.admin.reviews.title')}
            </Link>
            <Link
              to={isEnglish ? '/en/admin/orders' : '/admin/orders'}
              className={SECONDARY_BUTTON_CLASS}
            >
              {t('shop.admin.products.backToOrders')}
            </Link>
          </div>
        </div>

        <CreateProduct labels={labels} />

        <section className="mt-8" data-testid="admin-product-list">
          <h2 className="text-lg font-semibold text-ink">
            {t('shop.admin.products.activeCount', { count: active.length })}
          </h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {active.map((product) => (
              <EditProduct
                key={product.slug}
                product={product}
                labels={labels}
                activeCouponCount={activeCouponCount}
              />
            ))}
          </div>

          {archived.length > 0 && (
            <>
              <h2 className="mt-8 text-lg font-semibold text-ink">
                {t('shop.admin.products.archivedCount', { count: archived.length })}
              </h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {archived.map((product) => (
                  <EditProduct
                    key={product.slug}
                    product={product}
                    labels={labels}
                    activeCouponCount={activeCouponCount}
                  />
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  )
}
