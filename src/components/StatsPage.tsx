import { ArrowDown, MessageCircleQuestion } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { pairStats, playerStats, statsSummary, type PlayerStat } from '../domain/stats'
import { AskError, askStats, type MatchRecord } from '../lib/api'
import { useI18n } from '../i18n'
import { Button } from './ui/Button'

type SortKey = 'played' | 'won' | 'lost' | 'drawn' | 'winRate' | 'mvps'
const COLUMNS: SortKey[] = ['played', 'won', 'lost', 'drawn', 'winRate', 'mvps']

interface StatsPageProps {
  matches: MatchRecord[]
  isAdmin: boolean
}

export function StatsPage({ matches, isAdmin }: StatsPageProps) {
  const { t, locale } = useI18n()
  const [sortKey, setSortKey] = useState<SortKey>('won')
  const players = useMemo(() => playerStats(matches), [matches])
  const pairs = useMemo(() => pairStats(matches, 3).slice(0, 10), [matches])
  const summary = useMemo(() => statsSummary(matches), [matches])

  const sorted = useMemo(() => {
    const value = (stat: PlayerStat) => (sortKey === 'winRate' ? (stat.winRate ?? -1) : stat[sortKey])
    return [...players].sort((a, b) => value(b) - value(a) || b.played - a.played || a.name.localeCompare(b.name, locale))
  }, [players, sortKey, locale])

  const formatDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 })
  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const long: Record<SortKey, string> = {
    played: t.stats.playedLong, won: t.stats.wonLong, lost: t.stats.lostLong,
    drawn: t.stats.drawnLong, winRate: t.stats.winRateLong, mvps: t.stats.mvps,
  }
  const short: Record<SortKey, string> = {
    played: t.stats.played, won: t.stats.won, lost: t.stats.lost,
    drawn: t.stats.drawn, winRate: t.stats.winRate, mvps: t.stats.mvps,
  }

  return (
    <section aria-labelledby="titulo-estadisticas" className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 id="titulo-estadisticas" className="font-display text-2xl leading-[30px] font-bold tracking-tight">{t.stats.title}</h2>
        {summary.matches > 0 && (
          <p className="text-sm text-muted">
            {t.stats.summary(summary.matches, summary.withResult)}
            {summary.avgPoints !== null && ` · ${t.stats.avgPoints(decimal.format(summary.avgPoints))}`}
            {summary.biggestWin && ` · ${t.stats.biggestWin(formatDate(summary.biggestWin.playedOn), `${summary.biggestWin.black}–${summary.biggestWin.white}`)}`}
          </p>
        )}
      </div>

      {isAdmin && <AskBox />}

      {players.length === 0 ? (
        <p className="text-muted">{t.stats.empty}</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full text-sm">
            <thead className="bg-subtle text-left">
              <tr>
                <th scope="col" className="px-3 py-2">{t.stats.player}</th>
                {COLUMNS.map((key) => (
                  <th key={key} scope="col" aria-sort={sortKey === key ? 'descending' : undefined} className="px-1 py-1 text-right">
                    <button
                      type="button"
                      onClick={() => setSortKey(key)}
                      title={long[key]}
                      aria-label={t.stats.sortBy(long[key])}
                      className={`inline-flex min-h-9 items-center gap-1 rounded-md px-2 font-semibold whitespace-nowrap hover:bg-surface ${sortKey === key ? 'text-ink' : 'text-muted'}`}
                    >
                      {short[key]}
                      {sortKey === key && <ArrowDown className="size-3.5" aria-hidden="true" />}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((stat) => (
                <tr key={stat.playerId ?? `guest:${stat.name}`} className="border-t border-line">
                  <th scope="row" className="px-3 py-2 text-left font-semibold whitespace-nowrap">{stat.name}</th>
                  <td className="px-3 py-2 text-right font-mono">{stat.played}</td>
                  <td className="px-3 py-2 text-right font-mono">{stat.won}</td>
                  <td className="px-3 py-2 text-right font-mono">{stat.lost}</td>
                  <td className="px-3 py-2 text-right font-mono">{stat.drawn}</td>
                  <td className="px-3 py-2 text-right font-mono">{stat.winRate === null ? '–' : percent.format(stat.winRate)}</td>
                  <td className="px-3 py-2 text-right font-mono">{stat.mvps}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pairs.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-display text-lg font-bold">{t.stats.pairsTitle}</h3>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {pairs.map((pair) => (
              <li key={pair.names.join('|')} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{pair.names.join(' + ')}</span>
                  <span className="block text-sm text-muted">{t.stats.together(pair.together)}</span>
                </span>
                <span className="shrink-0 font-mono text-sm">{t.stats.record(pair.won, pair.lost)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function AskBox() {
  const { t, lang } = useI18n()
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)

  const ask = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || asking) return
    setAsking(true)
    setError(null)
    setAnswer(null)
    try {
      setAnswer(await askStats(trimmed, lang))
    } catch (err) {
      setError(t.stats.askErrors[err instanceof AskError ? err.code : 'generic'])
    } finally {
      setAsking(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void ask(question)
  }

  return (
    <form onSubmit={submit} aria-labelledby="titulo-preguntar" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div>
        <h3 id="titulo-preguntar" className="font-display text-lg font-bold">{t.stats.askTitle}</h3>
        <p id="ayuda-preguntar" className="text-sm text-muted">{t.stats.askHelp}</p>
      </div>
      <label htmlFor="pregunta" className="sr-only">{t.stats.askLabel}</label>
      <textarea
        id="pregunta"
        rows={2}
        maxLength={500}
        value={question}
        onChange={(event) => setQuestion(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            void ask(question)
          }
        }}
        placeholder={t.stats.askPlaceholder}
        aria-describedby="ayuda-preguntar"
        className="block w-full resize-y rounded-xl border border-control bg-canvas px-4 py-3 text-base leading-6 placeholder:text-muted/80 focus:bg-surface"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" variant="primary" disabled={asking || !question.trim()} className="disabled:opacity-60">
          <MessageCircleQuestion aria-hidden="true" /> {asking ? t.stats.asking : t.stats.ask}
        </Button>
        <span className="sr-only">{t.stats.examples}</span>
        {t.stats.exampleQuestions.map((example) => (
          <button
            key={example}
            type="button"
            disabled={asking}
            onClick={() => { setQuestion(example); void ask(example) }}
            className="min-h-9 rounded-full border border-line px-3 py-1 text-sm text-muted hover:bg-subtle hover:text-ink disabled:opacity-60"
          >
            {example}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
        {answer && (
          <div className="rounded-xl bg-subtle px-4 py-3">
            <p className="sr-only">{t.stats.answer}</p>
            <p className="text-base leading-6 whitespace-pre-wrap">{answer}</p>
          </div>
        )}
      </div>
    </form>
  )
}
