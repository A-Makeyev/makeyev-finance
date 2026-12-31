'use client'

import { ErrorPage } from '@/components/ErrorPage'

/**
 * English locale error boundary for the /en routes below the English root
 * layout: retry in place, or go back to the English home page.
 */
export default function EnglishError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  return <ErrorPage locale="english" error={error} retry={retry} />
}
