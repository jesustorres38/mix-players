import { editDistance, normalizeName } from './normalize'
import type { ParsedEntry, Player, RosterEntry } from './types'

export const MATCH_CAPACITY = 12

function findSuggestions(name: string, database: Player[], taken: Set<string>): Player[] {
  const target = normalizeName(name)
  const firstWord = target.split(' ')[0]
  return database
    .filter((player) => !taken.has(player.id))
    .map((player) => {
      const candidate = normalizeName(player.name)
      const limit = candidate.length >= 5 ? 2 : 1
      const distance = Math.min(editDistance(target, candidate), editDistance(firstWord, candidate))
      return { player, distance, limit }
    })
    .filter(({ distance, limit }) => distance <= limit)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 2)
    .map(({ player }) => player)
}

export function buildRoster(entries: ParsedEntry[], database: Player[]): RosterEntry[] {
  const byName = new Map(database.map((player) => [normalizeName(player.name), player]))
  const seen = new Set<string>()
  const unique = entries.filter((entry) => {
    const key = normalizeName(entry.name)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  const taken = new Set(
    unique.flatMap((entry) => byName.get(normalizeName(entry.name))?.id ?? []),
  )

  let freeSpots = Math.max(0, MATCH_CAPACITY - unique.filter((e) => e.section === 'main').length)

  return unique.map((entry, index) => {
    const player = byName.get(normalizeName(entry.name)) ?? null
    const suggestions = player ? [] : findSuggestions(entry.name, database, taken)
    const promoted = entry.section === 'bench' && freeSpots > 0
    if (promoted) freeSpots--
    return {
      key: `entry-${index}`,
      rawName: entry.name,
      emoji: entry.emoji,
      section: entry.section,
      status: player ? 'registered' : suggestions.length ? 'suggested' : 'unrecognized',
      plays: entry.section === 'main' || promoted,
      player,
      suggestions,
    }
  })
}

export function createGuest(key: string, name: string): Player {
  return {
    id: `guest-${key}`,
    name,
    age: null,
    height: null,
    weight: null,
    position: null,
    nationality: null,
    speed: null,
    strength: null,
    endurance: null,
  }
}

export function activePlayers(roster: RosterEntry[]): Player[] {
  return roster.flatMap((entry) => (entry.plays && entry.player ? [entry.player] : []))
}
