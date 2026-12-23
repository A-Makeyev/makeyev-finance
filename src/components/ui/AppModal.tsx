'use client'

import * as Dialog from '@radix-ui/react-dialog'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'

export interface AppModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
  /** Border/header accent color. */
  tone?: 'blue' | 'green' | 'red' | 'teal'
  testId?: string
  /** Content direction - drives logical props like the close button's side. */
  dir?: 'rtl' | 'ltr'
  /** Extra class names merged onto Dialog.Content. */
  contentClassName?: string
  /** Kept for callers: every modal now locks page scroll while open. */
  lockScroll?: boolean
}

const TONE_BORDER = {
  blue: 'border-soft-blue',
  green: 'border-soft-green',
  red: 'border-soft-red',
  // Calculator accent - matches the modal's action buttons.
  teal: 'border-[color:var(--calc-teal)]',
} as const

/**
 * Centered modal with a blurred, bordered overlay. Radix Dialog runs in modal
 * mode: it traps focus, locks page scroll while open (react-remove-scroll),
 * closes on Escape and on a click outside the dialog (the overlay, or any
 * point beyond the content), and announces the dialog to assistive tech.
 */
export function AppModal({
  open,
  onOpenChange,
  children,
  tone = 'blue',
  testId,
  dir = 'ltr',
  contentClassName,
}: AppModalProps) {
  const { t } = useTranslation()
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange} modal>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[2000] bg-[rgba(15,15,15,0.55)] backdrop-blur-[6px] data-[state=open]:animate-[shop-overlay-in_200ms_ease-out_both] data-[state=closed]:animate-[shop-overlay-out_150ms_ease-in_both]" />
        <Dialog.Content
          data-testid={testId}
          dir={dir}
          className={cn(
            'fixed left-1/2 top-1/2 z-[2001] max-h-[85vh] w-[92vw] max-w-[500px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overflow-x-hidden rounded-[5px] border-2 bg-surface-card shadow-[0_5px_5px_0_rgba(15,15,15,0.5)] data-[state=open]:animate-[app-modal-pop-in_300ms_cubic-bezier(0.34,1.3,0.64,1)_forwards] data-[state=closed]:animate-[app-modal-pop-out_150ms_ease-in_forwards]',
            TONE_BORDER[tone],
            contentClassName,
          )}
        >
          <Dialog.Close
            aria-label={t('common.close')}
            data-testid={`${testId}-close`}
            className="absolute end-[8px] top-[2px] z-10 flex h-[44px] w-[44px] items-center justify-center cursor-pointer border-none bg-none text-[28px] font-semibold leading-none text-ink outline-none transition-[transform,color] duration-300 hover:rotate-90 hover:text-soft-red"
          >
            &#215;
          </Dialog.Close>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
