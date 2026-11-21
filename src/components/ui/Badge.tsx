import type { ReactNode } from 'react'

export type BadgeTone = 'ok' | 'warn' | 'accent' | 'danger' | 'neutral'

const tones: Record<BadgeTone, string> = {
  ok: 'bg-ok text-on-ok',
  warn: 'bg-warn text-on-warn',
  accent: 'bg-accent-soft text-on-accent-soft',
  danger: 'bg-danger-soft text-on-danger',
  neutral: 'bg-subtle text-muted',
}

export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap [&>svg]:size-3 ${tones[tone]}`}>
      {children}
    </span>
  )
}
