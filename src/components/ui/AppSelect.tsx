'use client'

import { useState, type ReactNode } from 'react'

/**
 * A native select with a drawn chevron that points down when closed, flips up
 * when the menu is open, and animates between the two.
 *
 * It stays a real <select>, so form submission, screen readers and the mobile
 * picker all keep working; only the arrow is ours. The arrow's position uses
 * logical properties, so it sits on the reading end in Hebrew and English.
 * Its two physical edges (right and bottom) always form a downward corner,
 * which keeps it pointing down in both directions instead of sideways in RTL.
 */
export function AppSelect({
  children,
  name,
  defaultValue,
  value,
  onChange,
  selectId,
  testId,
  ariaLabel,
  className,
  disabled,
}: {
  children: ReactNode
  name?: string
  defaultValue?: string
  value?: string
  onChange?: (value: string) => void
  selectId?: string
  testId?: string
  ariaLabel?: string
  className?: string
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  return (
    <span className="app-select-wrap" data-open={open ? 'true' : 'false'}>
      <select
        id={selectId ?? testId}
        name={name}
        defaultValue={value === undefined ? defaultValue : undefined}
        value={value}
        disabled={disabled}
        aria-label={ariaLabel}
        data-testid={testId}
        className={`app-select-control ${className ?? ''}`}
        // Same interaction as the calculator's FlipSelect: mousedown toggles.
        // Re-clicking the open select closes it with no change event, so
        // setting (rather than toggling) would leave the arrow pointing up.
        // Keyboard opens count too, while plain tab focus does not.
        onMouseDown={() => setOpen((previous) => !previous)}
        onKeyDown={(event) => {
          if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) setOpen(true)
          if (event.key === 'Escape') setOpen(false)
        }}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          setOpen(false)
          onChange?.(event.target.value)
        }}
      >
        {children}
      </select>
      <span className="app-select-chevron" aria-hidden="true" />
    </span>
  )
}
