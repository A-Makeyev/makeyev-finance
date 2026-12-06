import { LocaleShell } from '../LocaleShell'
import { ShopCatalogueSkeleton } from '@/features/shop/ShopCatalogueSkeleton'

export default function Loading() {
  return (
    <LocaleShell>
      <ShopCatalogueSkeleton />
    </LocaleShell>
  )
}
