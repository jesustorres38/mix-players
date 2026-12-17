import { useEffect, useRef } from 'react'
import type { Player, RosterEntry } from '../domain/types'
import { useI18n } from '../i18n'
import { PlayerRow } from './PlayerRow'

interface PlayerReviewListProps {
  roster: RosterEntry[]
  onOpen: (key: string) => void
  onConfirm: (key: string, player: Player) => void
  onGuest: (key: string) => void
}

export function PlayerReviewList({ roster, onOpen, onConfirm, onGuest }: PlayerReviewListProps) {
  const { t } = useI18n()
  // A resolved row moves to another group, so keep keyboard focus on it.
  const pendingFocus = useRef<string | null>(null)
  useEffect(() => {
    if (!pendingFocus.current) return
    document.getElementById(`row-${pendingFocus.current}`)?.focus()
    pendingFocus.current = null
  })

  const taken = new Set(roster.flatMap((entry) => entry.player?.id ?? []))
  const groups = [
    { id: 'sin-identificar', title: t.review.unidentified, entries: roster.filter((entry) => !entry.player) },
    { id: 'confirmados', title: t.review.confirmed, entries: roster.filter((entry) => entry.player && entry.section === 'main') },
    { id: 'banquillo', title: t.review.bench, entries: roster.filter((entry) => entry.player && entry.section === 'bench') },
  ].filter((group) => group.entries.length > 0)
  const identified = roster.filter((entry) => entry.player).length

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <h3 className="text-sm font-semibold">
        {t.review.identified} <span className="font-mono font-medium text-muted">({identified})</span>
      </h3>
      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`grupo-${group.id}`} className="flex flex-col gap-1.5">
          <h4 id={`grupo-${group.id}`} className="text-xs font-medium text-muted">
            {group.title} <span className="font-mono">({group.entries.length})</span>
          </h4>
          <ul className="flex flex-wrap gap-1.5">
            {group.entries.map((entry) => (
              <PlayerRow
                key={entry.key}
                entry={entry}
                suggestions={entry.suggestions.filter((player) => !taken.has(player.id))}
                onOpen={onOpen}
                onConfirm={(key, player) => { pendingFocus.current = key; onConfirm(key, player) }}
                onGuest={(key) => { pendingFocus.current = key; onGuest(key) }}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
