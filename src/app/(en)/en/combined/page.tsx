import type { Metadata } from 'next'
import { LocaleShell } from '../LocaleShell'
import { CombinedPage } from '@/features/combined/CombinedPage'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.combined.metaTitle,
}

export default function Page() {
  return (
    <LocaleShell>
      <CombinedPage />
    </LocaleShell>
  )
}
