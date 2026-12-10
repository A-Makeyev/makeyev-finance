'use client'

import { useActionState, useCallback, useEffect, useState } from 'react'
import { FaArchive } from 'react-icons/fa'
import { useFormStatus } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link } from '@/router'
import { formatCurrency } from '@/lib/format'
import { AppModal } from '@/components/ui/AppModal'
import { AdminShell, AdminStatGrid } from './AdminShell'
import { AppSelect } from '@/components/ui/AppSelect'
import { AdminStock } from './AdminStock'
import {
  MAX_PRODUCT_PHOTOS,
  SHOP_BADGES,
  SHOP_COLOURS,
  SHOP_THEMES,
  lowStockSizes,
  pickPopularShopHero,
  pickShopHero,
  type ShopBadge,
  type ShopColour,
  type ShopDesign,
  type ShopGallery,
  type ShopSize,
  type ShopTheme,
} from './product'
import { ShopImage } from './ShopImage'
import type { ShopRatingSummary } from './reviews'
import { ShopStars } from './ShopReviews'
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
          <AppSelect name="colour" defaultValue={product?.colour ?? 'black'}>
            {SHOP_COLOURS.map((colour: ShopColour) => (
              <option key={colour} value={colour}>
                {t(`shop.colours.${colour}`)}
              </option>
            ))}
          </AppSelect>
        </label>
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">{t('shop.admin.products.theme')}</span>
          <AppSelect name="theme" defaultValue={product?.theme ?? 'slogans'}>
            {SHOP_THEMES.map((theme: ShopTheme) => (
              <option key={theme} value={theme}>
                {t(`shop.themes.${theme}`)}
              </option>
            ))}
          </AppSelect>
        </label>
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">{t('shop.admin.products.badge')}</span>
          <AppSelect name="badge" defaultValue={product?.badge ?? ''}>
            <option value="">{t('shop.admin.products.noBadge')}</option>
            {SHOP_BADGES.map((badge: ShopBadge) => (
              <option key={badge} value={badge}>
                {t(`shop.badges.${badge}`)}
              </option>
            ))}
          </AppSelect>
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

      <div>
        <p className={LABEL_CLASS}>
          <span className="mb-1 block">
            {mode === 'create'
              ? t('shop.admin.products.photos')
              : t('shop.admin.products.replacePhotos')}
          </span>
        </p>
        {product && product.gallery.length > 0 && (
          <ul className="mb-3 flex flex-wrap gap-3">
            {product.gallery.map((photo) => (
              <li key={photo} className="w-[92px]">
                <input type="hidden" name="currentPhoto" value={photo} />
                <div className="relative aspect-square overflow-hidden rounded-lg bg-surface-soft">
                  <ShopImage src={photo} alt="" fill sizes="92px" className="object-cover" />
                </div>
                <label className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <input type="checkbox" name="removePhoto" value={photo} />
                  {t('shop.admin.products.removePhoto')}
                </label>
              </li>
            ))}
          </ul>
        )}
        <input
          type="file"
          name="photos"
          accept="image/png,image/jpeg,image/webp"
          multiple
          required={mode === 'create'}
          className="block w-full text-sm text-ink-muted file:me-3 file:rounded-md file:border-0 file:bg-surface-soft file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-ink"
          data-testid="admin-product-photos"
        />
        <p className="mt-1 text-[11px] text-ink-muted">
          {t('shop.admin.products.photosHint', { max: MAX_PRODUCT_PHOTOS })}
        </p>
      </div>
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
  sold,
  rating,
  isHero,
  stock,
}: {
  product: AdminProductView
  labels: { edit: string; save: string; archive: string; restore: string }
  activeCouponCount: number
  sold: number
  rating: ShopRatingSummary | null
  isHero: boolean
  stock: Record<ShopSize, number> | null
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
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={labels.edit}
        className="relative block aspect-[4/5] w-full overflow-hidden rounded-lg bg-surface-soft"
        data-testid={`admin-product-open-${product.slug}`}
      >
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
        {isHero && product.active && (
          <span className="absolute bottom-2 start-2 rounded-full bg-[var(--admin-accent)] px-2 py-0.5 text-[11px] font-bold text-surface-page">
            {t('shop.admin.products.heroBadge')}
          </span>
        )}
        {!product.active && (
          <span className="absolute end-2 top-2 rounded-full bg-danger px-2 py-0.5 text-[11px] font-bold text-surface-page">
            {t('shop.admin.products.archived')}
          </span>
        )}
      </button>

      {/* Name and edit share one line: the name truncates, the button keeps its
          width, so every card in the row aligns the same way. */}
      <div className="mt-3 flex items-start justify-between gap-2">
        <h3 className="min-w-0 text-base font-semibold leading-snug text-ink">{product.name}</h3>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={SMALL_BUTTON_CLASS}
          data-testid={`admin-product-edit-${product.slug}`}
        >
          {labels.edit}
        </button>
      </div>
      <p className="mt-0.5 truncate text-xs text-ink-muted" dir="ltr">
        {product.slug}
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-ink-muted">
        <span>{t(`shop.colours.${product.colour}`)}</span>
        <span aria-hidden="true">·</span>
        <span>{t(`shop.themes.${product.theme}`)}</span>
      </p>

      {/* What buyers did with this design, and a way straight to its reviews. */}
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-ink-muted">
        <span data-testid={`admin-product-sold-${product.slug}`}>
          {t('shop.admin.products.soldCount', { count: sold })}
        </span>
        <Link
          to={`${isEnglish ? '/en' : ''}/admin/reviews?product=${encodeURIComponent(product.slug)}`}
          className="inline-flex items-center gap-1 rounded-full border border-line-soft px-2 py-0.5 transition-colors hover:bg-surface-soft hover:text-ink"
          data-testid={`admin-product-reviews-${product.slug}`}
        >
          {rating && rating.count > 0 ? (
            <>
              <ShopStars value={rating.average} className="h-3 w-3" />
              <span>{t('shop.admin.products.reviewsCount', { count: rating.count })}</span>
            </>
          ) : (
            <span>{t('shop.admin.products.noReviews')}</span>
          )}
        </Link>
      </div>

      <div className="mt-2 mb-3 flex flex-wrap items-center gap-1.5">
        {onSale ? (
          <span
            className="rounded-full bg-[var(--shop-sale)]/10 px-2 py-0.5 text-xs font-semibold text-[var(--shop-sale)]"
            data-testid={`admin-product-sale-${product.slug}`}
          >
            {product.percentOff !== null
              ? t('shop.percentOff', { percent: product.percentOff })
              : t('shop.admin.products.onSale')}
          </span>
        ) : (
          <span className="rounded-full bg-surface-soft px-2 py-0.5 text-xs font-medium text-ink-muted">
            {t('shop.admin.products.noSale')}
          </span>
        )}
        {activeCouponCount > 0 && (
          <Link
            to={isEnglish ? '/en/admin/discounts' : '/admin/discounts'}
            className="rounded-full border border-line-soft px-2 py-0.5 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink"
            data-testid={`admin-product-coupons-${product.slug}`}
          >
            {t('shop.admin.products.couponsCount', { count: activeCouponCount })}
          </Link>
        )}
        {product.displayPrice !== null && (
          <span className="text-xs text-ink-muted">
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
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted transition-colors hover:text-ink"
            data-testid={`admin-product-archive-${product.slug}`}
          >
            <FaArchive className="h-3 w-3" aria-hidden />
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
        <h2 className="pe-8 text-lg font-semibold text-ink">{labels.edit}</h2>
        <div className="mt-4">
          <EditProductForm product={product} labels={labels} onClose={close} />
        </div>
        <AdminStock stock={stock} compact />
      </AppModal>
    </article>
  )
}

export function AdminProducts({
  products,
  activeCouponCount,
  stock,
  soldUnits,
  ratings,
}: {
  products: AdminProductView[]
  activeCouponCount: number
  stock: Record<ShopSize, number> | null
  /** Units sold per design across paid orders. */
  soldUnits: Record<string, number>
  /** Published review aggregates per design. */
  ratings: Record<string, ShopRatingSummary>
}) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const labels = {
    add: t('shop.admin.products.add'),
    edit: t('shop.admin.products.edit'),
    save: t('shop.admin.products.save'),
    archive: t('shop.admin.products.archive'),
    restore: t('shop.admin.products.restore'),
  }
  const active = products.filter((product) => product.active)
  const archived = products.filter((product) => !product.active)
  const lowStock = stock === null ? 0 : lowStockSizes(stock).length
  const needle = query.trim().toLocaleLowerCase()
  const matches = (product: AdminProductView) =>
    needle === '' ||
    product.name.toLocaleLowerCase().includes(needle) ||
    product.slug.toLocaleLowerCase().includes(needle)
  const visibleActive = active.filter(matches)
  const visibleArchived = archived.filter(matches)
  // The storefront hero is computed the same way here, so the admin sees which
  // design currently leads and does not go looking for a manual flag.
  const heroDesigns: ShopDesign[] = active.map((product) => ({
    slug: product.slug,
    name: product.name,
    gallery: product.gallery as unknown as ShopGallery,
    colour: product.colour,
    theme: product.theme,
    featured: product.featured,
    ...(ratings[product.slug]?.count ? { rating: ratings[product.slug] } : {}),
  }))
  const heroSlug =
    (pickPopularShopHero(heroDesigns, soldUnits) ?? pickShopHero(heroDesigns))?.slug ?? null

  return (
    <AdminShell active="products">
      <div>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="admin-products-title">
          {t('shop.admin.products.title')}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
          {t('shop.admin.products.intro')}
        </p>
      </div>

      <div className="mt-5">
        <AdminStatGrid
          stats={[
            {
              label: t('shop.admin.stats.activeProducts'),
              value: active.length,
              testid: 'admin-stat-active-products',
            },
            {
              label: t('shop.admin.stats.archivedProducts'),
              value: archived.length,
              testid: 'admin-stat-archived-products',
            },
            {
              label: t('shop.admin.stats.lowStockSizes'),
              value: stock === null ? '-' : lowStock,
              testid: 'admin-stat-low-stock',
            },
            {
              label: t('shop.admin.stats.activeCoupons'),
              value: activeCouponCount,
              testid: 'admin-stat-active-coupons',
            },
          ]}
        />
      </div>

      <CreateProduct labels={labels} />

        <section className="mt-8" data-testid="admin-product-list">
          <h2 className="text-lg font-semibold text-ink">
            {t('shop.admin.products.activeCount', { count: visibleActive.length })}
          </h2>
          <label className="mt-3 block max-w-xs text-xs text-ink-muted">
            <span className="mb-1 block font-medium">
              {t('shop.admin.products.searchLabel')}
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              maxLength={80}
              placeholder={t('shop.admin.products.searchPlaceholder')}
              className="w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
              data-testid="admin-products-search"
            />
          </label>

          {visibleActive.length === 0 && visibleArchived.length === 0 ? (
            <p
              className="mt-3 rounded-xl border border-line-soft bg-surface-card px-5 py-6 text-sm text-ink-muted"
              data-testid="admin-products-no-matches"
            >
              {t('shop.admin.products.noMatches')}
            </p>
          ) : (
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleActive.map((product) => (
                <EditProduct
                  key={product.slug}
                  product={product}
                  labels={labels}
                  activeCouponCount={activeCouponCount}
                  sold={soldUnits[product.slug] ?? 0}
                  rating={ratings[product.slug] ?? null}
                  isHero={product.slug === heroSlug}
                  stock={stock}
                />
              ))}
            </div>
          )}

          {visibleArchived.length > 0 && (
            <>
              <h2 className="mt-8 text-lg font-semibold text-ink">
                {t('shop.admin.products.archivedCount', { count: visibleArchived.length })}
              </h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visibleArchived.map((product) => (
                  <EditProduct
                    key={product.slug}
                    product={product}
                    labels={labels}
                    activeCouponCount={activeCouponCount}
                    sold={soldUnits[product.slug] ?? 0}
                    rating={ratings[product.slug] ?? null}
                    isHero={false}
                    stock={stock}
                  />
                ))}
              </div>
            </>
          )}
        </section>
    </AdminShell>
  )
}
