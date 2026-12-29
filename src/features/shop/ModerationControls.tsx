'use client'

import { useActionState, type ReactNode } from 'react'
import { useFormStatus } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ConfirmForm } from '@/components/ui/ConfirmDialog'
import { PendingContent } from '@/components/ui/PendingContent'
import {
  EMPTY_MODERATION_ACTION_STATE,
  type ModerationAction,
  type ModerationActionState,
} from './moderationForm'

/**
 * A submit button for moderation forms that shows a spinner while the server
 * action is in flight and keeps its box so neighbouring buttons do not shift.
 */
export function ModerationSubmitButton({
  label,
  className,
  testId,
}: {
  label: string
  className: string
  testId?: string
}) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      aria-label={pending ? label : undefined}
      className={`relative ${className}`}
      data-testid={testId}
    >
      <PendingContent pending={pending}>{label}</PendingContent>
    </button>
  )
}

/**
 * Inline localized moderation failure. Unknown keys fall back to the generic
 * "failed" copy so a missing translation never shows a raw key.
 */
export function ModerationError({
  state,
  prefix,
  testId,
}: {
  state: ModerationActionState
  prefix: string
  testId: string
}) {
  const { t } = useTranslation()
  if (state.message === '') return null
  const key = `${prefix}.${state.message}`
  const text = t(key)
  return (
    <p role="alert" className="text-sm text-danger" data-testid={testId}>
      {text === key ? t(`${prefix}.failed`) : text}
    </p>
  )
}

/**
 * A plain moderation form (hide/unhide) with its own action state, so an
 * expected failure shows a message on the card instead of replacing the page.
 */
export function ModerationActionForm({
  action,
  id,
  label,
  buttonClassName,
  buttonTestId,
  errorPrefix,
  errorTestId,
  className = 'inline-flex',
}: {
  action: ModerationAction
  id: string
  label: string
  buttonClassName: string
  buttonTestId?: string
  errorPrefix: string
  errorTestId: string
  className?: string
}) {
  const [state, formAction] = useActionState(
    action,
    EMPTY_MODERATION_ACTION_STATE,
  )
  return (
    <div className="inline-flex flex-col gap-1">
      <form action={formAction} className={className}>
        <input type="hidden" name="id" value={id} />
        <ModerationSubmitButton
          label={label}
          className={buttonClassName}
          testId={buttonTestId}
        />
      </form>
      <ModerationError state={state} prefix={errorPrefix} testId={errorTestId} />
    </div>
  )
}

/**
 * A moderation form behind a confirmation dialog (delete) with its own action
 * state, so a failed delete keeps the dialog's trigger and shows the message.
 */
export function ConfirmModerationForm({
  action,
  id,
  confirmTitle,
  confirmBody,
  confirmLabel,
  cancelLabel,
  className,
  buttonClassName,
  buttonContent,
  buttonTestId,
  dialogTestId,
  errorPrefix,
  errorTestId,
}: {
  action: ModerationAction
  id: string
  confirmTitle: string
  confirmBody: string
  confirmLabel: string
  cancelLabel: string
  className?: string
  buttonClassName?: string
  buttonContent: ReactNode
  buttonTestId?: string
  dialogTestId?: string
  errorPrefix: string
  errorTestId: string
}) {
  const [state, formAction] = useActionState(
    action,
    EMPTY_MODERATION_ACTION_STATE,
  )
  return (
    <div className="inline-flex flex-col gap-1">
      <ConfirmForm
        action={formAction}
        confirmTitle={confirmTitle}
        confirmBody={confirmBody}
        confirmLabel={confirmLabel}
        cancelLabel={cancelLabel}
        className={className}
        buttonClassName={buttonClassName}
        buttonContent={buttonContent}
        buttonTestId={buttonTestId}
        dialogTestId={dialogTestId}
      >
        <input type="hidden" name="id" value={id} />
      </ConfirmForm>
      <ModerationError state={state} prefix={errorPrefix} testId={errorTestId} />
    </div>
  )
}
