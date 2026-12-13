import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { createGuest } from '../domain/matchPlayers'
import type { Player } from '../domain/types'
import { PlayerProfileDialog, positionLabel } from './PlayerProfileDialog'
import { Button } from './ui/Button'
import { Flag } from './ui/Flag'

interface PlayersPageProps {
  players: Player[]
  loaded: boolean
  isAdmin: boolean
  onSavePlayer: (player: Player) => Promise<void>
  onCreatePlayer: (player: Player) => Promise<void>
}

export function PlayersPage({ players, loaded, isAdmin, onSavePlayer, onCreatePlayer }: PlayersPageProps) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const sorted = [...players].sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const open = players.find((player) => player.id === openId)

  return (
    <section aria-labelledby="titulo-jugadores" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-jugadores" className="font-display text-2xl leading-[30px] font-bold tracking-tight">Jugadores</h2>
        <div className="flex items-center gap-3">
          {loaded && <p className="text-sm text-muted">{players.length} registrados</p>}
          {isAdmin && (
            <Button variant="primary" onClick={() => setCreating(true)}>
              <UserPlus aria-hidden="true" /> Añadir jugador
            </Button>
          )}
        </div>
      </div>
      {!loaded ? (
        <p className="text-muted">Cargando jugadores…</p>
      ) : sorted.length === 0 ? (
        <p className="text-muted">Todavía no hay jugadores registrados.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((player) => (
            <li key={player.id}>
              <button
                type="button"
                onClick={() => setOpenId(player.id)}
                className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2 text-left hover:bg-subtle"
              >
                <Flag nationality={player.nationality} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{player.name}</span>
                  <span className="block text-sm text-muted">
                    {positionLabel(player.position)}
                    {player.height !== null && ` · ${player.height} cm`}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <PlayerProfileDialog
          key={open.id}
          player={open}
          isAdmin={isAdmin}
          onClose={() => setOpenId(null)}
          onSavePlayer={onSavePlayer}
        />
      )}
      {creating && isAdmin && (
        <PlayerProfileDialog
          // A "guest-" id marks it as new: the database assigns the real one.
          player={createGuest('new', '')}
          creating
          isAdmin
          onClose={() => setCreating(false)}
          onSavePlayer={onCreatePlayer}
        />
      )}
    </section>
  )
}
