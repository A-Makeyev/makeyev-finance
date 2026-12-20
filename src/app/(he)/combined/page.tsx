import type { Metadata } from 'next'
import { LocaleShell } from '../LocaleShell'
import { CombinedPage } from '@/features/combined/CombinedPage'
import { he } from '@/i18n/he'

export const metadata: Metadata = {
  title: he.translation.combined.metaTitle,
}

export default function Page() {
  return (
    <LocaleShell>
      <CombinedPage />
    </LocaleShell>
  )
}
