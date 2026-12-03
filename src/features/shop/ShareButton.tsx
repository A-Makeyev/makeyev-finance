'use client'

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FaShareAlt } from 'react-icons/fa'
import type { ShopDesign } from './product'

type ShareStatus = 'idle' | 'copied' | 'failed'

/**
 * Native share on touch devices, copy-link everywhere else. The status is
 * announced in a live region rather than only changing the button label, so
 * the result is not lost on a screen reader.
 */
export function ShareButton({ design }: { design: ShopDesign }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState<ShareStatus>('idle')

  useEffect(() => {
    if (status === 'idle') return
    const timer = window.setTimeout(() => setStatus('idle'), 2500)
    return () => window.clearTimeout(timer)
  }, [status])

  async function share() {
    const url = window.location.href
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: design.name, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setStatus('copied')
    } catch (error) {
      // Closing the native share sheet is not a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return
      setStatus('failed')
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={share}
        className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface-card px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface-page"
        data-testid="shop-share"
      >
        <FaShareAlt className="h-3.5 w-3.5" aria-hidden />
        {t('shop.share')}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {status === 'copied'
          ? t('shop.shareCopied')
          : status === 'failed'
            ? t('shop.shareFailed')
            : ''}
      </span>
    </>
  )
}
