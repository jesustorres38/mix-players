import { ChevronLeft, ChevronRight, Trophy, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { MODES } from '../domain/generateTeams'
import { deleteMatch, updateResult, type MatchRecord } from '../lib/api'
import { Button } from './ui/Button'
import { Select } from './ui/Select'

interface MatchHistoryProps {
  matches: MatchRecord[]
  isAdmin: boolean
  onChanged: () => void
}

const PAGE_SIZE = 5

const formatDate = (value: string) =>
  new Date(`${value}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

const toScore = (value: string) => (value === '' ? null : Math.max(0, Math.floor(Number(value))))

function MatchItem({ match, isAdmin, onChanged }: { match: MatchRecord; isAdmin: boolean; onChanged: () => void }) {
  const [playedOn, setPlayedOn] = useState(match.playedOn)
  const [black, setBlack] = useState(match.blackScore?.toString() ?? '')
  const [white, setWhite] = useState(match.whiteScore?.toString() ?? '')
  const [mvp, setMvp] = useState(match.mvpId?.toString() ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      onChanged()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const team = (side: 'black' | 'white') => match.lineup.filter((entry) => entry.team === side).map((entry) => entry.name).join(', ')
  const mvpName = match.lineup.find((entry) => entry.id === match.mvpId)?.name
  const hasScore = match.blackScore !== null && match.whiteScore !== null
  const mode = MODES.find((item) => item.id === match.mode)?.title ?? match.mode

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display font-bold capitalize">{formatDate(match.playedOn)}</h3>
        <span className="text-sm text-muted">{mode}</span>
      </div>
      <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-semibold">Team Negro {hasScore && <span className="font-mono text-accent">· {match.blackScore}</span>}</dt>
          <dd className="text-muted">{team('black')}</dd>
        </div>
        <div>
          <dt className="font-semibold">Team Blanco {hasScore && <span className="font-mono text-accent">· {match.whiteScore}</span>}</dt>
          <dd className="text-muted">{team('white')}</dd>
        </div>
      </dl>
      {mvpName && (
        <p className="flex items-center gap-1.5 text-sm">
          <Trophy aria-hidden="true" className="size-4 text-accent" />
          <span className="font-semibold">MVP:</span> {mvpName}
        </p>
      )}
      {isAdmin && (
        <form
          className="flex flex-wrap items-end gap-2 border-t border-line pt-3"
          onSubmit={(event) => { event.preventDefault(); run(() => updateResult(match.id, { playedOn, blackScore: toScore(black), whiteScore: toScore(white), mvpId: mvp ? Number(mvp) : null })) }}
        >
          <label className="text-sm">
            <span className="mb-1 block font-semibold">Fecha</span>
            <input type="date" required value={playedOn} onChange={(e) => setPlayedOn(e.target.value)} className="min-h-11 rounded-lg border border-control bg-surface px-3 py-2" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-semibold">Negro</span>
            <input type="number" min={0} inputMode="numeric" value={black} onChange={(e) => setBlack(e.target.value)} className="min-h-11 w-20 rounded-lg border border-control bg-surface px-3 py-2" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-semibold">Blanco</span>
            <input type="number" min={0} inputMode="numeric" value={white} onChange={(e) => setWhite(e.target.value)} className="min-h-11 w-20 rounded-lg border border-control bg-surface px-3 py-2" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-semibold">MVP</span>
            <Select value={mvp} onChange={(e) => setMvp(e.target.value)}>
              <option value="">Sin MVP</option>
              {(['black', 'white'] as const).map((side) => (
                <optgroup key={side} label={side === 'black' ? 'Team Negro' : 'Team Blanco'}>
                  {match.lineup.filter((entry) => entry.team === side).map((entry) => (
                    <option key={entry.id} value={entry.id}>{entry.name}</option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </label>
          <Button type="submit" disabled={busy || !playedOn}>Guardar</Button>
          <Button
            disabled={busy}
            aria-label="Borrar partido"
            className="ml-auto text-danger"
            onClick={() => { if (confirm('¿Borrar este partido del historial?')) run(() => deleteMatch(match.id)) }}
          >
            <Trash2 aria-hidden="true" />
          </Button>
          {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
        </form>
      )}
    </li>
  )
}

export function MatchHistory({ matches, isAdmin, onChanged }: MatchHistoryProps) {
  const [page, setPage] = useState(0)
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE))
  // Deleting the last match of the last page would leave it empty: stay in range.
  const current = Math.min(page, pages - 1)
  const visible = matches.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  return (
    <div className="flex flex-col gap-4">
      <h2 id="titulo-historial" className="font-display text-2xl leading-[30px] font-bold tracking-tight">Historial de partidos</h2>
      {matches.length === 0 ? (
        <p className="text-muted">Todavía no hay partidos guardados.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((match) => <MatchItem key={`${match.id}-${match.playedOn}-${match.blackScore}-${match.whiteScore}-${match.mvpId}`} match={match} isAdmin={isAdmin} onChanged={onChanged} />)}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label="Páginas del historial" className="flex items-center justify-between gap-2">
          <Button onClick={() => setPage(current - 1)} disabled={current === 0}>
            <ChevronLeft aria-hidden="true" /> Más recientes
          </Button>
          <p className="text-sm text-muted" aria-live="polite">Página {current + 1} de {pages}</p>
          <Button onClick={() => setPage(current + 1)} disabled={current === pages - 1}>
            Anteriores <ChevronRight aria-hidden="true" />
          </Button>
        </nav>
      )}
    </div>
  )
}
