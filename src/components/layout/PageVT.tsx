'use client'

import { ViewTransition, type ReactNode } from 'react'
import { usePathname } from '@/router'

export function PageVT({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  return (
    <ViewTransition key={pathname} enter="page-content-in" exit="page-content-out" default="none">
      {children}
    </ViewTransition>
  )
}
