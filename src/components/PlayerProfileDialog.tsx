import { X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { COUNTRIES, getCountry } from '../domain/regions'
import type { Player, Position, RosterEntry } from '../domain/types'
import { Button } from './ui/Button'
import { Flag } from './ui/Flag'

const POSITIONS: Array<[Position, string]> = [
  ['Point Guard', 'Base'],
  ['Shooting Guard', 'Escolta'],
  ['Small Forward', 'Alero'],
  ['Power Forward', 'Ala-pívot'],
  ['Center', 'Pívot'],
]
const positionLabel = (position: Position | null) =>
  POSITIONS.find(([value]) => value === position)?.[1] ?? 'Sin dato'

const PHYSICAL = [
  ['speed', 'Velocidad'],
  ['strength', 'Fuerza'],
  ['endurance', 'Resistencia'],
] as const

const NUMERIC = [
  { key: 'age', label: 'Edad', min: 14, max: 80 },
  { key: 'height', label: 'Altura (cm)', min: 140, max: 230 },
  { key: 'weight', label: 'Peso (kg)', min: 40, max: 180 },
] as const

const inputClass = 'min-h-11 w-full rounded-lg border border-control bg-surface px-3 py-2 text-base'

const show = (value: number | null, unit = '') => (value === null ? 'Sin dato' : `${value}${unit}`)

function ReadOnlyProfile({ player }: { player: Player }) {
  const facts = [
    ['Nacionalidad', getCountry(player.nationality)?.label ?? 'Sin dato'],
    ['Edad', show(player.age, ' años')],
    ['Altura', show(player.height, ' cm')],
    ['Peso', show(player.weight, ' kg')],
    ['Posición', positionLabel(player.position)],
  ]
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-medium text-muted">{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <dl className="flex flex-col gap-3 border-t border-line pt-4">
        {PHYSICAL.map(([key, label]) => {
          const value = player[key]
          return (
            <div key={key}>
              <div className="flex justify-between text-sm">
                <dt>{label}</dt>
                <dd className="font-mono text-accent">{value === null ? 'Sin dato' : `${value}/10`}</dd>
              </div>
              <div aria-hidden="true" className="mt-1 h-1.5 overflow-hidden rounded-full bg-subtle">
                <div className="h-full rounded-full bg-accent" style={{ width: `${(value ?? 0) * 10}%` }} />
              </div>
            </div>
          )
        })}
      </dl>
    </div>
  )
}

function GuestForm({ player, onSave, onCancel }: { player: Player; onSave: (player: Player) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(player)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (change: Partial<Player>) => setDraft((current) => ({ ...current, ...change }))
  const toNumber = (value: string) => (value === '' ? null : Number(value))

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const next: Record<string, string> = {}
    if (!draft.name.trim()) next.name = 'Escribe un nombre.'
    for (const field of NUMERIC) {
      const value = draft[field.key]
      if (value !== null && (!Number.isFinite(value) || value < field.min || value > field.max)) {
        next[field.key] = `Entre ${field.min} y ${field.max}.`
      }
    }
    setErrors(next)
    const firstError = Object.keys(next)[0]
    if (firstError) {
      document.getElementById(`guest-${firstError}`)?.focus()
      return
    }
    onSave({ ...draft, name: draft.name.trim() })
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-on-accent-soft">
        Estos datos solo se usan en este partido. Todos son opcionales, salvo el nombre.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="guest-name" className="mb-1 block text-sm font-semibold">Nombre</label>
          <input id="guest-name" required value={draft.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'error-name' : undefined} className={inputClass} />
          {errors.name && <p id="error-name" className="mt-1 text-sm text-danger">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="guest-nationality" className="mb-1 block text-sm font-semibold">Nacionalidad</label>
          <select id="guest-nationality" value={draft.nationality ?? ''} onChange={(e) => set({ nationality: e.target.value || null })} className={inputClass}>
            <option value="">Sin dato</option>
            {COUNTRIES.map((country) => <option key={country.value} value={country.value}>{country.label}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {NUMERIC.map((field) => (
          <div key={field.key}>
            <label htmlFor={`guest-${field.key}`} className="mb-1 block text-sm font-semibold">{field.label}</label>
            <input
              id={`guest-${field.key}`}
              type="number"
              inputMode="numeric"
              min={field.min}
              max={field.max}
              value={draft[field.key] ?? ''}
              onChange={(e) => set({ [field.key]: toNumber(e.target.value) })}
              aria-invalid={!!errors[field.key]}
              aria-describedby={errors[field.key] ? `error-${field.key}` : undefined}
              className={inputClass}
            />
            {errors[field.key] && <p id={`error-${field.key}`} className="mt-1 text-sm text-danger">{errors[field.key]}</p>}
          </div>
        ))}
        <div>
          <label htmlFor="guest-position" className="mb-1 block text-sm font-semibold">Posición</label>
          <select id="guest-position" value={draft.position ?? ''} onChange={(e) => set({ position: (e.target.value || null) as Position | null })} className={inputClass}>
            <option value="">Sin dato</option>
            {POSITIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      </div>
      <fieldset className="grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-3">
        <legend className="float-left mb-1 w-full text-sm font-semibold">Atributos físicos (1 a 10)</legend>
        {PHYSICAL.map(([key, label]) => (
          <div key={key}>
            <label htmlFor={`guest-${key}`} className="mb-1 block text-sm">{label}</label>
            <select id={`guest-${key}`} value={draft[key] ?? ''} onChange={(e) => set({ [key]: toNumber(e.target.value) })} className={inputClass}>
              <option value="">Sin dato</option>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        ))}
      </fieldset>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button onClick={onCancel}>Cancelar</Button>
        <Button type="submit" variant="primary">Guardar invitado</Button>
      </div>
    </form>
  )
}

interface PlayerProfileDialogProps {
  entry: RosterEntry
  onClose: () => void
  onSaveGuest: (key: string, player: Player) => void
}

export function PlayerProfileDialog({ entry, onClose, onSaveGuest }: PlayerProfileDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const player = entry.player!
  const guest = entry.status === 'guest'

  useEffect(() => {
    // No close() on cleanup: StrictMode would fire onClose and dismiss the dialog.
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])

  const close = () => ref.current?.close()

  return (
    <dialog
      ref={ref}
      aria-labelledby="titulo-perfil"
      onClose={onClose}
      onClick={(event) => { if (event.target === ref.current) close() }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-ink"
    >
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <header className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Flag nationality={player.nationality} />
            <div className="min-w-0">
              <h2 id="titulo-perfil" className="truncate font-display text-xl font-bold">{player.name}</h2>
              <p className="text-sm text-muted">{guest ? 'Invitado' : 'Jugador registrado'}</p>
            </div>
          </div>
          <button type="button" onClick={close} aria-label="Cerrar perfil" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-subtle">
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>
        {guest ? (
          <GuestForm player={player} onCancel={close} onSave={(next) => { onSaveGuest(entry.key, next); close() }} />
        ) : (
          <ReadOnlyProfile player={player} />
        )}
      </div>
    </dialog>
  )
}
