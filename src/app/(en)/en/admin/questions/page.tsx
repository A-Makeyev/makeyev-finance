import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LocaleShell } from '../../LocaleShell'
import { AdminQuestions } from '@/features/shop/AdminQuestions'
import {
  isShopQuestionStatus,
  MAX_ADMIN_QUESTION_QUERY_LENGTH,
} from '@/features/shop/questions'
import { requireAdminSession } from '@/server/auth/admin'
import { getAdminProductDocs } from '@/server/shop/products'
import {
  getAdminShopQuestionStatusCounts,
  listAdminShopQuestions,
} from '@/server/shop/questions'
import { en } from '@/i18n/en'

export const metadata: Metadata = {
  title: en.translation.shop.admin.questions.metaTitle,
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string | string[]
    product?: string | string[]
    q?: string | string[]
    page?: string | string[]
  }>
}) {
  const access = await requireAdminSession()
  if (!access.ok) {
    redirect(access.reason === 'signed_out' ? '/en/login?next=/admin/questions' : '/en/client')
  }

  const resolved = await searchParams
  const status = isShopQuestionStatus(resolved.status) ? resolved.status : null
  const pageValue = Array.isArray(resolved.page) ? resolved.page[0] : resolved.page
  const page = Math.max(1, Number.parseInt(pageValue ?? '1', 10) || 1)
  const productDocs = await getAdminProductDocs().catch(() => [])
  const productNames = Object.fromEntries(
    productDocs.map((product) => [product.slug, product.name]),
  )
  const productImages = Object.fromEntries(
    productDocs.map((product) => [product.slug, product.gallery[0] ?? '']),
  )
  const productOptions = productDocs.map((product) => ({
    slug: product.slug,
    name: product.name,
  }))
  const rawProduct = Array.isArray(resolved.product) ? resolved.product[0] : resolved.product
  const productId = rawProduct && productNames[rawProduct] ? rawProduct : null
  const rawQuery = Array.isArray(resolved.q) ? resolved.q[0] : resolved.q
  const query = (rawQuery ?? '').trim().slice(0, MAX_ADMIN_QUESTION_QUERY_LENGTH)
  const needle = query.toLowerCase()
  const queryProductIds =
    needle === ''
      ? undefined
      : productDocs
          .filter(
            (product) =>
              product.name.toLowerCase().includes(needle) ||
              product.slug.toLowerCase().includes(needle),
          )
          .map((product) => product.slug)
  const statusCounts = await getAdminShopQuestionStatusCounts().catch(() => ({
    published: 0,
    hidden: 0,
    deleted: 0,
  }))
  const result = await listAdminShopQuestions(status, {
    productId,
    page,
    query,
    queryProductIds,
  }).catch((error: unknown) => {
    console.error(
      `[shop] admin question lookup failed: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )
    return { questions: [], total: 0, page: 1, pageSize: 20 }
  })

  return (
    <LocaleShell>
      <AdminQuestions
        questions={result.questions}
        status={status}
        productId={productId}
        query={query}
        page={result.page}
        total={result.total}
        pageSize={result.pageSize}
        productNames={productNames}
        productImages={productImages}
        productOptions={productOptions}
        statusCounts={statusCounts}
      />
    </LocaleShell>
  )
}
