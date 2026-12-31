'use client'

import { ErrorPage } from '@/components/ErrorPage'

/**
 * Hebrew locale error boundary: catches unexpected errors in the unprefixed
 * routes below the Hebrew root layout and offers retry/home.
 */
export default function HebrewError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  return <ErrorPage locale="hebrew" error={error} retry={retry} />
}
