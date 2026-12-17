import { ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Shirt } from 'lucide-react'
import type { Player } from '../domain/types'
import { useI18n } from '../i18n'
import { Flag } from './ui/Flag'

interface TeamCardProps {
  team: 'black' | 'white'
  caption?: string
  players: Player[]
  onOpen: (player: Player) => void
  onMove: (player: Player) => void
}

export function TeamCard({ team, caption, players, onOpen, onMove }: TeamCardProps) {
  const { t } = useI18n()
  const dark = team === 'black'
  const name = dark ? t.common.blackTeam : t.common.whiteTeam
  const other = dark ? t.common.whiteTeam : t.common.blackTeam
  const iconButton = `inline-flex size-11 items-center justify-center rounded-full transition-colors duration-100 ${
    dark ? 'text-zinc-200 hover:bg-charcoal-2 hover:text-white' : 'text-muted hover:bg-subtle hover:text-ink'
  }`

  return (
    <article
      aria-labelledby={`titulo-${team}`}
      className={`flex flex-col gap-3 rounded-2xl p-5 sm:p-6 ${
        dark ? 'on-dark border border-charcoal-2 bg-[#18181b] text-zinc-50' : 'border-2 border-control bg-surface text-ink'
      }`}
    >
      <header className={`flex items-center justify-between gap-2 border-b pb-3 ${dark ? 'border-charcoal-2' : 'border-line'}`}>
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className={`flex size-10 shrink-0 items-center justify-center rounded-full border-2 ${
              dark ? 'border-zinc-50 bg-black text-zinc-50' : 'border-ink bg-white text-ink'
            }`}
          >
            <Shirt className="size-5" fill={dark ? '#000' : '#fff'} />
          </span>
          <div className="min-w-0">
            <h3 id={`titulo-${team}`} className="font-display text-xl leading-[26px] font-bold uppercase">{name}</h3>
            <p className={`truncate text-xs font-medium ${dark ? 'text-zinc-300' : 'text-muted'}`}>
              {caption ?? (dark ? t.teams.darkShirt : t.teams.lightShirt)}
            </p>
          </div>
        </div>
        <span
          aria-label={t.common.playersCount(players.length)}
          className={`rounded-full px-2.5 py-1 font-mono text-sm ${dark ? 'bg-charcoal-2 text-zinc-50' : 'bg-subtle text-ink'}`}
        >
          {players.length}
        </span>
      </header>
      {players.length === 0 ? (
        <p className={`py-3 text-sm ${dark ? 'text-zinc-300' : 'text-muted'}`}>{t.teams.noPlayers}</p>
      ) : (
        <ul aria-label={t.teams.playersOf(name)} className="flex flex-col gap-0.5">
          {players.map((player) => {
            return (
              <li key={player.id} className="flex items-center gap-1 rounded-lg pl-1">
                <button
                  type="button"
                  onClick={() => onOpen(player)}
                  aria-label={t.review.viewProfile(player.name)}
                  className={`flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-2 text-left ${dark ? 'hover:bg-charcoal-2' : 'hover:bg-subtle'}`}
                >
                  <Flag nationality={player.nationality} />
                  <span className="truncate font-semibold">{player.name}</span>
                </button>
                <button
                  id={`move-${player.id}`}
                  type="button"
                  onClick={() => onMove(player)}
                  aria-label={t.teams.move(player.name, other)}
                  title={t.teams.moveTo(other)}
                  className={iconButton}
                >
                  {dark ? <ArrowRight className="hidden size-[18px] md:block" aria-hidden="true" /> : <ArrowLeft className="hidden size-[18px] md:block" aria-hidden="true" />}
                  {dark ? <ArrowDown className="size-[18px] md:hidden" aria-hidden="true" /> : <ArrowUp className="size-[18px] md:hidden" aria-hidden="true" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </article>
  )
}
