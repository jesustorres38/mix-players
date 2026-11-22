import { TriangleAlert, UserPlus, UserRound } from 'lucide-react'
import type { Player, RosterEntry } from '../domain/types'
import { Flag } from './ui/Flag'

interface PlayerRowProps {
  entry: RosterEntry
  suggestions: Player[]
  onOpen: (key: string) => void
  onConfirm: (key: string, player: Player) => void
  onGuest: (key: string) => void
}

const actionClass =
  'inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-semibold'

export function PlayerRow({ entry, suggestions, onOpen, onConfirm, onGuest }: PlayerRowProps) {
  if (!entry.player) {
    return (
      <li className="flex max-w-full flex-wrap items-center gap-1.5 rounded-lg border border-danger/60 bg-danger-soft/25 py-1 pr-1 pl-2.5">
        <TriangleAlert className="size-3.5 shrink-0 text-danger" aria-hidden="true" />
        <span id={`row-${entry.key}`} className="min-w-0 text-sm font-semibold break-words">{entry.rawName}</span>
        {suggestions.map((player) => (
          <button
            key={player.id}
            type="button"
            onClick={() => onConfirm(entry.key, player)}
            aria-label={`¿Es ${player.name}? Confirmar para ${entry.rawName}`}
            className={`${actionClass} border border-control bg-surface hover:bg-subtle`}
          >
            ¿Es {player.name}?
          </button>
        ))}
        <button
          type="button"
          onClick={() => onGuest(entry.key)}
          aria-label={`Invitado: añadir a ${entry.rawName}`}
          className={`${actionClass} bg-charcoal text-white hover:bg-charcoal-2`}
        >
          <UserPlus className="size-3.5" aria-hidden="true" /> Invitado
        </button>
      </li>
    )
  }

  const guest = entry.status === 'guest'
  return (
    <li className="max-w-full">
      <button
        id={`row-${entry.key}`}
        type="button"
        onClick={() => onOpen(entry.key)}
        aria-label={`Ver perfil de ${entry.player.name}${guest ? ', invitado' : ''}`}
        title={guest ? 'Invitado' : undefined}
        className={`inline-flex min-h-9 max-w-full items-center gap-2 rounded-lg border px-2.5 text-sm font-semibold transition-colors duration-100 ${
          guest ? 'border-accent bg-accent-soft text-on-accent-soft hover:bg-accent-soft/60' : 'border-line bg-surface hover:bg-subtle'
        }`}
      >
        <Flag nationality={entry.player.nationality} />
        <span className="truncate">{entry.player.name}</span>
        {guest && <UserRound className="size-3.5 shrink-0" aria-hidden="true" />}
      </button>
    </li>
  )
}
