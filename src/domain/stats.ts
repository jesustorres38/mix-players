import type { MatchRecord } from './matchRecord'

export interface PlayerStat {
  /** Registered player id, or null for guests (grouped by name). */
  playerId: string | null
  name: string
  played: number
  won: number
  lost: number
  drawn: number
  /** Share of decided matches (won + lost + drawn) that were won, 0–1; null without results. */
  winRate: number | null
  mvps: number
  lastPlayed: string
}

export interface PairStat {
  names: [string, string]
  /** Matches played on the same team. */
  together: number
  won: number
  lost: number
}

export interface StatsSummary {
  matches: number
  withResult: number
  firstDate: string | null
  lastDate: string | null
  avgPoints: number | null
  biggestWin: { playedOn: string; black: number; white: number } | null
}

type Outcome = 'won' | 'lost' | 'drawn' | null

/**
 * A basketball game never ends 0–0: that is a match saved with only the MVP
 * (the score fields default to 0), so it counts as having no result.
 */
export function hasResult(match: MatchRecord): boolean {
  const { blackScore: black, whiteScore: white } = match
  return black !== null && white !== null && (black > 0 || white > 0)
}

function outcome(match: MatchRecord, team: 'black' | 'white'): Outcome {
  if (!hasResult(match)) return null
  const { blackScore: black, whiteScore: white } = match as { blackScore: number; whiteScore: number }
  if (black === white) return 'drawn'
  return (black > white) === (team === 'black') ? 'won' : 'lost'
}

/** Guests have no id, so they are told apart by name. */
function keyOf(entry: { playerId: string | null; name: string }) {
  return entry.playerId ?? `guest:${entry.name.toLocaleLowerCase()}`
}

/** Per-player record, sorted by wins, then win rate, then matches played. */
export function playerStats(matches: MatchRecord[]): PlayerStat[] {
  const stats = new Map<string, PlayerStat>()
  for (const match of matches) {
    for (const entry of match.lineup) {
      const key = keyOf(entry)
      let stat = stats.get(key)
      if (!stat) {
        stat = { playerId: entry.playerId, name: entry.name, played: 0, won: 0, lost: 0, drawn: 0, winRate: null, mvps: 0, lastPlayed: match.playedOn }
        stats.set(key, stat)
      }
      stat.played++
      const result = outcome(match, entry.team)
      if (result) stat[result]++
      if (match.mvpId === entry.id) stat.mvps++
      if (match.playedOn > stat.lastPlayed) {
        stat.lastPlayed = match.playedOn
        stat.name = entry.name
      }
    }
  }
  return [...stats.values()]
    .map((stat) => {
      const decided = stat.won + stat.lost + stat.drawn
      return { ...stat, winRate: decided ? stat.won / decided : null }
    })
    .sort((a, b) => b.won - a.won || (b.winRate ?? -1) - (a.winRate ?? -1) || b.played - a.played || a.name.localeCompare(b.name))
}

/** Teammate pairs that played together at least `minTogether` times, most frequent first. */
export function pairStats(matches: MatchRecord[], minTogether = 2): PairStat[] {
  const pairs = new Map<string, PairStat>()
  for (const match of matches) {
    for (const team of ['black', 'white'] as const) {
      const members = match.lineup.filter((entry) => entry.team === team)
      const result = outcome(match, team)
      for (let i = 0; i < members.length; i++) {
        for (let j = i + 1; j < members.length; j++) {
          const [a, b] = [members[i], members[j]].sort((x, y) => keyOf(x).localeCompare(keyOf(y)))
          const key = `${keyOf(a)}|${keyOf(b)}`
          let pair = pairs.get(key)
          if (!pair) {
            pair = { names: [a.name, b.name], together: 0, won: 0, lost: 0 }
            pairs.set(key, pair)
          }
          pair.together++
          if (result === 'won') pair.won++
          if (result === 'lost') pair.lost++
        }
      }
    }
  }
  return [...pairs.values()]
    .filter((pair) => pair.together >= minTogether)
    .sort((a, b) => b.together - a.together || b.won - a.won)
}

export function statsSummary(matches: MatchRecord[]): StatsSummary {
  const dates = matches.map((match) => match.playedOn).sort()
  const scored = matches.filter(hasResult)
  const biggest = scored.reduce<MatchRecord | null>((best, match) => {
    const margin = Math.abs(match.blackScore! - match.whiteScore!)
    return !best || margin > Math.abs(best.blackScore! - best.whiteScore!) ? match : best
  }, null)
  return {
    matches: matches.length,
    withResult: scored.length,
    firstDate: dates[0] ?? null,
    lastDate: dates.at(-1) ?? null,
    avgPoints: scored.length ? scored.reduce((sum, match) => sum + match.blackScore! + match.whiteScore!, 0) / (scored.length * 2) : null,
    biggestWin: biggest ? { playedOn: biggest.playedOn, black: biggest.blackScore!, white: biggest.whiteScore! } : null,
  }
}
