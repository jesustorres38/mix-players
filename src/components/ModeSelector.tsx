import { Check, Shuffle } from 'lucide-react'
import { MODES } from '../domain/generateTeams'
import type { ModeId } from '../domain/types'
import { Button } from './ui/Button'

interface ModeSelectorProps {
  mode: ModeId
  error: string | null
  outdated: boolean
  onChange: (mode: ModeId) => void
  onGenerate: () => void
}

export function ModeSelector({ mode, error, outdated, onChange, onGenerate }: ModeSelectorProps) {
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h2 id="titulo-generar" className="font-display text-2xl leading-[30px] font-bold tracking-tight">Generar equipos</h2>
        <p className="mt-1 text-muted">Elige cómo quieres repartir a los jugadores.</p>
      </header>
      <fieldset>
        <legend className="sr-only">Modo de generación de equipos</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {MODES.map((option) => {
            const selected = option.id === mode
            return (
              <label
                key={option.id}
                className={`relative flex min-h-24 flex-col gap-1 rounded-xl p-4 pr-11 transition-colors duration-100 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
                  selected
                    ? 'border-2 border-accent bg-accent-soft text-on-accent-soft'
                    : 'border border-line bg-surface hover:border-control hover:bg-subtle/50'
                }`}
              >
                <input
                  type="radio"
                  name="modo"
                  value={option.id}
                  checked={selected}
                  onChange={() => onChange(option.id)}
                  className="sr-only"
                />
                <span className="font-semibold">{option.title}</span>
                <span className={`text-sm ${selected ? '' : 'text-muted'}`}>{option.description}</span>
                <span
                  aria-hidden="true"
                  className={`absolute top-4 right-4 flex size-5 items-center justify-center rounded-full ${
                    selected ? 'bg-accent text-white' : 'border-2 border-control'
                  }`}
                >
                  {selected && <Check className="size-3.5" strokeWidth={3} />}
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="accent" onClick={onGenerate} className="min-h-12 w-full px-8 text-base sm:w-auto">
          <Shuffle aria-hidden="true" /> Generar equipos
        </Button>
        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
        {!error && outdated && (
          <p role="status" className="text-sm font-medium text-on-warn">La lista cambió. Vuelve a generar los equipos.</p>
        )}
      </div>
    </div>
  )
}
