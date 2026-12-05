'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authClient } from '@/lib/auth-client'

export const WISHLIST_QUERY_KEY = ['shop-wishlist'] as const

async function errorToken(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: unknown } | null
  return typeof body?.error === 'string' ? body.error : 'unknown'
}

export async function fetchWishlist(): Promise<string[]> {
  const response = await fetch('/api/shop/wishlists')
  if (!response.ok) throw new Error(await errorToken(response))
  const body = (await response.json()) as { slugs?: unknown }
  return Array.isArray(body.slugs) ? body.slugs.filter((s): s is string => typeof s === 'string') : []
}

export function useServerWishlist(enabled: boolean) {
  return useQuery({
    queryKey: WISHLIST_QUERY_KEY,
    queryFn: fetchWishlist,
    enabled,
    staleTime: 30_000,
  })
}

export function useAddWishlist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (slug: string): Promise<void> => {
      const response = await fetch('/api/shop/wishlists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug }),
      })
      if (!response.ok) throw new Error(await errorToken(response))
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: WISHLIST_QUERY_KEY })
    },
  })
}

export function useRemoveWishlist() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (slug: string): Promise<void> => {
      const response = await fetch(`/api/shop/wishlists?slug=${encodeURIComponent(slug)}`, {
        method: 'DELETE',
      })
      if (!response.ok) throw new Error(await errorToken(response))
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: WISHLIST_QUERY_KEY })
    },
  })
}

export async function persistWishlistToggle(slug: string, saved: boolean): Promise<void> {
  try {
    if (saved) {
      await fetch('/api/shop/wishlists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug }),
      })
    } else {
      await fetch(`/api/shop/wishlists?slug=${encodeURIComponent(slug)}`, { method: 'DELETE' })
    }
  } catch {
    // Best effort: localStorage already reflects the change.
  }
}

export async function mergeWishlistToServer(slugs: readonly string[]): Promise<number> {
  const response = await fetch('/api/shop/wishlists/merge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slugs }),
  })
  if (!response.ok) return 0
  const body = (await response.json()) as { added?: unknown }
  return typeof body.added === 'number' ? body.added : 0
}

export { authClient }
