import { Check, Copy, Lock, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { aggregateRatings, RATING_KEYS, toRatingValue, type PlayerRatingResult } from '../domain/ratingResults'
import type { Player } from '../domain/types'
import {
  closeRatingRound,
  createRatingRound,
  deleteRatingRound,
  fetchRatingInvites,
  fetchRatingRounds,
  fetchRatings,
  type RatingInvite,
  type RatingRound,
} from '../lib/api'
import { copyText } from '../lib/clipboard'
import { positionLabel, RATINGS } from './PlayerProfileDialog'
import { Badge } from './ui/Badge'
import { Button } from './ui/Button'
import { Select } from './ui/Select'

interface RatingRoundsPageProps {
  players: Player[]
  /** Saves a player profile (used to apply the averages). */
  onApply: (player: Player) => Promise<void>
}

const inputClass = 'min-h-11 w-full rounded-lg border border-control bg-surface px-3 py-2 text-base'
const linkFor = (token: string) => `${window.location.origin}/puntuar/${token}`
const isClosed = (round: RatingRound) => new Date(round.closesAt) <= new Date()
const formatDate = (value: string) =>
  new Date(value).toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** Default closing time for a new round: one week from now, at 23:59 local time. */
function defaultClosesAt() {
  const date = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  date.setHours(23, 59, 0, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** The player with the round's averages applied; null where nobody voted. */
function withResults(player: Player, result: PlayerRatingResult): Player {
  const next = { ...player }
  for (const key of RATING_KEYS) next[key] = toRatingValue(result.averages[key]) ?? player[key]
  next.position = result.position ?? player.position
  return next
}

function NewRoundForm({ onCreated }: { onCreated: (id: string) => void }) {
  const [name, setName] = useState(`Temporada ${new Date().getFullYear()}`)
  const [closesAt, setClosesAt] = useState(defaultClosesAt)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      onCreated(await createRatingRound(name, new Date(closesAt)))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label htmlFor="ronda-nombre" className="mb-1 block text-sm font-semibold">Nombre</label>
        <input id="ronda-nombre" required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label htmlFor="ronda-cierre" className="mb-1 block text-sm font-semibold">Cierra el</label>
        <input id="ronda-cierre" type="datetime-local" required value={closesAt} onChange={(e) => setClosesAt(e.target.value)} className={inputClass} />
      </div>
      <Button type="submit" variant="primary" disabled={busy}>
        <Plus aria-hidden="true" /> {busy ? 'Creando…' : 'Nueva votación'}
      </Button>
      {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
    </form>
  )
}

function Results({ round, players, onApply }: { round: RatingRound; players: Player[]; onApply: RatingRoundsPageProps['onApply'] }) {
  const [results, setResults] = useState<Map<string, PlayerRatingResult> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [applied, setApplied] = useState<Set<string>>(new Set())

  useEffect(() => {
    fetchRatings(round.id).then((ratings) => setResults(aggregateRatings(ratings)), (err: Error) => setError(err.message))
  }, [round.id])

  if (error) return <p role="alert" className="text-sm text-danger">{error}</p>
  if (!results) return <p className="text-muted">Cargando resultados…</p>

  const rows = players
    .filter((player) => results.has(player.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  if (rows.length === 0) return <p className="text-muted">Nadie votó en esta votación.</p>

  const apply = async (targets: Player[]) => {
    setBusy(true)
    setError(null)
    try {
      for (const player of targets) {
        await onApply(withResults(player, results.get(player.id)!))
        setApplied((current) => new Set(current).add(player.id))
      }
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const cell = (current: string | number | null, suggested: string | number | null) =>
    suggested === null || suggested === current ? <span>{current ?? '—'}</span> : (
      <span><span className="text-muted line-through">{current ?? '—'}</span> <span className="font-semibold text-accent">{suggested}</span></span>
    )

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold">Resultados</h3>
        <Button variant="primary" disabled={busy} onClick={() => apply(rows.filter((player) => !applied.has(player.id)))}>
          <Check aria-hidden="true" /> Aplicar todo
        </Button>
      </div>
      <p className="text-sm text-muted">Valor actual tachado y, en color, la media redondeada. «Aplicar» la guarda en el perfil.</p>
      <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full text-sm">
          <thead className="bg-subtle text-left">
            <tr>
              <th scope="col" className="px-3 py-2">Jugador</th>
              <th scope="col" className="px-3 py-2">Votos</th>
              {RATINGS.map(([key, label]) => <th key={key} scope="col" className="px-3 py-2">{label}</th>)}
              <th scope="col" className="px-3 py-2">Posición</th>
              <th scope="col" className="px-3 py-2"><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((player) => {
              const result = results.get(player.id)!
              return (
                <tr key={player.id} className="border-t border-line">
                  <th scope="row" className="px-3 py-2 text-left font-semibold whitespace-nowrap">{player.name}</th>
                  <td className="px-3 py-2">{result.votes}</td>
                  {RATING_KEYS.map((key) => (
                    <td key={key} className="px-3 py-2 font-mono">{cell(player[key], toRatingValue(result.averages[key]))}</td>
                  ))}
                  <td className="px-3 py-2 whitespace-nowrap">
                    {cell(positionLabel(player.position), result.position && positionLabel(result.position))}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {applied.has(player.id)
                      ? <Badge tone="ok"><Check aria-hidden="true" /> Aplicado</Badge>
                      : <Button disabled={busy} onClick={() => apply([player])}>Aplicar</Button>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function RoundDetail({ round, players, onChanged, onApply }: { round: RatingRound; players: Player[]; onChanged: () => void; onApply: RatingRoundsPageProps['onApply'] }) {
  const [invites, setInvites] = useState<RatingInvite[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const closed = isClosed(round)
  const nameOf = (id: string) => players.find((player) => player.id === id)?.name ?? 'Jugador borrado'

  useEffect(() => {
    fetchRatingInvites(round.id).then(setInvites, (err: Error) => setError(err.message))
  }, [round.id])

  const copy = async (key: string, text: string) => {
    if (await copyText(text)) setCopied(key)
  }
  const run = async (action: () => Promise<void>) => {
    setError(null)
    try {
      await action()
      onChanged()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const sorted = [...(invites ?? [])].sort((a, b) => nameOf(a.playerId).localeCompare(nameOf(b.playerId), 'es'))
  const pending = sorted.filter((invite) => !invite.submitted)
  const done = sorted.length - pending.length

  return (
    <div className="flex flex-col gap-4">
      <h3 className="font-display text-xl font-bold">{round.name}</h3>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={closed ? 'neutral' : 'ok'}>{closed ? 'Cerrada' : 'Abierta'}</Badge>
        <p className="text-sm text-muted">{closed ? 'Cerró' : 'Cierra'} el {formatDate(round.closesAt)} · {done} de {sorted.length} han votado</p>
        <div className="ml-auto flex gap-2">
          {!closed && (
            <Button onClick={() => { if (confirm('¿Cerrar la votación ahora? Los enlaces dejarán de funcionar.')) run(() => closeRatingRound(round.id)) }}>
              <Lock aria-hidden="true" /> Cerrar ya
            </Button>
          )}
          <Button
            aria-label="Borrar votación"
            className="text-danger"
            onClick={() => { if (confirm(`¿Borrar «${round.name}» con todos sus votos?`)) run(() => deleteRatingRound(round.id)) }}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {!closed && invites && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold">Enlaces</h3>
            <Button
              disabled={pending.length === 0}
              onClick={() => copy('all', pending.map((invite) => `${nameOf(invite.playerId)}: ${linkFor(invite.token)}`).join('\n'))}
            >
              {copied === 'all' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Copiar pendientes
            </Button>
          </div>
          <p className="text-sm text-muted">Cada enlace es personal: envíaselo solo a ese jugador, por privado.</p>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {sorted.map((invite) => (
              <li key={invite.token} className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2">
                <span className="min-w-0 flex-1 truncate font-semibold">{nameOf(invite.playerId)}</span>
                {invite.submitted ? (
                  <Badge tone="ok"><Check aria-hidden="true" /> Votó</Badge>
                ) : (
                  <Button onClick={() => copy(invite.token, linkFor(invite.token))} aria-label={`Copiar enlace de ${nameOf(invite.playerId)}`}>
                    {copied === invite.token ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Enlace
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {closed
        ? <Results round={round} players={players} onApply={onApply} />
        : <p className="text-sm text-muted">Los resultados se verán cuando la votación cierre. Así nadie puede deducir quién votó qué mientras hay pocos votos.</p>}
    </div>
  )
}

export function RatingRoundsPage({ players, onApply }: RatingRoundsPageProps) {
  const [rounds, setRounds] = useState<RatingRound[] | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback((select?: string) => {
    fetchRatingRounds().then((next) => {
      setRounds(next)
      setSelectedId((current) => select ?? (next.some((round) => round.id === current) ? current : next[0]?.id ?? null))
    }, (err: Error) => setError(err.message))
  }, [])
  useEffect(() => load(), [load])

  const selected = rounds?.find((round) => round.id === selectedId)

  return (
    <section aria-labelledby="titulo-valoraciones" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id="titulo-valoraciones" className="font-display text-2xl leading-[30px] font-bold tracking-tight">Valoraciones</h2>
        <p className="text-muted">Crea una votación y envía a cada jugador su enlace. Cada uno puntúa al resto de forma anónima.</p>
      </div>
      <NewRoundForm onCreated={(id) => load(id)} />
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {rounds === null ? (
        <p className="text-muted">Cargando votaciones…</p>
      ) : rounds.length === 0 ? (
        <p className="text-muted">Todavía no hay votaciones.</p>
      ) : (
        <>
          {rounds.length > 1 && (
            <div className="max-w-sm">
              <label htmlFor="ronda" className="mb-1 block text-sm font-semibold">Votación</label>
              <Select id="ronda" value={selectedId ?? ''} onChange={(e) => setSelectedId(e.target.value)}>
                {rounds.map((round) => <option key={round.id} value={round.id}>{round.name}</option>)}
              </Select>
            </div>
          )}
          {selected && (
            <RoundDetail key={`${selected.id}-${selected.closesAt}`} round={selected} players={players} onChanged={() => load()} onApply={onApply} />
          )}
        </>
      )}
    </section>
  )
}
