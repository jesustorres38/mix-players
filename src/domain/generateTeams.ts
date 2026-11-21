import { getCountry, type Region } from './regions'
import type { ModeId, Player, Position, Teams } from './types'

export interface ModeInfo {
  id: ModeId
  title: string
  description: string
  sides?: [string, string]
}

export const MODES: ModeInfo[] = [
  { id: 'balanced', title: 'Equilibrados', description: 'Reparte físico, altura y posiciones lo más parejo posible.' },
  { id: 'tall-short', title: 'Altos vs Bajos', description: 'Los más altos contra los más bajos.', sides: ['Altos', 'Bajos'] },
  { id: 'europe-row', title: 'Europeos vs Resto del mundo', description: 'Jugadores europeos contra el resto.', sides: ['Europa', 'Resto del mundo'] },
  { id: 'latam-row', title: 'Latinoamericanos vs Resto del mundo', description: 'Jugadores latinoamericanos contra el resto.', sides: ['Latinoamérica', 'Resto del mundo'] },
  { id: 'latam-europe', title: 'Latinoamérica vs Europa', description: 'El clásico entre los dos continentes.', sides: ['Latinoamérica', 'Europa'] },
  { id: 'random', title: 'Random', description: 'Dos equipos completamente al azar.' },
]

export interface GenerationResult {
  teams: Teams
  /** Players placed outside their side so that teams stay even. */
  reinforcements: number
  /** True when regenerating could not produce a different split. */
  unchanged: boolean
}

type Rng = () => number
type Objective = (inBlack: boolean[]) => number
interface Candidate { inBlack: boolean[]; cost: number }

const ATTRIBUTES = ['height', 'weight', 'speed', 'strength', 'endurance'] as const
const POSITION_GROUP: Record<Position, number> = {
  'Point Guard': 0,
  'Shooting Guard': 0,
  'Small Forward': 1,
  'Power Forward': 1,
  Center: 2,
}
const POSITION_WEIGHT = 0.05
const NEAR_BEST = 0.08
const MISPLACED_WEIGHT = 1000
const EXHAUSTIVE_LIMIT = 20

/** Standardized attributes. A missing value becomes 0, the group average. */
function toVectors(players: Player[]): number[][] {
  const stats = ATTRIBUTES.map((attribute) => {
    const values = players.flatMap((player) => player[attribute] ?? [])
    if (values.length === 0) return { mean: 0, deviation: 0 }
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length
    const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length
    return { mean, deviation: Math.sqrt(variance) }
  })
  return players.map((player) =>
    ATTRIBUTES.map((attribute, index) => {
      const value = player[attribute]
      const { mean, deviation } = stats[index]
      return value === null || deviation === 0 ? 0 : (value - mean) / deviation
    }),
  )
}

function balanceObjective(players: Player[]): Objective {
  const vectors = toVectors(players)
  const groups = players.map((player) => (player.position ? POSITION_GROUP[player.position] : -1))
  return (inBlack) => {
    const black = [0, 0, 0, 0, 0]
    const white = [0, 0, 0, 0, 0]
    const positions = [0, 0, 0]
    let blackSize = 0
    for (let i = 0; i < vectors.length; i++) {
      const side = inBlack[i] ? black : white
      if (inBlack[i]) blackSize++
      if (groups[i] >= 0) positions[groups[i]] += inBlack[i] ? 1 : -1
      for (let a = 0; a < 5; a++) side[a] += vectors[i][a]
    }
    // Compare per-player averages so that an odd group is not penalized for its extra player.
    const whiteSize = vectors.length - blackSize
    let cost = 0
    for (let a = 0; a < 5; a++) cost += Math.abs(black[a] / blackSize - white[a] / whiteSize)
    return cost + POSITION_WEIGHT * (Math.abs(positions[0]) + Math.abs(positions[1]) + Math.abs(positions[2]))
  }
}

function teamSizes(count: number): number[] {
  const half = Math.floor(count / 2)
  return count % 2 === 0 ? [half] : [half, half + 1]
}

function shuffled<T>(items: T[], rng: Rng): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

function enumerateSplits(count: number, objective: Objective): Candidate[] {
  let candidates: Candidate[] = []
  let best = Infinity
  const inBlack = new Array<boolean>(count).fill(false)
  const visit = (index: number, remaining: number) => {
    if (remaining === 0) {
      const cost = objective(inBlack)
      if (cost <= best + NEAR_BEST) {
        best = Math.min(best, cost)
        candidates.push({ inBlack: [...inBlack], cost })
        if (candidates.length > 2000) {
          candidates = candidates.sort((a, b) => a.cost - b.cost).slice(0, 200)
        }
      }
      return
    }
    if (count - index < remaining) return
    inBlack[index] = true
    visit(index + 1, remaining - 1)
    inBlack[index] = false
    visit(index + 1, remaining)
  }
  for (const size of teamSizes(count)) visit(0, size)
  return candidates
}

function localSearch(count: number, objective: Objective, rng: Rng): Candidate[] {
  const candidates: Candidate[] = []
  const sizes = teamSizes(count)
  for (let restart = 0; restart < 40; restart++) {
    const size = sizes[restart % sizes.length]
    const order = shuffled([...Array(count).keys()], rng)
    const inBlack = new Array<boolean>(count).fill(false)
    order.slice(0, size).forEach((index) => (inBlack[index] = true))
    let cost = objective(inBlack)
    let improved = true
    while (improved) {
      improved = false
      for (let a = 0; a < count; a++) {
        for (let b = 0; b < count; b++) {
          if (!inBlack[a] || inBlack[b]) continue
          inBlack[a] = false
          inBlack[b] = true
          const next = objective(inBlack)
          if (next < cost - 1e-9) {
            cost = next
            improved = true
          } else {
            inBlack[a] = true
            inBlack[b] = false
          }
        }
      }
    }
    candidates.push({ inBlack, cost })
  }
  return candidates
}

export function splitKey(teams: Teams): string {
  const black = [...teams.black].sort()
  const white = [...teams.white].sort()
  const [first, second] = (black[0] ?? '') < (white[0] ?? '') ? [black, white] : [white, black]
  return `${first.join(',')}|${second.join(',')}`
}

function toTeams(players: Player[], inBlack: boolean[]): Teams {
  return {
    black: players.filter((_, index) => inBlack[index]).map((player) => player.id),
    white: players.filter((_, index) => !inBlack[index]).map((player) => player.id),
  }
}

function pickSplit(players: Player[], objective: Objective, previous: Teams | null, rng: Rng): Teams {
  const candidates =
    players.length <= EXHAUSTIVE_LIMIT
      ? enumerateSplits(players.length, objective)
      : localSearch(players.length, objective, rng)
  const best = Math.min(...candidates.map((candidate) => candidate.cost))
  const previousKey = previous ? splitKey(previous) : null
  const seen = new Set<string>()
  const options: Teams[] = []
  for (const candidate of candidates
    .filter(({ cost }) => cost <= best + NEAR_BEST)
    .sort((a, b) => a.cost - b.cost)) {
    const teams = toTeams(players, candidate.inBlack)
    const key = splitKey(teams)
    if (seen.has(key)) continue
    seen.add(key)
    options.push(teams)
  }
  const fresh = options.filter((teams) => splitKey(teams) !== previousKey).slice(0, 8)
  if (fresh.length === 0) return options[0]
  return fresh[Math.floor(rng() * fresh.length)]
}

function splitByHeight(players: Player[]): Teams {
  const known = players
    .filter((player) => player.height !== null)
    .sort((a, b) => b.height! - a.height! || a.id.localeCompare(b.id))
  const unknown = players.filter((player) => player.height === null)
  const objective = balanceObjective(players)
  const options = teamSizes(players.length).map((size) => {
    const tallKnown = Math.min(size, Math.ceil((known.length * size) / players.length))
    const black = [...known.slice(0, tallKnown), ...unknown.slice(0, size - tallKnown)]
    const ids = new Set(black.map((player) => player.id))
    return { inBlack: players.map((player) => ids.has(player.id)) }
  })
  const best = options.reduce((a, b) => (objective(b.inBlack) < objective(a.inBlack) ? b : a))
  return toTeams(players, best.inBlack)
}

const REGION_SIDES: Partial<Record<ModeId, (region: Region | null) => 'black' | 'white' | null>> = {
  'europe-row': (region) => (region === null ? null : region === 'europe' ? 'black' : 'white'),
  'latam-row': (region) => (region === null ? null : region === 'latam' ? 'black' : 'white'),
  'latam-europe': (region) => (region === 'latam' ? 'black' : region === 'europe' ? 'white' : null),
}

export function generateTeams(
  players: Player[],
  mode: ModeId,
  previous: Teams | null = null,
  rng: Rng = Math.random,
): GenerationResult {
  if (players.length < 2) throw new Error('Se necesitan al menos 2 jugadores')
  const previousKey = previous ? splitKey(previous) : null
  let teams: Teams
  let reinforcements = 0

  const regionSide = REGION_SIDES[mode]
  if (regionSide) {
    const sides = players.map((player) => regionSide(getCountry(player.nationality)?.region ?? null))
    const balance = balanceObjective(players)
    const objective: Objective = (inBlack) => {
      let misplaced = 0
      for (let i = 0; i < sides.length; i++) {
        if ((sides[i] === 'black' && !inBlack[i]) || (sides[i] === 'white' && inBlack[i])) misplaced++
      }
      return misplaced * MISPLACED_WEIGHT + balance(inBlack)
    }
    teams = pickSplit(players, objective, previous, rng)
    const black = new Set(teams.black)
    reinforcements = players.filter((player, index) =>
      sides[index] === null || (sides[index] === 'black') !== black.has(player.id),
    ).length
  } else if (mode === 'tall-short') {
    teams = splitByHeight(players)
  } else if (mode === 'random') {
    teams = randomSplit(players, rng)
    for (let attempt = 0; attempt < 12 && previousKey === splitKey(teams); attempt++) {
      teams = randomSplit(players, rng)
    }
  } else {
    teams = pickSplit(players, balanceObjective(players), previous, rng)
    if (rng() < 0.5 && teams.black.length === teams.white.length) {
      teams = { black: teams.white, white: teams.black }
    }
  }

  return { teams, reinforcements, unchanged: previousKey === splitKey(teams) }
}

function randomSplit(players: Player[], rng: Rng): Teams {
  const ids = shuffled(players, rng).map((player) => player.id)
  const sizes = teamSizes(ids.length)
  const size = sizes[Math.floor(rng() * sizes.length)]
  return { black: ids.slice(0, size), white: ids.slice(size) }
}
