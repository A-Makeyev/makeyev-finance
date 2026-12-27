'use client'

import { useCallback, useEffect, useState } from 'react'
import type { ShopQuestionView, ShopQuestionsPayload } from './questions'

export interface ShopQuestionsState {
  questions: ShopQuestionView[]
  signedIn: boolean
  loading: boolean
  error: boolean
  reload: () => void
}

/**
 * Reads the live question list for one design after hydration. The request
 * also returns the caller's own hidden question and the session flag.
 */
export function useShopQuestions(slug: string): ShopQuestionsState {
  const [questions, setQuestions] = useState<ShopQuestionView[]>([])
  const [signedIn, setSignedIn] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const reload = useCallback(() => {
    setReloadKey((key) => key + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setLoading(true)
    setError(false)

    fetch(`/api/shop/products/${encodeURIComponent(slug)}/questions`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('question_read_failed')
        return (await response.json()) as ShopQuestionsPayload
      })
      .then((payload) => {
        if (!active) return
        setQuestions(payload.questions)
        setSignedIn(payload.signedIn)
      })
      .catch((readError: unknown) => {
        if (!active || (readError as { name?: string }).name === 'AbortError') return
        setError(true)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [slug, reloadKey])

  return { questions, signedIn, loading, error, reload }
}
