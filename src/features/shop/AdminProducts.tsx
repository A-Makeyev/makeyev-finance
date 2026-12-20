'use client'

import { useActionState, useCallback, useEffect, useRef, useState } from 'react'
import {
  FaArchive,
  FaArrowDown,
  FaArrowUp,
  FaCalendarAlt,
  FaChevronLeft,
  FaChevronRight,
  FaSpinner,
  FaTrash,
  FaUndo,
} from 'react-icons/fa'
import { useFormStatus } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link } from '@/router'
import { formatCurrency } from '@/lib/format'
import { AppModal } from '@/components/ui/AppModal'
import { ConfirmDialog, ConfirmForm } from '@/components/ui/ConfirmDialog'
import { AdminShell, AdminStatGrid } from './AdminShell'
import { AppSelect } from '@/components/ui/AppSelect'
import { AdminStock } from './AdminStock'
import {
  MAX_PRODUCT_PHOTOS,
  MAX_SHOP_THEME_LENGTH,
  SHOP_COLOURS,
  SHOP_COLOUR_SWATCH,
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
  productMatchesAdminSearch,
  sortAdminProductsByCreated,
  type AdminCouponOption,
  type AdminProductDateSort,
  type AdminProductView,
  type ProductActionState,
} from './adminProduct'
import {
  createProductAction,
  setProductActiveAction,
  setProductDeletedAction,
  updateProductAction,
} from '@/server/shop/productActions'

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-base text-ink placeholder:text-ink-muted'
const LABEL_CLASS = 'block text-base font-medium text-ink-muted'
const PRIMARY_BUTTON_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-base font-semibold text-surface-page transition-opacity hover:opacity-90 disabled:opacity-50'
const SMALL_BUTTON_CLASS =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-line-soft bg-surface-soft/60 px-2.5 py-1.5 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink'
const EDIT_BUTTON_CLASS =
  'inline-flex w-full items-center justify-center rounded-lg bg-ink px-2.5 py-1.5 text-xs font-semibold text-surface-page transition-opacity hover:opacity-90'
/** Six per page: two rows of the three-column grid, three of the two-column one. */

const ADMIN_PAGE_SIZE = 12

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
  coupons,
  onDirty,
}: {
  product?: AdminProductView
  mode: 'create' | 'edit'
  stock: Record<ShopSize, number> | null
  themeOptions: readonly ShopTheme[]
  coupons: AdminCouponOption[]
  /** Called from the edit modal when a photo is removed locally. */
  onDirty?: () => void
}) {
  const { t, i18n } = useTranslation()
  const themeLabel = useThemeLabel()
  const [removedPhotos, setRemovedPhotos] = useState<string[]>([])
  const [pendingPhoto, setPendingPhoto] = useState<string | null>(null)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const [viewerPhotos, setViewerPhotos] = useState<string[]>([])
  const [newPhotoPreviews, setNewPhotoPreviews] = useState<string[]>([])
  const [colour, setColour] = useState<ShopColour>(product?.colour ?? 'black')
  const [colourHex, setColourHex] = useState(
    product?.colourHex ?? SHOP_COLOUR_SWATCH[product?.colour ?? 'black'],
  )
  const selectedTheme = product?.theme ?? 'slogans'
  const themeChoices = themeOptions.includes(selectedTheme)
    ? themeOptions
    : [selectedTheme, ...themeOptions]

  const rtl = i18n.dir() === 'rtl'
  const NextIcon = rtl ? FaChevronLeft : FaChevronRight
  const PreviousIcon = rtl ? FaChevronRight : FaChevronLeft
  const visiblePhotos = (product?.gallery ?? []).filter(
    (photo) => !removedPhotos.includes(photo),
  )

  function openViewer(photos: string[], index: number) {
    if (photos.length === 0 || index < 0) return
    setViewerPhotos(photos)
    setViewerIndex(index)
  }

  function closeViewer() {
    setViewerIndex(null)
  }

  function nextViewer() {
    setViewerIndex((current) =>
      current === null ? current : (current + 1) % viewerPhotos.length,
    )
  }

  function previousViewer() {
    setViewerIndex((current) =>
      current === null
        ? current
        : (current - 1 + viewerPhotos.length) % viewerPhotos.length,
    )
  }

  function handleNewPhotoFiles(files: FileList | null) {
    const nextUrls = files
      ? Array.from(files).map((file) => URL.createObjectURL(file))
      : []
    setNewPhotoPreviews((previous) => {
      previous.forEach((url) => URL.revokeObjectURL(url))
      return nextUrls
    })
  }

  function confirmRemovePhoto() {
    if (!pendingPhoto) return
    setRemovedPhotos((current) =>
      current.includes(pendingPhoto) ? current : [...current, pendingPhoto],
    )
    setPendingPhoto(null)
    onDirty?.()
  }

  /** True when the coupon already covers this design on its own. */
  const couponCovers = (coupon: AdminCouponOption) =>
    product !== undefined &&
    (coupon.productIds === null || coupon.productIds.includes(product.slug))

  return (
    // One direction for the whole form: Hebrew renders every input RTL (the
    // slug and the date picker included) and English renders them LTR.
    <div className="grid gap-4" dir={i18n.dir()}>
      <div className="flex flex-wrap items-start gap-3">
        {/* One round swatch per shirt colour, picked like a button, plus the
            exact hex next to it. The hidden input carries the value, so the
            form posts the same field it always did. */}
        <div className={`${LABEL_CLASS} shrink-0`}>
          <span className="mb-1 block">{t('shop.admin.products.colour')}</span>
          <input type="hidden" name="colour" value={colour} />
          <div className="flex h-9 items-center gap-2">
            {SHOP_COLOURS.map((option: ShopColour) => (
              <button
                key={option}
                type="button"
                onClick={() => {
                  setColour(option)
                  setColourHex(SHOP_COLOUR_SWATCH[option])
                  onDirty?.()
                }}
                aria-pressed={colour === option}
                aria-label={t(`shop.colours.${option}`)}
                title={t(`shop.colours.${option}`)}
                data-testid={`admin-product-colour-${option}`}
                className={`h-7 w-7 shrink-0 rounded-full border border-line-strong transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card ${
                  colour === option ? 'ring-2 ring-ink ring-offset-2 ring-offset-surface-card' : ''
                }`}
                style={{ backgroundColor: SHOP_COLOUR_SWATCH[option] }}
              />
            ))}
          </div>
        </div>
        <div className={`${LABEL_CLASS} w-28 shrink-0`}>
          <span className="mb-1 block">{t('shop.admin.products.colourHex')}</span>
          {/* The native picker sits invisibly over the pill, so the whole pill
              is the click target and the field reads as a button, not an
              input box. The value still posts as `colourHex`. */}
          <span className="relative block h-10">
            <input
              type="color"
              name="colourHex"
              value={colourHex}
              onChange={(event) => setColourHex(event.target.value)}
              aria-label={t('shop.admin.products.colourHex')}
              className="peer absolute inset-0 z-10 h-full w-full cursor-pointer rounded-lg opacity-0"
              data-testid="admin-product-colour-hex"
            />
            <span className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-surface-card text-xs font-semibold text-ink peer-focus-visible:ring-2 peer-focus-visible:ring-ink peer-focus-visible:ring-offset-2">
              <span
                aria-hidden
                className="h-3 w-3 shrink-0 rounded-full border border-line-strong"
                style={{ backgroundColor: colourHex }}
              />
              <span className="font-mono text-xs uppercase" dir="ltr">
                {colourHex}
              </span>
            </span>
          </span>
        </div>
        <label className={`${LABEL_CLASS} min-w-40 flex-1`}>
          <span className="mb-1 block">{t('shop.admin.products.theme')}</span>
          <AppSelect name="theme" defaultValue={selectedTheme} className="h-10 py-0">
            {themeChoices.map((theme) => (
              <option key={theme} value={theme}>
                {themeLabel(theme)}
              </option>
            ))}
          </AppSelect>
        </label>
        <label className={`${LABEL_CLASS} min-w-40 flex-1`}>
          <span className="mb-1 block">{t('shop.admin.products.newTheme')}</span>
          <input
            name="newTheme"
            maxLength={MAX_SHOP_THEME_LENGTH}
            placeholder={t('shop.admin.products.newThemeHint')}
            className={`${INPUT_CLASS} h-10 py-0`}
            data-testid="admin-product-new-theme"
          />
        </label>
      </div>

      {/* Name and slug side by side: the slug is derived from the name, so they
          read as one field pair. */}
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
          {/* The native picker icon always sits at the end, which put it on the
              left in Hebrew. Hide it and place our own at the inline end, so
              the icon follows the reading direction and the date stays at the
              inline start (right in Hebrew). */}
          <span className="relative block">
            <input
              type="date"
              name="saleEndsAt"
              dir={i18n.dir()}
              defaultValue={product?.saleEndsAt ?? ''}
              className={`${INPUT_CLASS} admin-date-input pe-9 text-start`}
              data-testid="admin-product-sale-end"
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

      {/* Stock is shared by every design (one blank shirt), so the same panel
          appears in both the add and edit forms without a product picker. */}
      <AdminStock stock={stock} />

      {/* Coupon assignment: the checkbox list is the product side of each
          coupon's scope. An all-products coupon is always on for every design,
          so it is shown checked and disabled; a scoped one can be attached or
          detached here. */}
      <div className="rounded-lg border border-line-soft bg-surface-page/60 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-ink">
            {t('shop.admin.products.couponsTitle')}
          </p>
          {/* Making a coupon is its own page, so the product side gets a
              direct way there. Sized like the text beside it, not like a
              primary form button. */}
          <Link
            to={`${i18n.language.startsWith('en') ? '/en' : ''}/admin/discounts`}
            className="inline-flex items-center rounded-md border border-line-strong bg-surface-card px-2 py-0.5 text-sm font-medium text-ink transition-colors hover:bg-surface-soft"
            data-testid="admin-product-create-coupon"
          >
            {t('shop.admin.products.createCoupon')}
          </Link>
        </div>
        {coupons.length === 0 ? (
          <p className="mt-1 text-sm text-ink-muted">
            {t('shop.admin.products.noCoupons')}
          </p>
        ) : (
          <ul className="mt-3 flex max-h-40 flex-wrap gap-2.5 overflow-y-auto">
            {coupons.map((coupon) => {
              const allProducts = coupon.productIds === null
              const checked = allProducts || couponCovers(coupon)
              return (
                <li key={coupon.id}>
                  {/* A coupon is a selectable pill, not a row with a box:
                      the whole pill toggles, and the selected one is filled. */}
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong bg-surface-card px-4 py-2 text-base text-ink transition-colors hover:bg-surface-soft has-[:checked]:border-ink has-[:checked]:bg-surface-soft has-[:checked]:ring-1 has-[:checked]:ring-ink has-[:checked]:font-semibold has-[:disabled]:cursor-default">
                    <input
                      type="checkbox"
                      name="couponIds"
                      value={coupon.id}
                      defaultChecked={checked}
                      disabled={allProducts}
                      className="sr-only"
                    />
                    <span className="font-mono" dir="ltr">
                      {coupon.code}
                    </span>
                    {allProducts && (
                      <span className="text-xs text-current opacity-70">
                        {t('shop.admin.discounts.allProducts')}
                      </span>
                    )}
                    {!coupon.active && (
                      <span className="rounded-full bg-danger/10 px-1.5 text-xs font-semibold text-danger">
                        {t('shop.admin.discounts.paused')}
                      </span>
                    )}
                  </label>
                </li>
              )
            })}
          </ul>
        )}
      </div>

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
                  <div className="admin-photo-tile group relative aspect-square overflow-hidden rounded-lg">
                    <button
                      type="button"
                      onClick={() => openViewer(visiblePhotos, visiblePhotos.indexOf(photo))}
                      className="relative block h-full w-full overflow-hidden"
                      aria-label={t('shop.gallery.openModal')}
                      data-testid={`admin-product-view-photo-${photo}`}
                    >
                      <ShopImage
                        src={photo}
                        alt=""
                        fill
                        sizes="92px"
                        className="object-contain p-1 transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingPhoto(photo)}
                      aria-label={t('shop.admin.products.removePhoto')}
                      title={t('shop.admin.products.removePhoto')}
                      className="absolute end-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#8c3434] text-white shadow-sm transition-[transform,background-color] duration-500 ease-out hover:scale-[1.03] hover:bg-[#9a3b3b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink motion-reduce:transition-none motion-reduce:hover:scale-100"
                      data-testid={`admin-product-remove-photo-${photo}`}
                    >
                      <FaTrash className="h-2.5 w-2.5 text-white" aria-hidden />
                    </button>
                  </div>
                </li>
              ),
            )}
          </ul>
        )}
        {newPhotoPreviews.length > 0 && (
          <ul className="mb-3 flex flex-wrap gap-3" data-testid="admin-product-new-photo-previews">
            {newPhotoPreviews.map((photo, index) => (
              <li key={photo} className="w-[92px]">
                <div className="admin-photo-tile group relative aspect-square overflow-hidden rounded-lg">
                  <button
                    type="button"
                    onClick={() => openViewer(newPhotoPreviews, index)}
                    className="relative block h-full w-full overflow-hidden"
                    aria-label={t('shop.gallery.openModal')}
                    data-testid={`admin-product-new-photo-${index}`}
                  >
                    <ShopImage
                      src={photo}
                      alt=""
                      fill
                      unoptimized
                      sizes="92px"
                      className="object-contain p-1 transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                  </button>
                </div>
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
          onChange={(event) => handleNewPhotoFiles(event.target.files)}
          className="block max-w-full text-base text-ink-muted file:me-3 file:rounded-md file:border-0 file:bg-surface-soft file:px-3 file:py-2 file:text-base file:font-medium file:text-ink"
          data-testid="admin-product-photos"
        />
        <p className="mt-1 text-sm text-ink-muted">
          {t('shop.admin.products.photosHint', { max: MAX_PRODUCT_PHOTOS })}
        </p>
      </div>

      <AppModal
        open={viewerIndex !== null && viewerPhotos.length > 0}
        onOpenChange={(next) => {
          if (!next) closeViewer()
        }}
        testId="admin-product-photo-viewer"
        dir={i18n.dir()}
        contentClassName="!h-[94vh] !max-h-[94vh] !w-[min(96vw,1240px)] !max-w-none flex flex-col !overflow-hidden !rounded-2xl !p-0"
        lockScroll
      >
        {viewerIndex !== null && viewerPhotos[viewerIndex] && (
          <>
            <div className="flex items-center justify-between gap-4 border-b border-line-soft px-4 py-3 pe-14 sm:px-5">
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold text-ink sm:text-lg">
                  {t('shop.admin.products.photos')}
                </h2>
                <p className="mt-0.5 text-sm text-ink-muted">
                  {t('shop.gallery.counter', {
                    current: viewerIndex + 1,
                    total: viewerPhotos.length,
                  })}
                </p>
              </div>
            </div>
            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-surface-soft">
              <ShopImage
                src={viewerPhotos[viewerIndex]}
                alt=""
                fill
                unoptimized={viewerPhotos[viewerIndex].startsWith('blob:')}
                sizes="(max-width: 1240px) 94vw, 1200px"
                className="object-contain p-4"
              />
              {viewerPhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={previousViewer}
                    aria-label={t('shop.gallery.previous')}
                    className="absolute start-3 top-1/2 z-20 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-surface-card/90 text-ink shadow-sm backdrop-blur transition-opacity hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                    data-testid="admin-product-photo-previous"
                  >
                    <PreviousIcon className="h-5 w-5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={nextViewer}
                    aria-label={t('shop.gallery.next')}
                    className="absolute end-3 top-1/2 z-20 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-surface-card/90 text-ink shadow-sm backdrop-blur transition-opacity hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                    data-testid="admin-product-photo-next"
                  >
                    <NextIcon className="h-5 w-5" aria-hidden />
                  </button>
                </>
              )}
            </div>
            {viewerPhotos.length > 1 && (
              <div className="flex items-center justify-center gap-2 border-t border-line-soft px-4 py-3">
                {viewerPhotos.map((photo, index) => (
                  <button
                    key={`${photo}-${index}`}
                    type="button"
                    onClick={() => setViewerIndex(index)}
                    aria-label={t('shop.gallery.label', {
                      current: index + 1,
                      total: viewerPhotos.length,
                    })}
                    aria-pressed={index === viewerIndex}
                    className={`relative h-16 w-14 overflow-hidden rounded-md border transition-opacity ${
                      index === viewerIndex
                        ? 'border-ink opacity-100'
                        : 'border-line-soft opacity-60 hover:opacity-100'
                    }`}
                  >
                    <ShopImage
                      src={photo}
                      alt=""
                      fill
                      unoptimized={photo.startsWith('blob:')}
                      sizes="56px"
                      className="object-contain p-0.5"
                    />
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </AppModal>

      <ConfirmDialog
        open={pendingPhoto !== null}
        onOpenChange={(next) => {
          if (!next) setPendingPhoto(null)
        }}
        title={t('shop.admin.products.removePhotoTitle')}
        body={t('shop.admin.products.removePhotoConfirm')}
        confirmLabel={t('shop.admin.products.removePhoto')}
        cancelLabel={t('shop.admin.discounts.cancel')}
        onConfirm={confirmRemovePhoto}
        testId="admin-product-remove-photo-dialog"
      />
    </div>
  )
}

function CreateProduct({
  labels,
  stock,
  themeOptions,
  coupons,
}: {
  labels: { add: string; save: string }
  stock: Record<ShopSize, number> | null
  themeOptions: readonly ShopTheme[]
  coupons: AdminCouponOption[]
}) {
  const { t, i18n } = useTranslation()
  const [state, action] = useActionState(createProductAction, EMPTY_PRODUCT_ACTION_STATE)
  const [open, setOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const markDirty = useCallback(() => setDirty(true), [])

  useEffect(() => {
    if (state.ok) setDirty(false)
  }, [state])

  const openCreate = useCallback(() => {
    setDirty(false)
    setOpen(true)
  }, [])

  /** Closing a changed form asks first, exactly like the edit modal. */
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
    <section className="shrink-0" data-testid="admin-product-create">
      <button
        type="button"
        onClick={openCreate}
        className="inline-flex h-9 items-center justify-center rounded-lg bg-ink px-3 text-sm font-semibold text-surface-page transition-opacity hover:opacity-90"
        data-testid="admin-product-create-toggle"
      >
        {labels.add}
      </button>
      <AppModal
        open={open}
        onOpenChange={handleOpenChange}
        testId="admin-product-create-modal"
        dir={i18n.dir()}
        contentClassName="!max-h-[92vh] !max-w-[1080px] p-6"
        lockScroll
      >
        <h2 className="pe-8 text-lg font-semibold text-ink">{labels.add}</h2>
        <div className="mt-4">
          <form ref={formRef} action={action} onChange={markDirty}>
            <ProductFields
              mode="create"
              stock={stock}
              themeOptions={themeOptions}
              coupons={coupons}
              onDirty={markDirty}
            />
            <div className="mt-4 flex items-center gap-3">
              <SubmitButton label={labels.save} />
            </div>
            <Message state={state} />
          </form>
        </div>
      </AppModal>

      <AppModal
        open={confirmOpen}
        onOpenChange={(next) => {
          if (!next) setConfirmOpen(false)
        }}
        testId="admin-product-create-unsaved"
        dir={i18n.dir()}
        contentClassName="max-w-[420px] !shadow-[0_12px_32px_rgba(15,15,15,0.30)]"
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
              data-testid="admin-product-create-unsaved-save"
            >
              {t('shop.admin.products.unsavedSave')}
            </button>
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="rounded-[5px] border border-line-strong px-5 py-2 text-[15px] font-medium text-ink-muted transition-colors hover:text-ink"
              data-testid="admin-product-create-unsaved-stay"
            >
              {t('shop.admin.products.unsavedStay')}
            </button>
            <button
              type="button"
              onClick={leaveWithoutSaving}
              className="rounded-[5px] border border-line-strong px-5 py-2 text-[15px] font-medium text-ink-muted transition-colors hover:text-ink"
              data-testid="admin-product-create-unsaved-leave"
            >
              {t('shop.admin.products.unsavedLeave')}
            </button>
          </div>
        </div>
      </AppModal>
    </section>
  )
}

/** The edit form lives inside the modal, so its action state resets each time
 *  the modal is opened instead of showing the previous save message. */
function EditProductForm({
  product,
  labels,
  stock,
  themeOptions,
  coupons,
  formRef,
  onDirty,
  onSaved,
}: {
  product: AdminProductView
  labels: { save: string }
  stock: Record<ShopSize, number> | null
  themeOptions: readonly ShopTheme[]
  coupons: AdminCouponOption[]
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
        coupons={coupons}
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
  coupons,
}: {
  product: AdminProductView
  labels: {
    edit: string
    save: string
    archive: string
    restore: string
    delete: string
  }
  activeCouponCount: number
  sold: number
  rating: ShopRatingSummary | null
  isHero: boolean
  stock: Record<ShopSize, number> | null
  themeOptions: readonly ShopTheme[]
  coupons: AdminCouponOption[]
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
  const [trashState, trashAction] = useActionState(
    setProductDeletedAction,
    EMPTY_PRODUCT_ACTION_STATE,
  )
  const onSale = product.compareAtPrice !== null
  const createdTime = product.createdAt ? Date.parse(product.createdAt) : Number.NaN
  const createdDateLabel = Number.isFinite(createdTime)
    ? new Intl.DateTimeFormat(i18n.language, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(new Date(createdTime))
    : null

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
        className="shop-photo-tile relative block aspect-[6/5] w-full overflow-hidden"
        data-testid={`admin-product-open-${product.slug}`}
      >
        <ShopImage
          src={product.gallery[0]}
          alt=""
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
          className="object-contain p-[7%]"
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
      <div className="flex flex-1 items-start gap-3 px-4 pb-4 pt-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="min-w-0 truncate text-base font-semibold leading-snug text-ink">
            {product.name}
          </h3>
          {/* The slug keeps LTR characters but aligns to the card's reading
              start, so it sits under the name in Hebrew instead of under the
              action column. */}
          <p className="mt-0.5 truncate text-xs text-ink-muted">
            <span dir="ltr">{product.slug}</span>
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-ink">
            <span>{t(`shop.colours.${product.colour}`)}</span>
            <span aria-hidden="true">·</span>
            <span>{themeLabel(product.theme)}</span>
          </p>

          {/* What buyers did with this design, and a way straight to its
              reviews. */}
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink">
            <span data-testid={`admin-product-sold-${product.slug}`}>
              {sold === 0
                ? t('shop.admin.products.noSales')
                : t('shop.admin.products.soldCount', { count: sold })}
            </span>
            <Link
              to={`${isEnglish ? '/en' : ''}/admin/reviews?product=${encodeURIComponent(product.slug)}`}
              className="inline-flex items-center gap-1 rounded-full border border-line-soft px-2 py-0.5 transition-colors hover:bg-surface-soft hover:text-ink"
              data-testid={`admin-product-reviews-${product.slug}`}
            >
              {rating && rating.count > 0 ? (
                <>
                  <ShopStars value={rating.average} className="h-2.5 w-2.5" />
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

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            {product.displayPrice !== null && (
              <span className="text-sm text-ink">
                {onSale && product.compareAtPrice !== null ? (
                  <>
                    <span className="font-semibold">
                      {formatCurrency(product.displayPrice)}
                    </span>{' '}
                    <span className="text-xs line-through text-ink-muted">
                      {formatCurrency(product.compareAtPrice)}
                    </span>
                  </>
                ) : (
                  formatCurrency(product.displayPrice)
                )}
              </span>
            )}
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
              <span className="rounded-full bg-surface-soft px-2 py-0.5 text-xs font-medium text-ink">
                {t('shop.admin.products.noSale')}
              </span>
            )}
            {activeCouponCount > 0 && (
              <Link
                to={isEnglish ? '/en/admin/discounts' : '/admin/discounts'}
                className="rounded-full border border-line-soft px-2 py-0.5 text-xs font-medium text-ink transition-colors hover:bg-surface-soft"
                data-testid={`admin-product-coupons-${product.slug}`}
              >
                {t('shop.admin.products.couponsCount', { count: activeCouponCount })}
              </Link>
            )}
          </div>
        </div>

        {/* Edit, archive and delete are one column at the card's end: one
            target per row, in the order an admin usually needs them, instead
            of an oversized edit button plus two links along the bottom. */}
        <div
          className="flex w-[7.5rem] shrink-0 flex-col gap-1.5"
          data-testid={`admin-product-actions-${product.slug}`}
        >
          <button
            type="button"
            onClick={openEditor}
            className={EDIT_BUTTON_CLASS}
            data-testid={`admin-product-edit-${product.slug}`}
          >
            {labels.edit}
          </button>
          <ConfirmForm
            action={archiveAction}
            confirmTitle={
              product.active
                ? t('shop.admin.products.archiveTitle')
                : t('shop.admin.products.restoreTitle')
            }
            confirmBody={
              product.active
                ? t('shop.admin.products.archiveConfirm')
                : t('shop.admin.products.restoreConfirm')
            }
            confirmLabel={product.active ? labels.archive : labels.restore}
            cancelLabel={t('shop.admin.discounts.cancel')}
            className="flex w-full"
            buttonClassName={`${SMALL_BUTTON_CLASS} w-full`}
            buttonTestId={`admin-product-archive-${product.slug}`}
            dialogTestId={`admin-product-archive-dialog-${product.slug}`}
            buttonContent={
              <>
                <FaArchive className="h-3 w-3 shrink-0" aria-hidden />
                <span className="truncate">
                  {product.active ? labels.archive : labels.restore}
                </span>
              </>
            }
          >
            <input type="hidden" name="slug" value={product.slug} />
            <input type="hidden" name="active" value={product.active ? 'false' : 'true'} />
          </ConfirmForm>
          <ConfirmForm
            action={trashAction}
            confirmTitle={t('shop.admin.products.deleteTitle')}
            confirmBody={t('shop.admin.products.deleteConfirm', { days: 30 })}
            confirmLabel={labels.delete}
            cancelLabel={t('shop.admin.discounts.cancel')}
            className="flex w-full"
            buttonClassName={`${SMALL_BUTTON_CLASS} w-full !border-line-strong !text-danger hover:!border-danger/40 hover:!bg-danger/10`}
            buttonTestId={`admin-product-delete-${product.slug}`}
            dialogTestId={`admin-product-delete-dialog-${product.slug}`}
            buttonContent={
              <>
                <FaTrash className="h-3 w-3 shrink-0" aria-hidden />
                <span className="truncate">{labels.delete}</span>
              </>
            }
          >
            <input type="hidden" name="slug" value={product.slug} />
            <input type="hidden" name="deleted" value="true" />
          </ConfirmForm>
          {createdDateLabel && (
            <p
              className="mt-1 flex items-center justify-center gap-1 whitespace-nowrap text-xs font-medium leading-tight text-ink-muted"
              data-testid={`admin-product-created-${product.slug}`}
            >
              <span>{t('shop.admin.products.createdLabel')}</span>
              <span className="tabular-nums" dir="ltr">
                {createdDateLabel}
              </span>
            </p>
          )}
          <Message state={archiveState} />
          <Message state={trashState} />
        </div>
      </div>

      <AppModal
        open={open}
        onOpenChange={handleOpenChange}
        testId={`admin-product-modal-${product.slug}`}
        dir={i18n.dir()}
        contentClassName="!max-h-[92vh] !max-w-[1080px] p-6"
        lockScroll
      >
        <h2 className="pe-8 text-lg font-semibold text-ink">{labels.edit}</h2>
        <div className="mt-4">
          <EditProductForm
            product={product}
            labels={labels}
            stock={stock}
            themeOptions={themeOptions}
            coupons={coupons}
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
        contentClassName="max-w-[420px] !shadow-[0_12px_32px_rgba(15,15,15,0.30)]"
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

/** One trashed design: restore it, or leave it for the automatic purge. */
function TrashedProduct({
  product,
  restoreLabel,
}: {
  product: AdminProductView
  restoreLabel: string
}) {
  const { t } = useTranslation()
  const [state, action] = useActionState(setProductDeletedAction, EMPTY_PRODUCT_ACTION_STATE)

  return (
    <article
      className="shop-tile-surface flex h-full flex-col overflow-hidden rounded-2xl border border-line-soft"
      data-testid={`admin-product-trash-${product.slug}`}
    >
      <div className="shop-photo-tile relative aspect-[4/3] w-full overflow-hidden opacity-60">
        <ShopImage
          src={product.gallery[0]}
          alt=""
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-contain p-[9%]"
        />
      </div>
      <div className="flex flex-1 flex-col px-3 pb-3 pt-2">
        <h3 className="min-w-0 text-lg font-semibold leading-snug text-ink">{product.name}</h3>
        <p className="mt-0.5 truncate text-sm text-ink-muted" dir="ltr">
          {product.slug}
        </p>
        <p className="mt-2 text-xs text-ink-muted" data-testid={`admin-product-trash-days-${product.slug}`}>
          {t('shop.admin.products.trashDaysLeft', { days: product.trashDaysLeft ?? 0 })}
        </p>
        <div className="mt-auto pt-3">
          <ConfirmForm
            action={action}
            confirmTitle={t('shop.admin.products.restoreTitle')}
            confirmBody={t('shop.admin.products.restoreConfirm')}
            confirmLabel={restoreLabel}
            cancelLabel={t('shop.admin.discounts.cancel')}
            className="flex items-center gap-2"
            buttonClassName="inline-flex items-center gap-1.5 rounded-lg border border-line-soft bg-surface-soft/60 px-3 py-1.5 text-sm font-semibold text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink"
            buttonTestId={`admin-product-restore-${product.slug}`}
            dialogTestId={`admin-product-restore-dialog-${product.slug}`}
            buttonContent={
              <>
                <FaUndo className="h-3 w-3" aria-hidden />
                {restoreLabel}
              </>
            }
          >
            <input type="hidden" name="slug" value={product.slug} />
            <input type="hidden" name="deleted" value="false" />
          </ConfirmForm>
          <Message state={state} />
        </div>
      </div>
    </article>
  )
}

export function AdminProducts({
  products,
  activeCouponCount,
  coupons,
  stock,
  soldUnits,
  ratings,
}: {
  products: AdminProductView[]
  activeCouponCount: number
  coupons: AdminCouponOption[]
  stock: Record<ShopSize, number> | null
  /** Units sold per design across paid orders. */
  soldUnits: Record<string, number>
  /** Published review aggregates per design. */
  ratings: Record<string, ShopRatingSummary>
}) {
  const { t, i18n } = useTranslation()
  const [query, setQuery] = useState('')
  const [dateSort, setDateSort] = useState<AdminProductDateSort>('newest')
  const [tab, setTab] = useState<'active' | 'archived' | 'trash'>('active')
  const [page, setPage] = useState(1)
  const labels = {
    add: t('shop.admin.products.add'),
    edit: t('shop.admin.products.edit'),
    save: t('shop.admin.products.save'),
    archive: t('shop.admin.products.archive'),
    restore: t('shop.admin.products.restore'),
    delete: t('shop.admin.products.delete'),
  }
  const themeOptions = shopThemeOptions(products)
  const live = products.filter((product) => product.deletedAt === null)
  const active = live.filter((product) => product.active)
  const archived = live.filter((product) => !product.active)
  const trashed = products.filter((product) => product.deletedAt !== null)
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
  const matches = (product: AdminProductView) => productMatchesAdminSearch(product, query)
  const visibleActive = active.filter(matches)
  const visibleArchived = archived.filter(matches)
  const visibleTrashed = trashed.filter(matches)
  // One list at a time, so archived and trashed designs are a click away at
  // the top of the section instead of a second grid far below the active ones.
  const shown =
    tab === 'active' ? visibleActive : tab === 'archived' ? visibleArchived : visibleTrashed
  const ordered = sortAdminProductsByCreated(shown, dateSort)
  const totalPages = Math.max(1, Math.ceil(ordered.length / ADMIN_PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageItems = ordered.slice(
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="admin-products-title">
          {t('shop.admin.products.title')}
        </h1>
        <CreateProduct labels={labels} stock={stock} themeOptions={themeOptions} coupons={coupons} />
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
              label: t('shop.admin.stats.trashedProducts'),
              value: trashed.length,
              testid: 'admin-stat-trashed-products',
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

      {/* The cards borrow the storefront's card surface, so the admin grid and
          the shop grid read as the same product card. */}
      <section className="shop-scope mt-8" data-testid="admin-product-list">
        {/* Both lists are buttons, always in view, with their counts in the
            labels: switching to the archive is a toggle, not a scroll hunt. */}
        <div className="w-full">
        <div className="flex flex-wrap gap-2" data-testid="admin-products-tabs">
          {(
            [
              { key: 'active', label: t('shop.admin.products.activeCount', { count: active.length }) },
              {
                key: 'archived',
                label: t('shop.admin.products.archivedCount', { count: archived.length }),
              },
              {
                key: 'trash',
                label: t('shop.admin.products.trashCount', { count: trashed.length }),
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
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="block w-full text-xs text-ink-muted sm:w-[calc(50%-0.375rem)] xl:w-[calc(33.333%-0.5rem)]">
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
          <button
            type="button"
            onClick={() => {
              setDateSort((current) => (current === 'newest' ? 'oldest' : 'newest'))
              setPage(1)
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft"
            data-testid="admin-products-date-sort"
          >
            {dateSort === 'newest' ? (
              <FaArrowDown className="h-3 w-3" aria-hidden />
            ) : (
              <FaArrowUp className="h-3 w-3" aria-hidden />
            )}
            {dateSort === 'newest'
              ? t('shop.admin.products.sortNewest')
              : t('shop.admin.products.sortOldest')}
          </button>
        </div>
        </div>

        {ordered.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted" data-testid="admin-products-no-matches">
            {t('shop.admin.products.noMatches')}
          </p>
        ) : (
          <>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {pageItems.map((product) =>
                tab === 'trash' ? (
                  <TrashedProduct
                    key={product.slug}
                    product={product}
                    restoreLabel={labels.restore}
                  />
                ) : (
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
                    coupons={coupons}
                  />
                ),
              )}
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
