import { describe, expect, it } from 'vitest'
import type { MatchLineupEntry, MatchRecord } from './matchRecord'
import { pairStats, playerStats, statsSummary } from './stats'

let nextId = 1
const entry = (name: string, team: 'black' | 'white', playerId: string | null = `p-${name}`): MatchLineupEntry =>
  ({ id: nextId++, playerId, name, team })

function match(playedOn: string, score: [number, number] | null, black: string[], white: string[], mvp?: string): MatchRecord {
  const lineup = [...black.map((n) => entry(n, 'black')), ...white.map((n) => entry(n, 'white'))]
  return {
    id: playedOn,
    playedOn,
    mode: 'balanced',
    blackScore: score?.[0] ?? null,
    whiteScore: score?.[1] ?? null,
    mvpId: lineup.find((e) => e.name === mvp)?.id ?? null,
    lineup,
  }
}

const history = [
  match('2026-12-02', [40, 30], ['Ana', 'Bea'], ['Carl', 'Dan'], 'Ana'),
  match('2026-12-09', [25, 25], ['Ana', 'Carl'], ['Bea', 'Dan']),
  match('2026-12-16', null, ['Ana', 'Bea'], ['Carl', 'Dan']),
  match('2026-12-23', [20, 35], ['Ana', 'Bea'], ['Carl', 'Dan'], 'Dan'),
]

describe('playerStats', () => {
  const byName = Object.fromEntries(playerStats(history).map((s) => [s.name, s]))

  it('counts played, won, lost and drawn; matches without score only count as played', () => {
    expect(byName.Ana).toMatchObject({ played: 4, won: 1, lost: 1, drawn: 1, mvps: 1, lastPlayed: '2026-12-23' })
    expect(byName.Dan).toMatchObject({ played: 4, won: 1, lost: 1, drawn: 1, mvps: 1 })
    expect(byName.Ana.winRate).toBeCloseTo(1 / 3)
  })

  it('has null win rate with no decided matches and groups guests by name', () => {
    const guests = [match('2026-12-02', null, ['Eve'], ['Fay']), match('2026-12-09', null, ['Eve'], ['Fay'])]
    for (const m of guests) for (const e of m.lineup) e.playerId = null
    const stats = playerStats(guests)
    expect(stats).toHaveLength(2)
    expect(stats[0]).toMatchObject({ played: 2, winRate: null })
  })

  it('treats 0–0 as a match without result', () => {
    const [stat] = playerStats([match('2026-12-02', [0, 0], ['Ana'], ['Bea'])])
    expect(stat).toMatchObject({ played: 1, won: 0, lost: 0, drawn: 0, winRate: null })
    expect(statsSummary([match('2026-12-02', [0, 0], ['Ana'], ['Bea'])]).withResult).toBe(0)
  })
})

describe('pairStats', () => {
  it('counts teammates and their record', () => {
    const [top] = pairStats(history)
    expect(top.names.sort()).toEqual(['Ana', 'Bea'])
    expect(top).toMatchObject({ together: 3, won: 1, lost: 1 })
  })
})

describe('statsSummary', () => {
  it('summarises dates, averages and the biggest margin', () => {
    expect(statsSummary(history)).toEqual({
      matches: 4,
      withResult: 3,
      firstDate: '2026-12-02',
      lastDate: '2026-12-23',
      avgPoints: (70 + 50 + 55) / 6,
      biggestWin: { playedOn: '2026-12-23', black: 20, white: 35 },
    })
    expect(statsSummary([])).toMatchObject({ matches: 0, avgPoints: null, biggestWin: null })
  })
})
