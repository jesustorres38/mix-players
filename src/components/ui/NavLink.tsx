import type { MouseEvent, ReactNode } from 'react'
import { navigate } from '../../lib/router'

interface NavLinkProps {
  to: string
  current: boolean
  children: ReactNode
  /** Called after an in-app navigation, e.g. to close the mobile menu. */
  onNavigate?: () => void
  className?: string
}

export function NavLink({ to, current, children, onNavigate, className = '' }: NavLinkProps) {
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    // Let the browser handle new-tab and similar clicks.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(to)
    onNavigate?.()
  }
  return (
    <a
      href={to}
      onClick={onClick}
      aria-current={current ? 'page' : undefined}
      className={`inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold ${current ? 'bg-subtle text-ink' : 'text-muted hover:bg-subtle hover:text-ink'} ${className}`}
    >
      {children}
    </a>
  )
}
