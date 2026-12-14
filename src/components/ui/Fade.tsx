'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { droppedEntries, type DroppedEntry } from './fadeList'

/**
 * The shared appear/disappear motion. `.ui-enter` / `.ui-exit` live in
 * globals.css: enter is 150ms, exit is 120ms. EXIT_MS must match the exit
 * animation, because the component keeps the leaving block mounted that long.
 */
const EXIT_MS = 120

/**
 * Fades a block in when it mounts and out before it unmounts.
 *
 * React removes an element the moment `show` turns false, so the exit beat
 * needs the element kept alive here: the last children stay on screen for
 * EXIT_MS while `.ui-exit` runs, then the component renders nothing.
 */
export function Fade({
  show,
  children,
  className = '',
}: {
  show: boolean
  children: ReactNode
  className?: string
}) {
  const [mounted, setMounted] = useState(show)
  // The last children while `show` was true, so the exit draws the content
  // that is leaving rather than a blank box.
  const cached = useRef<ReactNode>(children)
  if (show) cached.current = children

  useEffect(() => {
    if (show) {
      setMounted(true)
      return
    }
    const timer = window.setTimeout(() => setMounted(false), EXIT_MS)
    return () => window.clearTimeout(timer)
  }, [show])

  // `show` wins over the pending unmount, so a block that returns inside the
  // exit beat draws at once instead of waiting a frame for the effect.
  if (!show && !mounted) return null
  return (
    <div className={`${show ? 'ui-enter' : 'ui-exit'} ${className}`}>
      {show ? children : cached.current}
    </div>
  )
}

/**
 * A `<ul>` whose items fade in as they mount and fade out as they leave, even
 * when a filter or a page change drops them from `items` in one render. Each
 * item is keyed by `keyOf`, so a surviving row keeps its DOM node and does not
 * replay the entrance.
 *
 * Pass `className` for the list layout (grid classes etc.) and `itemClassName`
 * for the `<li>` itself.
 */
export function FadeList<T>({
  items,
  keyOf,
  render,
  className = '',
  itemClassName = '',
  itemProps,
  id,
  testId,
}: {
  items: T[]
  keyOf: (item: T) => string
  render: (item: T) => ReactNode
  className?: string
  /** A class for every row, or a function when the row's own state matters. */
  itemClassName?: string | ((item: T) => string)
  /** Extra attributes for each row (`data-testid`, and so on). */
  itemProps?: (item: T) => Record<string, string>
  id?: string
  testId?: string
}) {
  const [leaving, setLeaving] = useState<DroppedEntry<T>[]>([])
  const previous = useRef<Map<string, T> | null>(null)
  const keyOfRef = useRef(keyOf)
  keyOfRef.current = keyOf

  useEffect(() => {
    const next = new Map(items.map((item) => [keyOfRef.current(item), item]))
    const before = previous.current
    previous.current = next
    if (!before) return

    const gone = droppedEntries(before, next)
    if (gone.length === 0) return

    setLeaving((current) => [...current, ...gone])
    const timer = window.setTimeout(() => {
      setLeaving((current) =>
        current.filter((entry) => !gone.some((dropped) => dropped.key === entry.key)),
      )
    }, EXIT_MS)
    return () => window.clearTimeout(timer)
  }, [items])

  const classNameFor = (item: T) =>
    typeof itemClassName === 'function' ? itemClassName(item) : itemClassName
  const liveKeys = new Set(items.map((item) => keyOf(item)))
  // A row that comes back while it is still fading out is drawn once, live.
  const exiting = leaving.filter((entry) => !liveKeys.has(entry.key))

  return (
    <ul className={className} id={id} data-testid={testId}>
      {items.map((item) => (
        <li
          key={keyOf(item)}
          className={`ui-enter ${classNameFor(item)}`}
          {...(itemProps ? itemProps(item) : {})}
        >
          {render(item)}
        </li>
      ))}
      {exiting.map((entry) => (
        <li
          key={`exit-${entry.key}`}
          className={`ui-exit pointer-events-none ${classNameFor(entry.item)}`}
          aria-hidden
          {...(itemProps ? itemProps(entry.item) : {})}
        >
          {render(entry.item)}
        </li>
      ))}
    </ul>
  )
}

/** The entrance alone, for markup that is already keyed and never leaves. */
export function FadeIn({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={`ui-enter ${className}`}>{children}</div>
}
