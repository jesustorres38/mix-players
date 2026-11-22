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
    <div className="flex flex-col gap-3">
      <h2 id="titulo-generar" className="font-display text-2xl leading-[30px] font-bold tracking-tight">Generar equipos</h2>
      <fieldset>
        <legend className="sr-only">Modo de generación de equipos</legend>
        <div className="flex flex-wrap gap-1.5">
          {MODES.map((option) => {
            const selected = option.id === mode
            return (
              <label
                key={option.id}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors duration-100 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
                  selected
                    ? 'border-accent bg-accent-soft text-on-accent-soft'
                    : 'border-line bg-surface hover:border-control hover:bg-subtle'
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
                {selected && <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />}
                {option.title}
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
