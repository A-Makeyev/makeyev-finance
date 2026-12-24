import type { Metadata } from 'next'
import { LocaleShell } from '../../LocaleShell'
import { ShopCancellation } from '@/features/shop/ShopCancellation'
import { he } from '@/i18n/he'

export const metadata: Metadata = {
  title: he.translation.shop.cancellation.metaTitle,
  description: he.translation.shop.cancellation.metaDescription,
  alternates: {
    canonical: '/shop/cancellation',
    languages: { he: '/shop/cancellation', en: '/en/shop/cancellation' },
  },
}

export default function Page() {
  return (
    <LocaleShell>
      <ShopCancellation />
    </LocaleShell>
  )
}
