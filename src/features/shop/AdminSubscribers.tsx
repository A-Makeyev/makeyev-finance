'use client'

import { useActionState, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useFormStatus } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { FaTrash } from 'react-icons/fa'
import { AdminShell, AdminStatGrid } from './AdminShell'
import { AppSelect } from '@/components/ui/AppSelect'
import { PendingContent } from '@/components/ui/PendingContent'
import { sendSubscribersEmailAction } from '@/server/shop/subscriberActions'
import {
  EMPTY_SUBSCRIBER_ACTION_STATE,
  SUBSCRIBER_MESSAGE_MAX,
  SUBSCRIBER_SUBJECT_MAX,
  type SubscriberActionState,
} from './subscriberForm'
import type { PriceSubscriberSummary } from '@/server/shop/priceAlerts'
import { ShopImage } from './ShopImage'

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink placeholder:text-ink-muted'
const LABEL_CLASS = 'block text-sm font-medium text-ink-muted'
const PRIMARY_BUTTON_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-surface-page transition-opacity hover:opacity-90 disabled:opacity-50'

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

function Message({ state }: { state: SubscriberActionState }) {
  const { t } = useTranslation()
  if (state.message === '') return null
  const key = `shop.admin.subscribers.messages.${state.message}`
  const text = t(key, { sent: state.sent, failed: state.failed })
  const danger = state.message !== 'sent'
  return (
    <p
      role={danger ? 'alert' : 'status'}
      className={`mt-3 rounded-lg px-3 py-2 text-sm ${
        danger ? 'bg-danger/10 text-danger' : 'bg-surface-soft text-ink'
      }`}
      data-testid="admin-subscribers-message"
    >
      {text === key ? t('shop.admin.subscribers.messages.failed') : text}
    </p>
  )
}

function StatusBadge({ status }: { status: PriceSubscriberSummary['status'] }) {
  const { t } = useTranslation()
  const tone =
    status === 'active'
      ? 'bg-surface-soft text-ink'
      : status === 'pending'
        ? 'bg-surface-soft text-ink-muted'
        : 'bg-danger/10 text-danger'
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>
      {t(`shop.admin.subscribers.statuses.${status}`)}
    </span>
  )
}

/**
 * The subscriber console: how many addresses are confirmed, how many are still
 * waiting for their confirmation link, and a form that emails one manual
 * message to every confirmed address. Only confirmed rows are mailed, and the
 * form needs an explicit confirmation, because a send cannot be undone.
 */
export function AdminSubscribers({
  counts,
  subscribers,
}: {
  counts: { active: number; pending: number; unsubscribed: number }
  subscribers: PriceSubscriberSummary[]
}) {
  const { t, i18n } = useTranslation()
  const [state, action] = useActionState(
    sendSubscribersEmailAction,
    EMPTY_SUBSCRIBER_ACTION_STATE,
  )
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'' | PriceSubscriberSummary['status']>('')
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    setImagePreview((previous) => {
      if (previous) URL.revokeObjectURL(previous)
      return file ? URL.createObjectURL(file) : null
    })
  }

  function removeImage() {
    setImagePreview((previous) => {
      if (previous) URL.revokeObjectURL(previous)
      return null
    })
    if (imageInputRef.current) imageInputRef.current.value = ''
  }
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return subscribers.filter(
      (subscriber) =>
        (status === '' || subscriber.status === status) &&
        (needle === '' || subscriber.email.toLowerCase().includes(needle)),
    )
  }, [subscribers, query, status])
  const dateFormatter = new Intl.DateTimeFormat(
    i18n.language.startsWith('en') ? 'en-GB' : 'he-IL',
    { dateStyle: 'medium', timeZone: 'Asia/Jerusalem' },
  )

  return (
    <AdminShell active="subscribers">
      <div>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl" data-testid="admin-subscribers-title">
          {t('shop.admin.subscribers.title')}
        </h1>
      </div>

      <div className="mt-5">
        <AdminStatGrid
          stats={[
            {
              label: t('shop.admin.subscribers.active'),
              value: counts.active,
              testid: 'admin-subscribers-active',
            },
            {
              label: t('shop.admin.subscribers.pending'),
              value: counts.pending,
              testid: 'admin-subscribers-pending',
            },
            {
              label: t('shop.admin.subscribers.unsubscribed'),
              value: counts.unsubscribed,
              testid: 'admin-subscribers-unsubscribed',
            },
          ]}
        />
      </div>

      <section
        className="mt-6 rounded-xl border border-line-soft bg-surface-card p-5"
        data-testid="admin-subscribers-form"
      >
        <h2 className="text-lg font-semibold text-ink">
          {t('shop.admin.subscribers.formTitle')}
        </h2>

        <form action={action} className="mt-4 grid gap-4">
          <label className={LABEL_CLASS}>
            <span className="mb-1 block">{t('shop.admin.subscribers.subject')}</span>
            <input
              name="subject"
              required
              maxLength={SUBSCRIBER_SUBJECT_MAX}
              className={INPUT_CLASS}
              data-testid="admin-subscribers-subject"
            />
          </label>

          <label className={LABEL_CLASS}>
            <span className="mb-1 block">{t('shop.admin.subscribers.message')}</span>
            <textarea
              name="message"
              required
              rows={8}
              maxLength={SUBSCRIBER_MESSAGE_MAX}
              className={`${INPUT_CLASS} leading-relaxed`}
              placeholder={t('shop.admin.subscribers.messagePlaceholder')}
              data-testid="admin-subscribers-message-input"
            />
          </label>

          <label className={LABEL_CLASS}>
            <span className="mb-1 block">{t('shop.admin.subscribers.image')}</span>
            <input
              ref={imageInputRef}
              type="file"
              name="image"
              accept="image/png,image/jpeg"
              onChange={handleImageChange}
              className="block max-w-full cursor-pointer text-base text-ink-muted file:me-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-surface-soft file:px-3 file:py-2 file:text-base file:font-medium file:text-ink"
              data-testid="admin-subscribers-image"
            />
            <span className="mt-1 block text-[11px] font-normal text-ink-muted">
              {t('shop.admin.subscribers.imageHint')}
            </span>
            {imagePreview && (
              <span
                className="admin-photo-tile relative mt-2 block aspect-square w-[92px] overflow-hidden rounded-lg"
                data-testid="admin-subscribers-image-preview"
              >
                <ShopImage
                  src={imagePreview}
                  alt=""
                  fill
                  unoptimized
                  sizes="92px"
                  className="object-contain p-1"
                />
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault()
                    event.stopPropagation()
                    removeImage()
                  }}
                  aria-label={t('shop.admin.subscribers.removeImage')}
                  title={t('shop.admin.subscribers.removeImage')}
                  className="absolute end-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#8c3434] text-[#f3c9c9] shadow-sm transition-[transform,background-color] hover:scale-110 hover:bg-[#9a3b3b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                  data-testid="admin-subscribers-image-remove"
                >
                  <FaTrash className="h-2.5 w-2.5" aria-hidden />
                </button>
              </span>
            )}
          </label>

          <label className="flex items-start gap-2 text-sm text-ink-muted">
            <input
              type="checkbox"
              name="confirm"
              value="yes"
              required
              className="mt-0.5 h-4 w-4 accent-ink"
              data-testid="admin-subscribers-confirm"
            />
            <span>{t('shop.admin.subscribers.confirm', { count: counts.active })}</span>
          </label>

          <div>
            <SubmitButton label={t('shop.admin.subscribers.send')} />
          </div>
        </form>

        <Message state={state} />
      </section>

      <section
        className="mt-6 border-t border-line-strong pt-6"
        data-testid="admin-subscribers-list"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-ink">
            {t('shop.admin.subscribers.listTitle')}
          </h2>
          <p className="text-sm text-ink-muted">
            {t('shop.admin.subscribers.count', { count: visible.length })}
          </p>
        </div>

        {subscribers.length > 0 && (
          <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
            <label className="min-w-0 text-xs text-ink-muted">
              <span className="mb-1 block font-medium">
                {t('shop.admin.subscribers.searchLabel')}
              </span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('shop.admin.subscribers.searchPlaceholder')}
                className="w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
                data-testid="admin-subscribers-search"
              />
            </label>
            <label className="text-xs text-ink-muted">
              <span className="mb-1 block font-medium">
                {t('shop.admin.subscribers.status')}
              </span>
              <AppSelect
                value={status}
                onChange={(value) =>
                  setStatus(value as '' | PriceSubscriberSummary['status'])
                }
                testId="admin-subscribers-status"
                className="h-9 py-0 text-sm"
              >
                <option value="">{t('shop.admin.subscribers.allStatuses')}</option>
                <option value="active">{t('shop.admin.subscribers.statuses.active')}</option>
                <option value="pending">{t('shop.admin.subscribers.statuses.pending')}</option>
                <option value="unsubscribed">
                  {t('shop.admin.subscribers.statuses.unsubscribed')}
                </option>
              </AppSelect>
            </label>
          </div>
        )}

        {subscribers.length === 0 ? (
          <p className="mt-3 rounded-xl border border-line-soft bg-surface-card px-5 py-6 text-sm text-ink-muted">
            {t('shop.admin.subscribers.listEmpty')}
          </p>
        ) : visible.length === 0 ? (
          <p className="mt-3 rounded-xl border border-line-soft bg-surface-card px-5 py-6 text-sm text-ink-muted">
            {t('shop.admin.subscribers.noResults')}
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-xl border border-line-soft bg-surface-card p-4">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-line-soft text-start text-xs text-ink-muted">
                  <th className="py-2 pe-3 text-start font-medium">
                    {t('shop.admin.subscribers.email')}
                  </th>
                  <th className="py-2 pe-3 text-start font-medium">
                    {t('shop.admin.subscribers.language')}
                  </th>
                  <th className="py-2 pe-3 text-start font-medium">
                    {t('shop.admin.subscribers.status')}
                  </th>
                  <th className="py-2 text-start font-medium">
                    {t('shop.admin.subscribers.subscribedAt')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((subscriber) => (
                  <tr
                    key={subscriber.email}
                    className="border-b border-line-soft last:border-0"
                  >
                    <td className="py-2 pe-3 text-start text-ink">
                      <span dir="ltr">{subscriber.email}</span>
                    </td>
                    <td className="py-2 pe-3 text-start text-ink-muted">
                      {t(
                        subscriber.locale === 'en'
                          ? 'shop.admin.subscribers.languageEn'
                          : 'shop.admin.subscribers.languageHe',
                      )}
                    </td>
                    <td className="py-2 pe-3 text-start">
                      <StatusBadge status={subscriber.status} />
                    </td>
                    <td className="py-2 text-start text-ink-muted">
                      {dateFormatter.format(new Date(subscriber.subscribedAt))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminShell>
  )
}
