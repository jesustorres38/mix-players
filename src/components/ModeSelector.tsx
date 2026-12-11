import { Shuffle } from 'lucide-react'
import { MODES } from '../domain/generateTeams'
import type { ModeId } from '../domain/types'
import { Button } from './ui/Button'
import { Select } from './ui/Select'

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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-col">
          <label htmlFor="modo" className="mb-1 text-sm font-semibold">Modo</label>
          <Select
            id="modo"
            value={mode}
            onChange={(event) => onChange(event.target.value as ModeId)}
            className="w-full sm:w-60"
            selectClassName="min-h-12 text-base"
          >
            {MODES.map((option) => <option key={option.id} value={option.id}>{option.title}</option>)}
          </Select>
        </div>
        <Button variant="accent" onClick={onGenerate} className="min-h-12 w-full px-8 text-base sm:w-auto">
          <Shuffle aria-hidden="true" /> Generar equipos
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-3 empty:hidden">
        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
        {!error && outdated && (
          <p role="status" className="text-sm font-medium text-on-warn">La lista cambió. Vuelve a generar los equipos.</p>
        )}
      </div>
    </div>
  )
}
