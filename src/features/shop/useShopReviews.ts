'use client'

import { useCallback, useEffect, useState } from 'react'
import type {
  ShopRatingSummary,
  ShopReviewView,
  ShopReviewVote,
  ShopReviewsPayload,
} from './reviews'
import { getReviewVoterId } from './reviewVoter'

export interface ShopReviewsState {
  summary: ShopRatingSummary | null
  reviews: ShopReviewView[]
  ownReview: ShopReviewView | null
  eligible: boolean
  signedIn: boolean
  loading: boolean
  error: boolean
  reload: () => void
  /** Apply a successful vote response to the local review list. */
  applyVote: (
    reviewId: string,
    vote: { likes: number; dislikes: number; viewerVote: ShopReviewVote | null },
  ) => void
}

/**
 * Reads the live review page for one design after hydration. The server-rendered
 * catalogue already carries the aggregate, so the heading can render stars
 * before this request finishes; the request adds the list, the caller's own
 * review and the server-checked eligibility.
 */
export function useShopReviews(
  slug: string,
  initialSummary: ShopRatingSummary | null,
): ShopReviewsState {
  const [summary, setSummary] = useState<ShopRatingSummary | null>(initialSummary)
  const [reviews, setReviews] = useState<ShopReviewView[]>([])
  const [ownReview, setOwnReview] = useState<ShopReviewView | null>(null)
  const [eligible, setEligible] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const reload = useCallback(() => {
    setReloadKey((key) => key + 1)
  }, [])

  const applyVote = useCallback(
    (
      reviewId: string,
      vote: { likes: number; dislikes: number; viewerVote: ShopReviewVote | null },
    ) => {
      setReviews((list) =>
        list.map((review) => (review.id === reviewId ? { ...review, ...vote } : review)),
      )
      setOwnReview((current) =>
        current && current.id === reviewId ? { ...current, ...vote } : current,
      )
    },
    [],
  )

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setLoading(true)
    setError(false)

    const voterId = getReviewVoterId()
    const query = voterId ? `?voterId=${encodeURIComponent(voterId)}` : ''
    fetch(`/api/shop/products/${encodeURIComponent(slug)}/reviews${query}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('review_read_failed')
        return (await response.json()) as ShopReviewsPayload
      })
      .then((payload) => {
        if (!active) return
        setSummary(payload.summary)
        setReviews(payload.reviews)
        setOwnReview(payload.ownReview)
        setEligible(payload.eligible)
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

  return {
    summary,
    reviews,
    ownReview,
    eligible,
    signedIn,
    loading,
    error,
    reload,
    applyVote,
  }
}
