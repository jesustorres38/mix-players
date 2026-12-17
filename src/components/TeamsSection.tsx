import { Check, Copy, RefreshCw, Save } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { formatWhatsApp } from '../domain/formatWhatsApp'
import { MODES, repeatedPairs } from '../domain/generateTeams'
import type { ModeId, Player, RosterEntry, Teams } from '../domain/types'
import { Button } from './ui/Button'
import { TeamCard } from './TeamCard'
import { copyText } from '../lib/clipboard'
import { useI18n } from '../i18n'

interface TeamsSectionProps {
  teams: Teams
  roster: RosterEntry[]
  mode: ModeId
  reinforcements: number
  notice: string | null
  /** Most recent match in the history, to tell how many teammates repeat. */
  lastMatch?: { playedOn: string; teams: Teams } | null
  focusToken: number
  onRegenerate: () => void
  onOpen: (player: Player) => void
  onMove: (id: string) => void
  /** Only passed for admins: stores the match in the history. */
  onSave?: () => Promise<void>
}

export function TeamsSection({
  teams, roster, mode, reinforcements, notice, lastMatch, focusToken,
  onRegenerate, onOpen, onMove, onSave,
}: TeamsSectionProps) {
  const { t, locale, errorMessage } = useI18n()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const pendingFocus = useRef<string | null>(null)
  const [message, setMessage] = useState('')
  const [copyState, setCopyState] = useState<'idle' | 'done' | 'error'>('idle')

  const entries = new Map(roster.flatMap((entry) => (entry.player ? [[entry.player.id, entry] as const] : [])))
  const resolve = (ids: string[]) => ids.flatMap((id) => entries.get(id)?.player ?? [])
  const black = resolve(teams.black)
  const white = resolve(teams.white)
  const info = MODES.find((item) => item.id === mode)!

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

  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'done' | 'error'>('idle')

  useEffect(() => { setCopyState('idle'); setSaveState('idle') }, [teams])

  const handleSave = async () => {
    if (!onSave) return
    setSaveState('saving')
    try {
      await onSave()
      setSaveState('done')
      setMessage(t.teams.savedMessage)
    } catch (err) {
      setSaveState('error')
      setMessage(t.teams.saveFailed(errorMessage(err)))
    }
  }

  const handleMove = (player: Player) => {
    const target = teams.black.includes(player.id) ? t.common.whiteTeam : t.common.blackTeam
    pendingFocus.current = `move-${player.id}`
    setMessage(t.teams.moved(player.name, target))
    onMove(player.id)
  }

  const handleCopy = async () => {
    const line = (player: Player) => ({ name: player.name, emoji: entries.get(player.id)?.emoji ?? '' })
    const copied = await copyText(formatWhatsApp(black.map(line), white.map(line)))
    setCopyState(copied ? 'done' : 'error')
    setMessage(copied ? t.teams.copiedMessage : t.teams.copyFailed)
  }

  const uneven = Math.abs(black.length - white.length) > 1
  const notes = [
    reinforcements > 0 && info.sides ? t.teams.reinforcements(reinforcements) : null,
    uneven ? t.teams.uneven : null,
    lastMatch
      ? t.teams.repeatedPairs(
          repeatedPairs(teams, lastMatch.teams),
          new Date(`${lastMatch.playedOn}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short' }),
        )
      : null,
  ].filter(Boolean)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 ref={headingRef} tabIndex={-1} id="titulo-equipos" className="scroll-mt-4 font-display text-2xl leading-[30px] font-bold tracking-tight">
            {t.teams.title}
          </h2>
          <p className="mt-1 text-muted">{t.teams.mode(t.modes[info.id])}</p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button onClick={onRegenerate} className="grow sm:grow-0">
            <RefreshCw aria-hidden="true" /> {t.teams.regenerate}
          </Button>
          {onSave && (
            <Button onClick={handleSave} disabled={saveState === 'saving' || saveState === 'done'} className="grow sm:grow-0">
              {saveState === 'done' ? <Check aria-hidden="true" /> : <Save aria-hidden="true" />}
              {saveState === 'done' ? t.teams.saved : saveState === 'saving' ? t.teams.saving : t.teams.save}
            </Button>
          )}
          <Button variant="primary" onClick={handleCopy} className="grow sm:grow-0">
            {copyState === 'done' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copyState === 'done' ? t.teams.copied : t.teams.copy}
          </Button>
        </div>
      </div>

      {notes.map((note) => <p key={note} className="text-sm text-muted">{note}</p>)}
      {notice && <p aria-hidden="true" className="text-sm font-medium text-on-warn">{notice}</p>}

      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 md:gap-6">
        <TeamCard team="black" caption={info.sides && t.sides[info.sides[0]]} players={black} onOpen={onOpen} onMove={handleMove} />
        <TeamCard team="white" caption={info.sides && t.sides[info.sides[1]]} players={white} onOpen={onOpen} onMove={handleMove} />
      </div>

      <p role="status" aria-live="polite" className={copyState === 'error' || saveState === 'error' ? 'text-sm font-medium text-danger' : copyState === 'done' || saveState === 'done' ? 'text-sm font-medium text-on-ok' : 'sr-only'}>
        {notice ?? message}
      </p>
    </div>
  )
}
