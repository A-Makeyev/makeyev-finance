import type { Metadata } from 'next'
import { LocaleShell } from '../LocaleShell'
import { EligibilityPage } from '@/features/eligibility/EligibilityPage'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.eligibility.metaTitle,
}

export default function Page() {
  return (
    <LocaleShell>
      <EligibilityPage />
    </LocaleShell>
  )
}
