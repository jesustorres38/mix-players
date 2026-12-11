import { ChevronDown } from 'lucide-react'
import type { SelectHTMLAttributes } from 'react'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  /** Classes for the wrapper, e.g. width. */
  className?: string
  /** Extra classes for the select itself, e.g. height or text size. */
  selectClassName?: string
}

/**
 * Native select with its own arrow: browsers place the native one flush
 * against the right edge and padding cannot move it.
 */
export function Select({ className = '', selectClassName = 'min-h-11', children, ...props }: SelectProps) {
  return (
    <span className={`relative block ${className}`}>
      <select
        className={`w-full appearance-none rounded-lg border border-control bg-surface py-2 pr-10 pl-3 ${selectClassName}`}
        {...props}
      >
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" />
    </span>
  )
}
