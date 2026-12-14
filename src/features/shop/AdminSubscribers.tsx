'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { AdminShell, AdminStatGrid } from './AdminShell'
import { sendSubscribersEmailAction } from '@/server/shop/subscriberActions'
import {
  EMPTY_SUBSCRIBER_ACTION_STATE,
  SUBSCRIBER_MESSAGE_MAX,
  SUBSCRIBER_SUBJECT_MAX,
  type SubscriberActionState,
} from './subscriberForm'
import type { PriceSubscriberSummary } from '@/server/shop/priceAlerts'

const INPUT_CLASS =
  'w-full rounded-lg border border-line-strong bg-surface-card px-3 py-2 text-sm text-ink placeholder:text-ink-muted'
const LABEL_CLASS = 'block text-xs font-medium text-ink-muted'
const PRIMARY_BUTTON_CLASS =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-surface-page transition-opacity hover:opacity-90 disabled:opacity-50'

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={PRIMARY_BUTTON_CLASS}>
      {pending ? '...' : label}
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
  const dateFormatter = new Intl.DateTimeFormat(
    i18n.language.startsWith('en') ? 'en-GB' : 'he-IL',
    { dateStyle: 'medium', timeZone: 'Asia/Jerusalem' },
  )

  return (
    <AdminShell active="subscribers">
      <header className="mt-6">
        <h1 className="text-2xl font-bold text-ink" data-testid="admin-subscribers-title">
          {t('shop.admin.subscribers.title')}
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-ink-muted">
          {t('shop.admin.subscribers.intro')}
        </p>
      </header>

      <div className="mt-6">
        <AdminStatGrid
          compact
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
        <p className="mt-1 text-sm text-ink-muted">{t('shop.admin.subscribers.formIntro')}</p>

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
        className="mt-6 rounded-xl border border-line-soft bg-surface-card p-5"
        data-testid="admin-subscribers-list"
      >
        <h2 className="text-lg font-semibold text-ink">
          {t('shop.admin.subscribers.listTitle')}
        </h2>
        <p className="mt-1 text-sm text-ink-muted">{t('shop.admin.subscribers.listIntro')}</p>

        {subscribers.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">
            {t('shop.admin.subscribers.listEmpty')}
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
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
                {subscribers.map((subscriber) => (
                  <tr
                    key={subscriber.email}
                    className="border-b border-line-soft last:border-0"
                  >
                    <td className="py-2 pe-3 text-ink" dir="ltr">
                      {subscriber.email}
                    </td>
                    <td className="py-2 pe-3 text-ink-muted">
                      {t(
                        subscriber.locale === 'en'
                          ? 'shop.admin.subscribers.languageEn'
                          : 'shop.admin.subscribers.languageHe',
                      )}
                    </td>
                    <td className="py-2 pe-3">
                      <StatusBadge status={subscriber.status} />
                    </td>
                    <td className="py-2 text-ink-muted">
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
