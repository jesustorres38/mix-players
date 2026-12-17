import { Pencil, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { RATING_KEYS } from '../domain/ratingResults'
import type { Player, Position } from '../domain/types'
import { useI18n } from '../i18n'
import { Button } from './ui/Button'
import { Flag } from './ui/Flag'
import { Select } from './ui/Select'

export const POSITIONS: Position[] = ['Point Guard', 'Shooting Guard', 'Small Forward', 'Power Forward', 'Center']

const NUMERIC = [
  { key: 'height', label: 'heightField', min: 140, max: 230 },
  { key: 'weight', label: 'weightField', min: 40, max: 180 },
] as const

const inputClass = 'min-h-11 w-full rounded-lg border border-control bg-surface px-3 py-2 text-base'
const selectClass = 'min-h-11 text-base'

function ReadOnlyProfile({ player }: { player: Player }) {
  const { t, countryName, positionLabel } = useI18n()
  const show = (value: number | null, unit = '') => (value === null ? t.common.noData : `${value}${unit}`)
  const facts = [
    [t.profile.nationality, countryName(player.nationality) ?? t.common.noData],
    [t.profile.height, show(player.height, ' cm')],
    [t.profile.weight, show(player.weight, ' kg')],
    [t.common.position, positionLabel(player.position)],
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
        {RATING_KEYS.map((key) => {
          const value = player[key]
          return (
            <div key={key}>
              <div className="flex justify-between text-sm">
                <dt>{t.ratings[key]}</dt>
                <dd className="font-mono text-accent">{value === null ? t.common.noData : `${value}/10`}</dd>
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

interface FormAction {
  label: string
  primary?: boolean
  run: (player: Player) => void | Promise<void>
}

function PlayerForm({ player, note, actions, onCancel }: { player: Player; note: string; actions: FormAction[]; onCancel: () => void }) {
  const { t, countries, errorMessage } = useI18n()
  const [draft, setDraft] = useState(player)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saveError, setSaveError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (change: Partial<Player>) => setDraft((current) => ({ ...current, ...change }))
  const toNumber = (value: string) => (value === '' ? null : Number(value))

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    const action = actions[Number(submitter?.value ?? 0)] ?? actions[0]
    const next: Record<string, string> = {}
    if (!draft.name.trim()) next.name = t.profile.nameRequired
    for (const field of NUMERIC) {
      const value = draft[field.key]
      if (value !== null && (!Number.isFinite(value) || value < field.min || value > field.max)) {
        next[field.key] = t.profile.between(field.min, field.max)
      }
    }
    setErrors(next)
    const firstError = Object.keys(next)[0]
    if (firstError) {
      document.getElementById(`guest-${firstError}`)?.focus()
      return
    }
    setBusy(true)
    setSaveError(null)
    try {
      await action.run({ ...draft, name: draft.name.trim() })
    } catch (err) {
      setSaveError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-on-accent-soft">
        {note}
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="guest-name" className="mb-1 block text-sm font-semibold">{t.common.name}</label>
          <input id="guest-name" required value={draft.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'error-name' : undefined} className={inputClass} />
          {errors.name && <p id="error-name" className="mt-1 text-sm text-danger">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="guest-nationality" className="mb-1 block text-sm font-semibold">{t.profile.nationality}</label>
          <Select id="guest-nationality" value={draft.nationality ?? ''} onChange={(e) => set({ nationality: e.target.value || null })} selectClassName={selectClass}>
            <option value="">{t.common.noData}</option>
            {countries.map((country) => <option key={country.value} value={country.value}>{country.label}</option>)}
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {NUMERIC.map((field) => (
          <div key={field.key}>
            <label htmlFor={`guest-${field.key}`} className="mb-1 block text-sm font-semibold">{t.profile[field.label]}</label>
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
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="guest-position" className="mb-1 block text-sm font-semibold">{t.common.position}</label>
          <Select id="guest-position" value={draft.position ?? ''} onChange={(e) => set({ position: (e.target.value || null) as Position | null })} selectClassName={selectClass}>
            <option value="">{t.common.noData}</option>
            {POSITIONS.map((value) => <option key={value} value={value}>{t.positions[value]}</option>)}
          </Select>
        </div>
      </div>
      <fieldset className="border-t border-line pt-4">
        <legend className="float-left mb-2 w-full text-sm font-semibold">{t.profile.attributes}</legend>
        <div className="clear-both grid grid-cols-2 gap-3 sm:grid-cols-3">
        {RATING_KEYS.map((key) => (
          <div key={key}>
            <label htmlFor={`guest-${key}`} className="mb-1 block text-sm">{t.ratings[key]}</label>
            <Select id={`guest-${key}`} value={draft[key] ?? ''} onChange={(e) => set({ [key]: toNumber(e.target.value) })} selectClassName={selectClass}>
              <option value="">{t.common.noData}</option>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
          </div>
        ))}
        </div>
      </fieldset>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button onClick={onCancel}>{t.common.cancel}</Button>
        {actions.map((action, index) => (
          <Button key={action.label} type="submit" value={index} variant={action.primary ? 'primary' : 'secondary'} disabled={busy}>
            {action.label}
          </Button>
        ))}
      </div>
      {saveError && <p role="alert" className="text-sm text-danger">{saveError}</p>}
    </form>
  )
}

interface PlayerProfileDialogProps {
  player: Player
  /** Guests only exist in the current match and can be saved as players. */
  guest?: boolean
  /** Empty form to add a new registered player (admins only). */
  creating?: boolean
  onClose: () => void
  isAdmin: boolean
  onSaveGuest?: (player: Player) => void
  /** Persists the player in the database (creates it when it is a guest). */
  onSavePlayer: (player: Player) => Promise<void>
}

export function PlayerProfileDialog({ player, guest = false, creating = false, isAdmin, onClose, onSaveGuest, onSavePlayer }: PlayerProfileDialogProps) {
  const { t } = useI18n()
  const ref = useRef<HTMLDialogElement>(null)
  const [editing, setEditing] = useState(false)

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
              <h2 id="titulo-perfil" className="truncate font-display text-xl font-bold">{creating ? t.profile.newPlayer : player.name}</h2>
              <p className="text-sm text-muted">{creating ? t.profile.willBeAdded : guest ? t.profile.guest : t.profile.registered}</p>
            </div>
          </div>
          <button type="button" onClick={close} aria-label={t.profile.closeProfile} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-subtle">
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>
        {creating ? (
          <PlayerForm
            player={player}
            onCancel={close}
            note={t.profile.createNote}
            actions={[{ label: t.profile.addPlayer, primary: true, run: async (next: Player) => { await onSavePlayer(next); close() } }]}
          />
        ) : guest ? (
          <PlayerForm
            player={player}
            onCancel={close}
            note={isAdmin ? t.profile.guestNoteAdmin : t.profile.guestNote}
            actions={[
              ...(isAdmin ? [{ label: t.profile.saveAsPlayer, run: async (next: Player) => { await onSavePlayer(next); close() } }] : []),
              { label: isAdmin ? t.profile.thisMatchOnly : t.profile.saveGuest, primary: true, run: (next: Player) => { onSaveGuest?.(next); close() } },
            ]}
          />
        ) : editing ? (
          <PlayerForm
            player={player}
            onCancel={() => setEditing(false)}
            note={t.profile.editNote}
            actions={[{ label: t.profile.saveChanges, primary: true, run: async (next: Player) => { await onSavePlayer(next); setEditing(false) } }]}
          />
        ) : (
          <>
            <ReadOnlyProfile player={player} />
            {isAdmin && (
              <div className="flex justify-end border-t border-line pt-4">
                <Button onClick={() => setEditing(true)}><Pencil aria-hidden="true" /> {t.profile.edit}</Button>
              </div>
            )}
          </>
        )}
      </div>
    </dialog>
  )
}
