import { describe, expect, it } from 'vitest'
// Frozen copy of the roster, so tests do not change when the backup list is refreshed.
import database from './__fixtures__/players.json'
import { formatWhatsApp } from './formatWhatsApp'
import { generateTeams, MODES, repeatedPairs, splitKey } from './generateTeams'
import { activePlayers, buildRoster, createGuest } from './matchPlayers'
import { parseMessage } from './parseMessage'
import { es } from '../i18n/es'
import { getCountry } from './regions'
import type { Player } from './types'

const db = database as Player[]
const names = (message: string, section?: 'main' | 'bench') =>
  parseMessage(message).entries.filter((e) => !section || e.section === section).map((e) => e.name)
const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

const NOV_11 = `🏀 Wednesday, November 11- 20h 🏀

1 - Jose
2 - Pancho
3 - Néstor
4 - Kiran
5 - Damian
6 - Franck
7 - Konrad
8 - Antonio
9 - Mattia
10 -  Jesus
11 - John
12 - Armin

Bench:
13-`
const NOV_18 = `🏀 Wednesday, November 18th- 20h 🏀

1 - Jose 🌶️
2 - Emanuele 🤌🏻
3 - Nestor 🏀
4 - Pancho 🥑
5 - Damian 🧠
6 - Matías 🍋
7 - Franck 🦞
8 - Juan 🥦
9 - Kiran 🍚
10 -  Konrad 🍔
11 -
12 -

Bench:
13- john 🐙
14- Jesus`
const PARTIAL = `🏀 Wednesday, November 18th- 20h 🏀

1 - Jose 🌶️
2 - Emanuele 🤌🏻
3 - Nestor 🏀
4 - Pancho 🥑
5 - Damian 🧠
6 -
7 -
8 -
9 -
10 -
11 -
12 -

Bench:
13- john
14-`
const INLINE = `🏀 Wednesday November 18th - 20h 🏀
1 - Jose 🌶️ 2 - Emanuele 💪 3 - Nestor 🏀 4 - Pancho 🥑 5 - Damian 🧠 6 - Matías 🍋 7 - Franck 🎉 8 - Juan 🌳 9 - Kiran ❄️ 10 - Konrad 🍔
Bench: 13 - John 🐙 14 - Jesus`

describe('parseMessage', () => {
  it('never reads the date header as a player', () => {
    expect(names(NOV_11)).toHaveLength(12)
    expect(names(NOV_11)[0]).toBe('Jose')
  })
  it('counts empty slots and handles odd spacing', () => {
    const parsed = parseMessage(NOV_18)
    expect(parsed.openSlots).toBe(2)
    expect(names(NOV_18, 'main')).toHaveLength(10)
    expect(names(NOV_18, 'main')[9]).toBe('Konrad')
    expect(names(NOV_18, 'bench')).toEqual(['john', 'Jesus'])
    expect(parsed.entries[0].emoji).toBe('🌶️')
    expect(parsed.entries[1].emoji).toBe('🤌🏻')
  })
  it('reads a partly filled list', () => {
    expect(names(PARTIAL, 'main')).toHaveLength(5)
    expect(names(PARTIAL, 'bench')).toEqual(['john'])
    expect(parseMessage(PARTIAL).openSlots).toBe(7)
  })
  it('reads the single-line format', () => {
    expect(names(INLINE, 'main')).toHaveLength(10)
    expect(names(INLINE, 'bench')).toEqual(['John', 'Jesus'])
  })
  it('reads a fully flattened message', () => {
    const flat = INLINE.replace(/\n/g, ' ')
    expect(names(flat, 'main')).toHaveLength(10)
    expect(names(flat, 'bench')).toEqual(['John', 'Jesus'])
  })
  it('uses the latest version of a reposted list', () => {
    const parsed = parseMessage(`${PARTIAL}\n\n${NOV_18}`)
    expect(parsed.versions).toBe(2)
    expect(parsed.entries).toHaveLength(12)
  })
  it('ignores WhatsApp copy prefixes', () => {
    const text = `[15:27, 18/11/2026] Damian: 🏀 Wednesday, November 18th- 20h 🏀\n1 - Jose\n2 - Pancho`
    expect(names(text)).toEqual(['Jose', 'Pancho'])
  })
  it('ignores a posted teams message', () => {
    expect(names('*⚫ Equipo Negro*\n · Damian 🧠\n · kiran')).toEqual([])
  })
})

describe('buildRoster', () => {
  const roster = (message: string) => buildRoster(parseMessage(message).entries, db)
  it('matches case and accents', () => {
    const entries = roster(NOV_18)
    expect(entries.find((e) => e.rawName === 'Nestor')?.player?.name).toBe('Néstor')
    expect(entries.find((e) => e.rawName === 'john')?.player?.id).toBe('p-john')
  })
  it('suggests instead of merging Mattia with Matías', () => {
    const mattia = roster(NOV_11).find((e) => e.rawName === 'Mattia')!
    expect(mattia.status).toBe('suggested')
    expect(mattia.player).toBeNull()
    expect(mattia.suggestions[0].name).toBe('Matías')
  })
  it('does not suggest a player already on the list', () => {
    const mattia = roster('1 - Matías\n2 - Mattia').find((e) => e.rawName === 'Mattia')!
    expect(mattia.status).toBe('unrecognized')
  })
  it('removes duplicates', () => {
    expect(roster('1 - Jose\n2 - JOSÉ\n3 - Pancho')).toHaveLength(2)
  })
  it('everyone on the list plays, including the bench', () => {
    expect(activePlayers(roster(NOV_18))).toHaveLength(12)
    const full = NOV_11.replace('13-', '13- Juan')
    expect(activePlayers(roster(full)).map((p) => p.name)).toContain('Juan')
  })
})

describe('generateTeams', () => {
  const twelve = db.slice(0, 12)
  it.each(MODES.map((mode) => mode.id))('%s keeps teams even and complete', (mode) => {
    for (const count of [2, 3, 10, 11, 12, 13]) {
      const players = db.slice(0, count)
      const { teams } = generateTeams(players, mode, null, seeded())
      expect(Math.abs(teams.black.length - teams.white.length)).toBeLessThanOrEqual(1)
      expect(new Set([...teams.black, ...teams.white]).size).toBe(count)
    }
  })
  it('handles more than 20 players', () => {
    const many = Array.from({ length: 24 }, (_, i) => ({ ...db[i % 13], id: `x-${i}` }))
    const { teams } = generateTeams(many, 'balanced', null, seeded())
    expect(teams.black).toHaveLength(12)
  })
  it('balanced mode ignores nationality', () => {
    const swapped = twelve.map((p) => ({ ...p, nationality: 'Japan' }))
    const a = generateTeams(twelve, 'balanced', null, seeded(11)).teams
    const b = generateTeams(swapped, 'balanced', null, seeded(11)).teams
    expect(splitKey(a)).toBe(splitKey(b))
  })
  it('balanced mode evens out height better than a poor split', () => {
    const { teams } = generateTeams(twelve, 'balanced', null, seeded())
    const avg = (ids: string[]) =>
      ids.reduce((sum, id) => sum + db.find((p) => p.id === id)!.height!, 0) / ids.length
    expect(Math.abs(avg(teams.black) - avg(teams.white))).toBeLessThan(3)
  })
  it('a player with no data does not distort the balance', () => {
    const guest = createGuest('x', 'Invitado')
    const { teams } = generateTeams([...db.slice(0, 11), guest], 'balanced', null, seeded())
    expect(teams.black).toHaveLength(6)
    expect(teams.white).toHaveLength(6)
  })
  it('regenerate returns a different balanced split', () => {
    // Lineup from December 9, which has several near-optimal balanced splits.
    const dec9 = ['konrad', 'juan', 'emanuele', 'hector', 'jose', 'kiran', 'damian', 'john', 'pancho', 'jesus', 'antonio', 'jm']
      .map((name) => db.find((p) => p.id === `p-${name}`)!)
    const first = generateTeams(dec9, 'balanced', null, seeded()).teams
    const second = generateTeams(dec9, 'balanced', first, seeded(5))
    expect(second.unchanged).toBe(false)
    expect(splitKey(second.teams)).not.toBe(splitKey(first))
  })
  it('counts repeated teammates whatever the colour', () => {
    const last = { black: ['a', 'b', 'c'], white: ['d', 'e', 'f'] }
    expect(repeatedPairs({ black: ['d', 'e', 'f'], white: ['a', 'b', 'c'] }, last)).toBe(6)
    expect(repeatedPairs({ black: ['a', 'd', 'x'], white: ['b', 'e', 'c'] }, last)).toBe(1)
  })
  it('balanced mode avoids repeating the last match teammates', () => {
    const dec9 = ['konrad', 'juan', 'emanuele', 'hector', 'jose', 'kiran', 'damian', 'john', 'pancho', 'jesus', 'antonio', 'jm']
      .map((name) => db.find((p) => p.id === `p-${name}`)!)
    const last = generateTeams(dec9, 'balanced', null, seeded()).teams
    const repeats = (lastMatch: typeof last | null) =>
      [1, 2, 3, 4, 5, 6, 7, 8].reduce((sum, seed) =>
        sum + repeatedPairs(generateTeams(dec9, 'balanced', null, seeded(seed), lastMatch).teams, last), 0)
    expect(repeats(last)).toBeLessThan(repeats(null))
    const withLast = generateTeams(dec9, 'balanced', null, seeded(), last).teams
    expect(splitKey(withLast)).not.toBe(splitKey(last))
  })
  it('tall vs short separates by height and reports a repeat', () => {
    const first = generateTeams(twelve, 'tall-rest')
    const h = (ids: string[]) => ids.map((id) => db.find((p) => p.id === id)!.height!)
    expect(Math.min(...h(first.teams.black))).toBeGreaterThanOrEqual(Math.max(...h(first.teams.white)))
    expect(generateTeams(twelve, 'tall-rest', first.teams).unchanged).toBe(true)
  })
  it('region modes keep sides and count reinforcements', () => {
    const { teams, reinforcements } = generateTeams(twelve, 'europe-latam', null, seeded())
    const region = (id: string) => getCountry(db.find((p) => p.id === id)!.nationality)?.region
    expect(teams.black.filter((id) => region(id) === 'europe')).toHaveLength(6)
    expect(teams.white.filter((id) => region(id) === 'latam')).toHaveLength(4)
    expect(reinforcements).toBeGreaterThanOrEqual(1)
  })
  it('spain vs row puts every Spanish player together', () => {
    const { teams } = generateTeams(twelve, 'spain-row', null, seeded())
    const spanish = twelve.filter((p) => p.nationality === 'Spain').map((p) => p.id)
    expect(teams.black).toEqual(expect.arrayContaining(spanish))
    expect(teams.black).toHaveLength(6)
  })
  it('exposes the seven requested filters in order', () => {
    expect(MODES.map((m) => es.modes[m.id])).toEqual([
      'Equilibrado', 'Random', 'Altos vs Resto', 'Europa vs Latam',
      'Europa vs RoW', 'Latam vs RoW', 'España vs RoW',
    ])
  })
})

describe('formatWhatsApp', () => {
  it('matches the format used in the group', () => {
    expect(
      formatWhatsApp([{ name: 'Damian', emoji: '🧠' }], [{ name: 'Jesus', emoji: '' }]),
    ).toBe('*⚫ Equipo Negro*\n · Damian 🧠\n\n*⚪ Equipo Blanco*\n · Jesus')
  })
})
