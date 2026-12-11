'use client'

import { useActionState, useCallback, useEffect, useRef, useState } from 'react'
import { FaArchive, FaSpinner, FaTrash } from 'react-icons/fa'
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
  MAX_SHOP_THEME_LENGTH,
  SHOP_COLOURS,
  lowStockSizes,
  pickPopularShopHero,
  pickShopHero,
  shopThemeName,
  shopThemeOptions,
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
  'inline-flex shrink-0 items-center justify-center rounded-lg border border-line-strong px-2.5 py-1 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft'
/** Six per page: two rows of the three-column grid, three of the two-column one. */
const ADMIN_PAGE_SIZE = 6

/**
 * The label keeps its space while the request is in flight and the spinner is
 * laid over it, so the button never changes width mid-save.
 */
function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={`${PRIMARY_BUTTON_CLASS} relative`}
    >
      <span className={pending ? 'invisible' : undefined}>{label}</span>
      {pending && (
        <FaSpinner className="absolute h-4 w-4 animate-spin" aria-hidden />
      )}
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

/** A series label: translated for the built-in ones, humanized otherwise. */
function useThemeLabel() {
  const { t } = useTranslation()
  return (theme: ShopTheme) =>
    t(`shop.themes.${theme}`, { defaultValue: shopThemeName(theme) })
}

function ProductFields({
  product,
  mode,
  stock,
  themeOptions,
  onDirty,
}: {
  product?: AdminProductView
  mode: 'create' | 'edit'
  stock: Record<ShopSize, number> | null
  themeOptions: readonly ShopTheme[]
  /** Called from the edit modal when a photo is removed locally. */
  onDirty?: () => void
}) {
  const { t, i18n } = useTranslation()
  const themeLabel = useThemeLabel()
  const [removedPhotos, setRemovedPhotos] = useState<string[]>([])
  const selectedTheme = product?.theme ?? 'slogans'
  const themeChoices = themeOptions.includes(selectedTheme)
    ? themeOptions
    : [selectedTheme, ...themeOptions]

  function requestRemovePhoto(photo: string) {
    if (!window.confirm(t('shop.admin.products.removePhotoConfirm'))) return
    setRemovedPhotos((current) => (current.includes(photo) ? current : [...current, photo]))
    onDirty?.()
  }

  return (
    // One direction for the whole form: Hebrew renders every input RTL (the
    // slug and the date picker included) and English renders them LTR.
    <div className="grid gap-4" dir={i18n.dir()}>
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
          <AppSelect name="theme" defaultValue={selectedTheme}>
            {themeChoices.map((theme) => (
              <option key={theme} value={theme}>
                {themeLabel(theme)}
              </option>
            ))}
          </AppSelect>
        </label>
        <label className={LABEL_CLASS}>
          <span className="mb-1 block">{t('shop.admin.products.newTheme')}</span>
          <input
            name="newTheme"
            maxLength={MAX_SHOP_THEME_LENGTH}
            placeholder={t('shop.admin.products.newThemeHint')}
            className={INPUT_CLASS}
            data-testid="admin-product-new-theme"
          />
        </label>
      </div>

      {/* Name first, slug directly below it: the slug is derived from the
          name, so the two read as one field pair rather than a row. */}
      <div className="grid gap-3">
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
            className={`${INPUT_CLASS} read-only:bg-surface-soft`}
            data-testid="admin-product-slug"
          />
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
            dir={i18n.dir()}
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

      {/* Stock sits right before the photos and shares its own compact controls
          rather than a form per size, so it no longer takes a whole panel. */}
      <AdminStock stock={stock} />

      <div>
        <p className={LABEL_CLASS}>
          <span className="mb-1 block">{t('shop.admin.products.photos')}</span>
        </p>
        {product && product.gallery.length > 0 && (
          <ul className="mb-3 flex flex-wrap gap-3">
            {product.gallery.map((photo) =>
              removedPhotos.includes(photo) ? (
                <li key={photo} hidden>
                  <input type="hidden" name="removePhoto" value={photo} />
                </li>
              ) : (
                <li key={photo} className="w-[92px]">
                  <input type="hidden" name="currentPhoto" value={photo} />
                  <div className="admin-photo-tile relative aspect-square overflow-hidden rounded-lg">
                    <ShopImage
                      src={photo}
                      alt=""
                      fill
                      sizes="92px"
                      className="object-contain p-1"
                    />
                    <button
                      type="button"
                      onClick={() => requestRemovePhoto(photo)}
                      aria-label={t('shop.admin.products.removePhoto')}
                      title={t('shop.admin.products.removePhoto')}
                      className="absolute end-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-danger text-surface-page shadow-sm transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                      data-testid={`admin-product-remove-photo-${photo}`}
                    >
                      <FaTrash className="h-2.5 w-2.5" aria-hidden />
                    </button>
                  </div>
                </li>
              ),
            )}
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

function CreateProduct({
  labels,
  stock,
  themeOptions,
}: {
  labels: { add: string; save: string }
  stock: Record<ShopSize, number> | null
  themeOptions: readonly ShopTheme[]
}) {
  const { t } = useTranslation()
  const [state, action] = useActionState(createProductAction, EMPTY_PRODUCT_ACTION_STATE)

  return (
    <details className="mt-6 rounded-xl border border-line-soft bg-surface-card p-5" data-testid="admin-product-create">
      <summary className="cursor-pointer text-lg font-semibold text-ink">{labels.add}</summary>
      <form action={action} className="mt-4">
        <ProductFields mode="create" stock={stock} themeOptions={themeOptions} />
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
  stock,
  themeOptions,
  formRef,
  onDirty,
  onSaved,
}: {
  product: AdminProductView
  labels: { save: string }
  stock: Record<ShopSize, number> | null
  themeOptions: readonly ShopTheme[]
  formRef: React.RefObject<HTMLFormElement | null>
  onDirty: () => void
  onSaved: () => void
}) {
  const [state, action] = useActionState(updateProductAction, EMPTY_PRODUCT_ACTION_STATE)

  useEffect(() => {
    if (state.ok) onSaved()
  }, [state.ok, onSaved])

  return (
    <form ref={formRef} action={action} onChange={onDirty}>
      <ProductFields
        product={product}
        mode="edit"
        stock={stock}
        themeOptions={themeOptions}
        onDirty={onDirty}
      />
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
  themeOptions,
}: {
  product: AdminProductView
  labels: { edit: string; save: string; archive: string; restore: string }
  activeCouponCount: number
  sold: number
  rating: ShopRatingSummary | null
  isHero: boolean
  stock: Record<ShopSize, number> | null
  themeOptions: readonly ShopTheme[]
}) {
  const { t, i18n } = useTranslation()
  const themeLabel = useThemeLabel()
  const isEnglish = i18n.language.startsWith('en')
  const [open, setOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const [archiveState, archiveAction] = useActionState(
    setProductActiveAction,
    EMPTY_PRODUCT_ACTION_STATE,
  )
  const onSale = product.compareAtPrice !== null

  const markDirty = useCallback(() => setDirty(true), [])

  const openEditor = useCallback(() => {
    setDirty(false)
    setOpen(true)
  }, [])

  /** Closing a changed form asks first, exactly like the calculator. */
  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (next) {
        setOpen(true)
        return
      }
      if (dirty) {
        setConfirmOpen(true)
        return
      }
      setOpen(false)
    },
    [dirty],
  )

  const onSaved = useCallback(() => {
    setDirty(false)
    setOpen(false)
  }, [])

  const leaveWithoutSaving = useCallback(() => {
    setConfirmOpen(false)
    setDirty(false)
    setOpen(false)
  }, [])

  const saveFromConfirm = useCallback(() => {
    setConfirmOpen(false)
    formRef.current?.requestSubmit()
  }, [])

  return (
    <article
      className={`admin-product-card shop-tile-surface flex h-full flex-col overflow-hidden rounded-2xl ${
        product.active ? '' : 'opacity-70'
      }`}
      data-testid={`admin-product-${product.slug}`}
    >
      <button
        type="button"
        onClick={openEditor}
        aria-label={labels.edit}
        className="shop-photo-tile relative block aspect-[4/5] w-full overflow-hidden"
        data-testid={`admin-product-open-${product.slug}`}
      >
        <ShopImage
          src={product.gallery[0]}
          alt=""
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-contain p-[9%]"
        />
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

      {/* One card around the photo and the text, so the details sit on the
          same surface as the image instead of on the page under it. */}
      <div className="flex flex-1 flex-col px-3 pb-3 pt-2">
      {/* Name and edit share one line: the name truncates, the button keeps its
          width, so every card in the row aligns the same way. */}
      <div className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 text-lg font-semibold leading-snug text-ink">{product.name}</h3>
        <button type="button" onClick={openEditor} className={SMALL_BUTTON_CLASS} data-testid={`admin-product-edit-${product.slug}`}>
          {labels.edit}
        </button>
      </div>
      {/* The slug keeps LTR characters but aligns to the card's reading start,
          so it sits under the name in Hebrew instead of under the edit button. */}
      <p className="mt-0.5 truncate text-sm text-ink-muted">
        <span dir="ltr">{product.slug}</span>
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-ink">
        <span>{t(`shop.colours.${product.colour}`)}</span>
        <span aria-hidden="true">·</span>
        <span>{themeLabel(product.theme)}</span>
      </p>

      {/* What buyers did with this design, and a way straight to its reviews. */}
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-ink">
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
              <span className="font-semibold">
                {new Intl.NumberFormat(i18n.language, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                }).format(rating.average)}
              </span>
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
            className="rounded-full bg-[var(--shop-sale)]/10 px-2 py-0.5 text-sm font-semibold text-[var(--shop-sale)]"
            data-testid={`admin-product-sale-${product.slug}`}
          >
            {product.percentOff !== null
              ? t('shop.percentOff', { percent: product.percentOff })
              : t('shop.admin.products.onSale')}
          </span>
        ) : (
          <span className="rounded-full bg-surface-soft px-2 py-0.5 text-sm font-medium text-ink">
            {t('shop.admin.products.noSale')}
          </span>
        )}
        {activeCouponCount > 0 && (
          <Link
            to={isEnglish ? '/en/admin/discounts' : '/admin/discounts'}
            className="rounded-full border border-line-soft px-2 py-0.5 text-sm font-medium text-ink transition-colors hover:bg-surface-soft"
            data-testid={`admin-product-coupons-${product.slug}`}
          >
            {t('shop.admin.products.couponsCount', { count: activeCouponCount })}
          </Link>
        )}
        {product.displayPrice !== null && (
          <span className="text-base text-ink">
            {onSale && product.compareAtPrice !== null ? (
              <>
                <span className="font-semibold">
                  {formatCurrency(product.displayPrice)}
                </span>{' '}
                <span className="text-sm line-through text-ink-muted">
                  {formatCurrency(product.compareAtPrice)}
                </span>
              </>
            ) : (
              formatCurrency(product.displayPrice)
            )}
          </span>
        )}
      </div>

      </div>

      <div className="mt-auto border-t border-line-soft px-3 pb-3 pt-2.5">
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
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink transition-opacity hover:opacity-75"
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
        onOpenChange={handleOpenChange}
        testId={`admin-product-modal-${product.slug}`}
        dir={i18n.dir()}
        contentClassName="!max-w-[820px] p-6"
      >
        <h2 className="pe-8 text-lg font-semibold text-ink">{labels.edit}</h2>
        <div className="mt-4">
          <EditProductForm
            product={product}
            labels={labels}
            stock={stock}
            themeOptions={themeOptions}
            formRef={formRef}
            onDirty={markDirty}
            onSaved={onSaved}
          />
        </div>
      </AppModal>

      <AppModal
        open={confirmOpen}
        onOpenChange={(next) => {
          if (!next) setConfirmOpen(false)
        }}
        testId="admin-product-unsaved"
        dir={i18n.dir()}
        contentClassName="max-w-[420px] !border-0 !shadow-[0_12px_32px_rgba(15,15,15,0.30)]"
      >
        <div className="p-6">
          <h3 className="mb-4 text-[20px] font-bold leading-tight text-ink">
            {t('shop.admin.products.unsavedTitle')}
          </h3>
          <p className="text-[15px] leading-relaxed text-ink">
            {t('shop.admin.products.unsavedBody')}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={saveFromConfirm}
              className="rounded-[5px] bg-ink px-5 py-2 text-[15px] font-semibold text-surface-page transition-opacity hover:opacity-90"
              data-testid="admin-product-unsaved-save"
            >
              {t('shop.admin.products.unsavedSave')}
            </button>
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="rounded-[5px] border border-line-strong px-5 py-2 text-[15px] font-medium text-ink-muted transition-colors hover:text-ink"
              data-testid="admin-product-unsaved-stay"
            >
              {t('shop.admin.products.unsavedStay')}
            </button>
            <button
              type="button"
              onClick={leaveWithoutSaving}
              className="rounded-[5px] border border-line-strong px-5 py-2 text-[15px] font-medium text-ink-muted transition-colors hover:text-ink"
              data-testid="admin-product-unsaved-leave"
            >
              {t('shop.admin.products.unsavedLeave')}
            </button>
          </div>
        </div>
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
  const { t, i18n } = useTranslation()
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<'active' | 'archived'>('active')
  const [page, setPage] = useState(1)
  const labels = {
    add: t('shop.admin.products.add'),
    edit: t('shop.admin.products.edit'),
    save: t('shop.admin.products.save'),
    archive: t('shop.admin.products.archive'),
    restore: t('shop.admin.products.restore'),
  }
  const themeOptions = shopThemeOptions(products)
  const active = products.filter((product) => product.active)
  const archived = products.filter((product) => !product.active)
  const lowStock = stock === null ? 0 : lowStockSizes(stock).length
  // Weighted across reviews, not an average of per-product averages, so a
  // design with a single 5 does not count as much as one with forty reviews.
  const ratedActive = active
    .map((product) => ratings[product.slug])
    .filter((summary): summary is ShopRatingSummary => (summary?.count ?? 0) > 0)
  const reviewTotal = ratedActive.reduce((sum, summary) => sum + summary.count, 0)
  const averageRating =
    reviewTotal > 0
      ? ratedActive.reduce((sum, summary) => sum + summary.average * summary.count, 0) /
        reviewTotal
      : null
  const averageRatingLabel =
    averageRating === null
      ? '-'
      : new Intl.NumberFormat(i18n.language, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }).format(averageRating)
  const needle = query.trim().toLocaleLowerCase()
  const matches = (product: AdminProductView) =>
    needle === '' ||
    product.name.toLocaleLowerCase().includes(needle) ||
    product.slug.toLocaleLowerCase().includes(needle)
  const visibleActive = active.filter(matches)
  const visibleArchived = archived.filter(matches)
  // One list at a time, so the archived products are a click away at the top of
  // the section instead of a second grid far below the active ones.
  const shown = tab === 'active' ? visibleActive : visibleArchived
  const totalPages = Math.max(1, Math.ceil(shown.length / ADMIN_PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageItems = shown.slice(
    (currentPage - 1) * ADMIN_PAGE_SIZE,
    currentPage * ADMIN_PAGE_SIZE,
  )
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
              label: t('shop.admin.stats.averageRating'),
              value: averageRatingLabel,
              testid: 'admin-stat-average-rating',
            },
            {
              label: t('shop.admin.stats.activeCoupons'),
              value: activeCouponCount,
              testid: 'admin-stat-active-coupons',
            },
          ]}
        />
      </div>

      <CreateProduct labels={labels} stock={stock} themeOptions={themeOptions} />

      {/* The cards borrow the storefront's card surface, so the admin grid and
          the shop grid read as the same product card. */}
      <section className="shop-scope mt-8" data-testid="admin-product-list">
        {/* Both lists are buttons, always in view, with their counts in the
            labels: switching to the archive is a toggle, not a scroll hunt. */}
        <div className="flex flex-wrap gap-2" data-testid="admin-products-tabs">
          {(
            [
              { key: 'active', label: t('shop.admin.products.activeCount', { count: active.length }) },
              {
                key: 'archived',
                label: t('shop.admin.products.archivedCount', { count: archived.length }),
              },
            ] as const
          ).map((option) => {
            const selected = tab === option.key
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => {
                  setTab(option.key)
                  setPage(1)
                }}
                aria-pressed={selected}
                className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                  selected
                    ? 'border-ink bg-ink text-surface-page'
                    : 'border-line-strong text-ink hover:bg-surface-soft'
                }`}
                data-testid={`admin-products-tab-${option.key}`}
              >
                {option.label}
              </button>
            )
          })}
        </div>
        <label className="mt-3 block max-w-xs text-xs text-ink-muted">
          <span className="mb-1 block font-medium">
            {t('shop.admin.products.searchLabel')}
          </span>
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setPage(1)
            }}
            maxLength={80}
            placeholder={t('shop.admin.products.searchPlaceholder')}
            className="w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
            data-testid="admin-products-search"
          />
        </label>

        {shown.length === 0 ? (
          <p
            className="mt-3 rounded-xl border border-line-soft bg-surface-card px-5 py-6 text-sm text-ink-muted"
            data-testid="admin-products-no-matches"
          >
            {t('shop.admin.products.noMatches')}
          </p>
        ) : (
          <>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pageItems.map((product) => (
                <EditProduct
                  key={product.slug}
                  product={product}
                  labels={labels}
                  activeCouponCount={activeCouponCount}
                  sold={soldUnits[product.slug] ?? 0}
                  rating={ratings[product.slug] ?? null}
                  isHero={product.slug === heroSlug}
                  stock={stock}
                  themeOptions={themeOptions}
                />
              ))}
            </div>
            {totalPages > 1 && (
              <nav
                className="mt-6 flex flex-wrap items-center justify-between gap-3"
                aria-label={t('shop.admin.paginationLabel')}
                data-testid="admin-products-pagination"
              >
                <p className="text-xs text-ink-muted" aria-live="polite">
                  {t('shop.admin.pagination', { page: currentPage, pages: totalPages })}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="rounded-lg border border-line-strong bg-surface-card px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-40"
                    data-testid="admin-products-previous"
                  >
                    {t('shop.admin.previousPage')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="rounded-lg border border-line-strong bg-surface-card px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-40"
                    data-testid="admin-products-next"
                  >
                    {t('shop.admin.nextPage')}
                  </button>
                </div>
              </nav>
            )}
          </>
        )}
      </section>
    </AdminShell>
  )
}
