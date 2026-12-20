import type { Metadata } from 'next'
import { LocaleShell } from '../LocaleShell'
import { EligibilityPage } from '@/features/eligibility/EligibilityPage'
import { he } from '@/i18n/he'

export const metadata: Metadata = {
  title: he.translation.eligibility.metaTitle,
}

export default function Page() {
  return (
    <LocaleShell>
      <EligibilityPage />
    </LocaleShell>
  )
}
