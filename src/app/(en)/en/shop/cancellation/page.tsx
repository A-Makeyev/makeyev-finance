import type { Metadata } from 'next'
import { LocaleShell } from '../../LocaleShell'
import { ShopCancellation } from '@/features/shop/ShopCancellation'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.shop.cancellation.metaTitle,
  description: en.translation.shop.cancellation.metaDescription,
  alternates: {
    canonical: '/en/shop/cancellation',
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
