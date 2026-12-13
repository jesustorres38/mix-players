import { Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { RATING_KEYS, type Rating } from '../domain/ratingResults'
import type { Position } from '../domain/types'
import { fetchRatingForm, submitRatings, type RatingForm } from '../lib/api'
import { POSITIONS, RATINGS } from './PlayerProfileDialog'
import { Button } from './ui/Button'
import { Flag } from './ui/Flag'
import { Select } from './ui/Select'

type Draft = Record<string, Partial<Omit<Rating, 'ratedPlayerId'>>>

const draftKey = (token: string) => `rating-draft:${token}`
const formatDate = (value: string) =>
  new Date(value).toLocaleString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

function loadDraft(token: string): Draft {
  try {
    return JSON.parse(localStorage.getItem(draftKey(token)) ?? '{}') as Draft
  } catch {
    return {}
  }
}

function Notice({ title, children }: { title: string; children: string }) {
  return (
    <section aria-labelledby="titulo-votacion" className="mx-auto flex max-w-lg flex-col gap-2 rounded-2xl border border-line bg-surface p-6 text-center">
      <h2 id="titulo-votacion" className="font-display text-2xl font-bold">{title}</h2>
      <p className="text-muted">{children}</p>
    </section>
  )
}

export function RatingFormPage({ token }: { token: string }) {
  const [form, setForm] = useState<RatingForm | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>(() => loadDraft(token))
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    fetchRatingForm(token).then(setForm, () => setLoadError('Este enlace no es válido. Pide uno nuevo al organizador.'))
  }, [token])

  useEffect(() => {
    localStorage.setItem(draftKey(token), JSON.stringify(draft))
  }, [token, draft])

  if (loadError) return <Notice title="Enlace no válido">{loadError}</Notice>
  if (!form) return <p className="text-muted">Cargando votación…</p>
  if (sent || form.status === 'submitted') {
    return <Notice title="¡Gracias por votar!">Tus votos se han guardado de forma anónima. Este enlace ya no se puede volver a usar.</Notice>
  }
  if (form.status === 'closed') return <Notice title="Votación cerrada">El plazo para votar ya terminó.</Notice>

  const set = (playerId: string, change: Partial<Omit<Rating, 'ratedPlayerId'>>) =>
    setDraft((current) => ({ ...current, [playerId]: { ...current[playerId], ...change } }))
  const rated = form.players.filter((player) => Object.values(draft[player.id] ?? {}).some((value) => value != null)).length

  const submit = async () => {
    if (!confirm(`¿Enviar tus votos? Has puntuado a ${rated} de ${form.players.length} jugadores. Después no podrás cambiarlos.`)) return
    setSending(true)
    setSendError(null)
    try {
      const ratings: Rating[] = form.players.map((player) => ({
        ratedPlayerId: player.id,
        position: draft[player.id]?.position ?? null,
        ...Object.fromEntries(RATING_KEYS.map((key) => [key, draft[player.id]?.[key] ?? null])),
      }) as Rating)
      await submitRatings(token, ratings)
      localStorage.removeItem(draftKey(token))
      setSent(true)
    } catch (err) {
      setSendError((err as Error).message)
    } finally {
      setSending(false)
    }
  }

  return (
    <section aria-labelledby="titulo-votacion" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id="titulo-votacion" className="font-display text-2xl leading-[30px] font-bold tracking-tight">{form.roundName}</h2>
        <p className="text-muted">
          Hola, {form.raterName}. Puntúa a tus compañeros del 1 al 10. Si no lo tienes claro, deja «No sé».
          Los votos son anónimos y solo se pueden enviar una vez. Cierra el {formatDate(form.closesAt)}.
        </p>
      </div>

      <ul className="flex flex-col gap-3">
        {form.players.map((player) => (
          <li key={player.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold">
              <Flag nationality={player.nationality} /> {player.name}
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {RATINGS.map(([key, label]) => (
                <div key={key}>
                  <label htmlFor={`${player.id}-${key}`} className="mb-1 block text-sm">{label}</label>
                  <Select
                    id={`${player.id}-${key}`}
                    value={draft[player.id]?.[key] ?? ''}
                    onChange={(event) => set(player.id, { [key]: event.target.value === '' ? null : Number(event.target.value) })}
                    selectClassName="min-h-11 text-base"
                  >
                    <option value="">No sé</option>
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                  </Select>
                </div>
              ))}
              <div>
                <label htmlFor={`${player.id}-position`} className="mb-1 block text-sm">Posición</label>
                <Select
                  id={`${player.id}-position`}
                  value={draft[player.id]?.position ?? ''}
                  onChange={(event) => set(player.id, { position: (event.target.value || null) as Position | null })}
                  selectClassName="min-h-11 text-base"
                >
                  <option value="">No sé</option>
                  {POSITIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </Select>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
        <p className="text-sm text-muted" aria-live="polite">{rated} de {form.players.length} jugadores puntuados</p>
        <Button variant="accent" onClick={submit} disabled={sending || rated === 0} className="ml-auto">
          <Send aria-hidden="true" /> {sending ? 'Enviando…' : 'Enviar votos'}
        </Button>
        {sendError && <p role="alert" className="w-full text-sm text-danger">{sendError}</p>}
      </div>
    </section>
  )
}
