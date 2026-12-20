'use client'

import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AppModal } from './AppModal'
import { PendingContent } from './PendingContent'

export interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  body: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  /** Marks the confirm button busy while a server action runs. */
  pending?: boolean
  /** Red (destructive) by default; tone is only the modal edge colour. */
  tone?: 'red' | 'blue'
  testId?: string
}

/**
 * The one confirmation dialog the app uses for destructive actions. It replaces
 * `window.confirm`, so the prompt is styled, theme-aware, keyboard-operable and
 * reads in the page's direction instead of the browser's own chrome.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  pending = false,
  tone = 'red',
  testId = 'confirm-dialog',
}: ConfirmDialogProps) {
  const { i18n } = useTranslation()
  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      tone={tone}
      testId={testId}
      dir={i18n.dir()}
      contentClassName="max-w-[440px]"
    >
      <div className="p-6">
        <h3 className="mb-3 text-[20px] font-bold leading-tight text-ink">{title}</h3>
        <p className="text-[15px] leading-relaxed text-ink-muted">{body}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            aria-busy={pending}
            aria-label={pending ? confirmLabel : undefined}
            className="relative rounded-[5px] bg-[var(--danger-fill)] px-5 py-2 text-[15px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            data-testid={`${testId}-confirm`}
          >
            <PendingContent pending={pending}>{confirmLabel}</PendingContent>
          </button>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-[5px] border border-line-strong px-5 py-2 text-[15px] font-medium text-ink-muted transition-colors hover:text-ink"
            data-testid={`${testId}-cancel`}
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </AppModal>
  )
}

/**
 * A form whose submit opens a confirmation dialog first. The actual server
 * action only runs from the dialog's confirm button, through `requestSubmit`,
 * so pressing Enter or clicking the trigger can never destroy anything by
 * accident. Works with any server action or `useActionState` action.
 */
export function ConfirmForm({
  action,
  children,
  confirmTitle,
  confirmBody,
  confirmLabel,
  cancelLabel,
  className,
  buttonClassName,
  buttonContent,
  buttonAriaLabel,
  buttonTestId,
  dialogTestId,
}: {
  action: (formData: FormData) => void | Promise<void>
  children?: ReactNode
  confirmTitle: string
  confirmBody: string
  confirmLabel: string
  cancelLabel: string
  className?: string
  buttonClassName?: string
  buttonContent: ReactNode
  /** Accessible name for an icon-only trigger; also shown as its tooltip. */
  buttonAriaLabel?: string
  buttonTestId?: string
  dialogTestId?: string
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const bypass = useRef(false)
  const [open, setOpen] = useState(false)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (bypass.current) {
      bypass.current = false
      return
    }
    event.preventDefault()
    setOpen(true)
  }

  function confirm() {
    setOpen(false)
    bypass.current = true
    formRef.current?.requestSubmit()
  }

  return (
    <>
      <form ref={formRef} action={action} onSubmit={handleSubmit} className={className}>
        {children}
        <button
          type="submit"
          className={buttonClassName}
          aria-label={buttonAriaLabel}
          title={buttonAriaLabel}
          data-testid={buttonTestId}
        >
          {buttonContent}
        </button>
      </form>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={confirmTitle}
        body={confirmBody}
        confirmLabel={confirmLabel}
        cancelLabel={cancelLabel}
        onConfirm={confirm}
        testId={dialogTestId}
      />
    </>
  )
}
