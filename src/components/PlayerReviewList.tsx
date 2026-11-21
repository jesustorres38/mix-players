import { useEffect, useRef } from 'react'
import { MATCH_CAPACITY } from '../domain/matchPlayers'
import type { Player, RosterEntry } from '../domain/types'
import { Badge } from './ui/Badge'
import { PlayerRow } from './PlayerRow'

interface PlayerReviewListProps {
  roster: RosterEntry[]
  onOpen: (key: string) => void
  onTogglePlays: (key: string) => void
  onConfirm: (key: string, player: Player) => void
  onGuest: (key: string) => void
}

export function PlayerReviewList({ roster, onOpen, onTogglePlays, onConfirm, onGuest }: PlayerReviewListProps) {
  // A resolved row moves to another group, so keep keyboard focus on it.
  const pendingFocus = useRef<string | null>(null)
  useEffect(() => {
    if (!pendingFocus.current) return
    document.getElementById(`row-${pendingFocus.current}`)?.focus()
    pendingFocus.current = null
  })

  const taken = new Set(roster.flatMap((entry) => entry.player?.id ?? []))
  const unresolved = roster.filter((entry) => !entry.player)
  const confirmed = roster.filter((entry) => entry.player && entry.section === 'main')
  const bench = roster.filter((entry) => entry.player && entry.section === 'bench')
  const playing = roster.filter((entry) => entry.player && entry.plays).length

  const groups = [
    { id: 'sin-identificar', title: 'Sin identificar', entries: unresolved },
    { id: 'confirmados', title: 'Confirmados', entries: confirmed },
    { id: 'banquillo', title: 'Banquillo', entries: bench },
  ].filter((group) => group.entries.length > 0)

  return (
    <div className="flex flex-col gap-4 border-t border-line pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Jugadores identificados</h3>
        <div className="flex flex-wrap gap-1.5">
          <Badge tone="ok"><span className="font-mono">{playing}/{MATCH_CAPACITY}</span> juegan</Badge>
          {bench.length > 0 && <Badge tone="warn"><span className="font-mono">{bench.length}</span> en banquillo</Badge>}
          {unresolved.length > 0 && <Badge tone="danger"><span className="font-mono">{unresolved.length}</span> sin identificar</Badge>}
        </div>
      </div>
      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`grupo-${group.id}`} className="flex flex-col gap-2">
          <h4 id={`grupo-${group.id}`} className="text-sm font-medium text-muted">
            {group.title} <span className="font-mono">({group.entries.length})</span>
          </h4>
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
            {group.entries.map((entry) => (
              <PlayerRow
                key={entry.key}
                entry={entry}
                suggestions={entry.suggestions.filter((player) => !taken.has(player.id))}
                onOpen={onOpen}
                onTogglePlays={onTogglePlays}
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
