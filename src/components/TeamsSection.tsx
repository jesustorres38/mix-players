import { ArrowLeftRight, Check, Copy, RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { formatWhatsApp } from '../domain/formatWhatsApp'
import { MODES } from '../domain/generateTeams'
import type { ModeId, Player, RosterEntry, Teams } from '../domain/types'
import { Button } from './ui/Button'
import { TeamCard } from './TeamCard'

interface TeamsSectionProps {
  teams: Teams
  roster: RosterEntry[]
  mode: ModeId
  reinforcements: number
  swapId: string | null
  notice: string | null
  focusToken: number
  onRegenerate: () => void
  onOpen: (player: Player) => void
  onPickSwap: (id: string) => void
  onCancelSwap: () => void
  onMove: (id: string) => void
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const copied = document.execCommand('copy')
    area.remove()
    return copied
  }
}

export function TeamsSection({
  teams, roster, mode, reinforcements, swapId, notice, focusToken,
  onRegenerate, onOpen, onPickSwap, onCancelSwap, onMove,
}: TeamsSectionProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const pendingFocus = useRef<string | null>(null)
  const [message, setMessage] = useState('')
  const [copyState, setCopyState] = useState<'idle' | 'done' | 'error'>('idle')

  const entries = new Map(roster.flatMap((entry) => (entry.player ? [[entry.player.id, entry] as const] : [])))
  const resolve = (ids: string[]) => ids.flatMap((id) => entries.get(id)?.player ?? [])
  const black = resolve(teams.black)
  const white = resolve(teams.white)
  const info = MODES.find((item) => item.id === mode)!
  const swapPlayer = swapId ? entries.get(swapId)?.player ?? null : null
  const swapTarget = swapId && teams.black.includes(swapId) ? 'Team Blanco' : 'Team Negro'

  useEffect(() => {
    if (focusToken === 0) return
    headingRef.current?.focus({ preventScroll: true })
    headingRef.current?.scrollIntoView({ block: 'start' })
  }, [focusToken])

  useEffect(() => {
    if (!pendingFocus.current) return
    document.getElementById(pendingFocus.current)?.focus()
    pendingFocus.current = null
  })

  useEffect(() => setCopyState('idle'), [teams])

  const handleSwap = (player: Player) => {
    pendingFocus.current = `swap-${player.id}`
    if (swapPlayer && swapId !== player.id && teams.black.includes(swapId!) !== teams.black.includes(player.id)) {
      setMessage(`${swapPlayer.name} y ${player.name} intercambiados.`)
    } else if (swapId === player.id) {
      setMessage('Intercambio cancelado.')
    } else {
      setMessage('')
    }
    onPickSwap(player.id)
  }

  const handleMove = (player: Player) => {
    const target = teams.black.includes(player.id) ? 'Team Blanco' : 'Team Negro'
    pendingFocus.current = `move-${player.id}`
    setMessage(`${player.name} pasa a ${target}.`)
    onMove(player.id)
  }

  const handleCopy = async () => {
    const line = (player: Player) => ({ name: player.name, emoji: entries.get(player.id)?.emoji ?? '' })
    const copied = await copyText(formatWhatsApp(black.map(line), white.map(line)))
    setCopyState(copied ? 'done' : 'error')
    setMessage(copied ? 'Equipos copiados. Ya puedes pegarlos en WhatsApp.' : 'No se pudieron copiar los equipos. Inténtalo de nuevo.')
  }

  const uneven = Math.abs(black.length - white.length) > 1
  const notes = [
    reinforcements > 0 && info.sides
      ? `${reinforcements === 1 ? '1 jugador completa' : `${reinforcements} jugadores completan`} un equipo fuera de su grupo para que queden parejos.`
      : null,
    uneven ? 'Los equipos tienen distinto número de jugadores.' : null,
  ].filter(Boolean)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 ref={headingRef} tabIndex={-1} id="titulo-equipos" className="scroll-mt-4 font-display text-2xl leading-[30px] font-bold tracking-tight">
            Equipos del miércoles
          </h2>
          <p className="mt-1 text-muted">Modo: {info.title}</p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button onClick={onRegenerate} className="grow sm:grow-0">
            <RefreshCw aria-hidden="true" /> Regenerar
          </Button>
          <Button variant="primary" onClick={handleCopy} className="grow sm:grow-0">
            {copyState === 'done' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copyState === 'done' ? 'Copiados' : 'Copiar equipos'}
          </Button>
        </div>
      </div>

      {swapPlayer && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent bg-accent-soft px-4 py-2 text-on-accent-soft">
          <p className="flex items-center gap-2 text-sm">
            <ArrowLeftRight className="size-4 shrink-0" aria-hidden="true" />
            Elige un jugador de {swapTarget} para intercambiarlo por {swapPlayer.name}.
          </p>
          <button
            type="button"
            onClick={() => { pendingFocus.current = `swap-${swapPlayer.id}`; setMessage('Intercambio cancelado.'); onCancelSwap() }}
            className="min-h-11 rounded-md px-2 text-sm font-semibold underline"
          >
            Cancelar intercambio
          </button>
        </div>
      )}

      {notes.map((note) => <p key={note} className="text-sm text-muted">{note}</p>)}
      {notice && <p aria-hidden="true" className="text-sm font-medium text-on-warn">{notice}</p>}

      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 md:gap-6">
        <TeamCard team="black" caption={info.sides?.[0]} players={black} swapId={swapId} swapActive={!!swapId} onOpen={onOpen} onSwap={handleSwap} onMove={handleMove} />
        <TeamCard team="white" caption={info.sides?.[1]} players={white} swapId={swapId} swapActive={!!swapId} onOpen={onOpen} onSwap={handleSwap} onMove={handleMove} />
      </div>

      <p role="status" aria-live="polite" className={copyState === 'error' ? 'text-sm font-medium text-danger' : copyState === 'done' ? 'text-sm font-medium text-on-ok' : 'sr-only'}>
        {notice ?? message}
      </p>
    </div>
  )
}
