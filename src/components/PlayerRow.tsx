import { Armchair, CircleCheck, CircleHelp, TriangleAlert, UserPlus, UserRound } from 'lucide-react'
import type { Player, RosterEntry } from '../domain/types'
import { Badge } from './ui/Badge'
import { Flag } from './ui/Flag'

interface PlayerRowProps {
  entry: RosterEntry
  suggestions: Player[]
  onOpen: (key: string) => void
  onTogglePlays: (key: string) => void
  onConfirm: (key: string, player: Player) => void
  onGuest: (key: string) => void
}

function statusLabel(entry: RosterEntry) {
  if (entry.status === 'guest') return entry.section === 'bench' ? 'Invitado · banquillo' : 'Invitado'
  return entry.section === 'bench' ? 'Suplente' : 'Confirmado'
}

function StatusBadge({ entry }: { entry: RosterEntry }) {
  const Icon = entry.status === 'guest' ? UserRound : entry.section === 'bench' ? Armchair : CircleCheck
  const tone = entry.status === 'guest' ? 'accent' : entry.section === 'bench' ? 'warn' : 'ok'
  return <Badge tone={tone}><Icon aria-hidden="true" /> {statusLabel(entry)}</Badge>
}

export function PlayerRow({ entry, suggestions, onOpen, onTogglePlays, onConfirm, onGuest }: PlayerRowProps) {
  if (!entry.player) {
    const suggested = suggestions.length > 0
    return (
      <li className="flex flex-col gap-2 rounded-lg border border-danger/60 bg-danger-soft/25 p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span id={`row-${entry.key}`} className="min-w-0 font-semibold break-words">{entry.rawName}</span>
          <Badge tone="danger">
            {suggested ? <CircleHelp aria-hidden="true" /> : <TriangleAlert aria-hidden="true" />}
            {suggested ? 'Revisar' : 'No reconocido'}
          </Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          {suggestions.map((player) => (
            <button
              key={player.id}
              type="button"
              onClick={() => onConfirm(entry.key, player)}
              aria-label={`¿Es ${player.name}? Confirmar para ${entry.rawName}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-control bg-surface px-3 text-sm font-semibold hover:bg-subtle"
            >
              <Flag nationality={player.nationality} /> ¿Es {player.name}?
            </button>
          ))}
          <button
            type="button"
            onClick={() => onGuest(entry.key)}
            aria-label={`Añadir invitado: ${entry.rawName}`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-charcoal px-3 text-sm font-semibold text-white hover:bg-charcoal-2"
          >
            <UserPlus className="size-4" aria-hidden="true" /> Añadir invitado
          </button>
        </div>
      </li>
    )
  }

  return (
    <li className={`flex items-center gap-1 rounded-lg border border-line bg-surface pr-1 ${entry.plays ? '' : 'bg-subtle/60'}`}>
      <button
        id={`row-${entry.key}`}
        type="button"
        onClick={() => onOpen(entry.key)}
        aria-label={`Ver perfil de ${entry.player.name} ${statusLabel(entry)}`}
        className="flex min-h-14 min-w-0 flex-1 items-center gap-2.5 rounded-lg p-2 text-left hover:bg-subtle"
      >
        <Flag nationality={entry.player.nationality} />
        <span className="flex min-w-0 flex-col items-start gap-0.5">
          <span className="max-w-full truncate font-semibold">{entry.player.name}</span>
          <StatusBadge entry={entry} />
        </span>
      </button>
      <label className="flex min-h-11 shrink-0 items-center gap-2 rounded-md px-2 text-sm font-medium hover:bg-subtle">
        <input
          type="checkbox"
          checked={entry.plays}
          onChange={() => onTogglePlays(entry.key)}
          aria-label={`${entry.player.name} juega este miércoles`}
          className="size-5 accent-accent"
        />
        <span aria-hidden="true">Juega</span>
      </label>
    </li>
  )
}
