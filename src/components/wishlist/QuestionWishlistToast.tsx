'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FaCheck, FaTimes } from 'react-icons/fa'
import { useQuestionWishlist, type WishlistAction } from '@/stores/questionWishlistStore'

const TOAST_MS = 1800

/**
 * Self-dismissing confirmation for wishlist changes - the toggle button's
 * own state lives inside a modal the user is about to close, so the global
 * toast is the feedback that survives it. Fires on any add/remove (from the
 * floating panel or the contact form).
 *
 * The store's last action is consumed once, so switching pages later never
 * replays an old "topic removed" toast on the new page.
 */
export function QuestionWishlistToast() {
  const { t } = useTranslation()
  const lastAction = useQuestionWishlist((s) => s.lastAction)
  const clearLastAction = useQuestionWishlist((s) => s.clearLastAction)
  const [shown, setShown] = useState<WishlistAction | null>(null)
  const [visible, setVisible] = useState(false)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    if (!lastAction) return
    setShown(lastAction)
    clearLastAction()
    setVisible(true)
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setVisible(false), TOAST_MS)
  }, [lastAction, clearLastAction])

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )

  if (!shown) return null

  const added = shown.kind === 'added'

  return (
    <div
      aria-live="polite"
      data-testid="wishlist-toast"
      className={`pointer-events-none fixed bottom-24 left-1/2 z-[3000] -translate-x-1/2 transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div
        dir="auto"
        className="flex max-w-[min(92vw,26rem)] items-center gap-2.5 whitespace-nowrap rounded-full bg-ink/90 px-5 py-2.5 text-[14px] font-semibold text-surface-card shadow-[0_4px_14px_0_rgba(15,15,15,0.35)] backdrop-blur-sm"
      >
        {added ? (
          <FaCheck aria-hidden="true" className="text-[13px] text-soft-blue" />
        ) : (
          <FaTimes aria-hidden="true" className="text-[12px] text-soft-blue" />
        )}
        {/* min-w-0 + truncate: the pill never wraps mid-sentence on narrow
            screens - it caps at 92vw and ellipsizes instead. */}
        <span className="min-w-0 truncate">
          {added ? t('wishlist.addedToast') : t('wishlist.removedToast')}
        </span>
      </div>
    </div>
  )
}
