import { LocaleShell } from './LocaleShell'
import { NotFoundPage } from '@/components/NotFoundPage'

/** A real 404 page in the Hebrew locale, instead of re-rendering the home page. */
export default function NotFound() {
  return (
    <LocaleShell>
      <NotFoundPage />
    </LocaleShell>
  )
}
