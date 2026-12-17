import { getCountry, type Country } from './regions'
import type { ModeId, Player, Position, Teams } from './types'

export interface ModeInfo {
  id: ModeId
  title: string
  sides?: [string, string]
}

export const MODES: ModeInfo[] = [
  { id: 'balanced', title: 'Equilibrado' },
  { id: 'random', title: 'Random' },
  { id: 'tall-rest', title: 'Altos vs Resto', sides: ['Altos', 'Resto'] },
  { id: 'europe-latam', title: 'Europa vs Latam', sides: ['Europa', 'Latam'] },
  { id: 'europe-row', title: 'Europa vs RoW', sides: ['Europa', 'RoW'] },
  { id: 'latam-row', title: 'Latam vs RoW', sides: ['Latam', 'RoW'] },
  { id: 'spain-row', title: 'España vs RoW', sides: ['España', 'RoW'] },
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

/** Height and weight count twice as much as the game ratings. */
const WEIGHTED_ATTRIBUTES = [
  ['height', 2],
  ['weight', 2],
  ['attack', 1],
  ['defense', 1],
  ['rebounding', 1],
  ['endurance', 1],
] as const
const ATTRIBUTES = WEIGHTED_ATTRIBUTES.map(([attribute]) => attribute)
// Normalized so that the weights average 1 and each attribute keeps the scale of NEAR_BEST.
const WEIGHTS = (() => {
  const total = WEIGHTED_ATTRIBUTES.reduce((sum, [, weight]) => sum + weight, 0)
  return WEIGHTED_ATTRIBUTES.map(([, weight]) => (weight * WEIGHTED_ATTRIBUTES.length) / total)
})()
const POSITION_GROUP: Record<Position, number> = {
  'Point Guard': 0,
  'Shooting Guard': 0,
  'Small Forward': 1,
  'Power Forward': 1,
  Center: 2,
}
const POSITION_WEIGHT = 0.05
// Splits this close to the best one count as equally balanced (about 0.05 standard deviations per attribute).
// With every rating filled in, a tighter margin leaves a single option and nothing to vary.
const NEAR_BEST = 0.3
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
    const black = new Array<number>(ATTRIBUTES.length).fill(0)
    const white = new Array<number>(ATTRIBUTES.length).fill(0)
    const positions = [0, 0, 0]
    let blackSize = 0
    for (let i = 0; i < vectors.length; i++) {
      const side = inBlack[i] ? black : white
      if (inBlack[i]) blackSize++
      if (groups[i] >= 0) positions[groups[i]] += inBlack[i] ? 1 : -1
      for (let a = 0; a < ATTRIBUTES.length; a++) side[a] += vectors[i][a]
    }
    // Compare per-player averages so that an odd group is not penalized for its extra player.
    const whiteSize = vectors.length - blackSize
    let cost = 0
    for (let a = 0; a < ATTRIBUTES.length; a++) cost += WEIGHTS[a] * Math.abs(black[a] / blackSize - white[a] / whiteSize)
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

/** Pairs of players who are teammates in `teams` and were also teammates in `last`, whatever the colour. */
export function repeatedPairs(teams: Teams, last: Teams): number {
  const lastSide = new Map<string, number>()
  last.black.forEach((id) => lastSide.set(id, 0))
  last.white.forEach((id) => lastSide.set(id, 1))
  let count = 0
  for (const team of [teams.black, teams.white]) {
    const sides = team.flatMap((id) => lastSide.get(id) ?? [])
    const first = sides.filter((side) => side === 0).length
    const second = sides.length - first
    count += (first * (first - 1)) / 2 + (second * (second - 1)) / 2
  }
  return count
}

function pickSplit(
  players: Player[],
  objective: Objective,
  previous: Teams | null,
  rng: Rng,
  lastMatch: Teams | null = null,
): Teams {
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
  let fresh = options.filter((teams) => splitKey(teams) !== previousKey)
  if (lastMatch && fresh.length > 0) {
    // Balance comes first: among near-best splits, prefer those repeating the fewest teammates.
    const repeats = fresh.map((teams) => repeatedPairs(teams, lastMatch))
    const fewest = Math.min(...repeats)
    fresh = fresh.filter((_, index) => repeats[index] <= fewest + 1)
  }
  fresh = fresh.slice(0, 8)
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

type Side = 'black' | 'white' | null

const versusRest = (isHome: (country: Country) => boolean) => (country: Country | null): Side =>
  country === null ? null : isHome(country) ? 'black' : 'white'

const REGION_SIDES: Partial<Record<ModeId, (country: Country | null) => Side>> = {
  'europe-latam': (country) =>
    country?.region === 'europe' ? 'black' : country?.region === 'latam' ? 'white' : null,
  'europe-row': versusRest((country) => country.region === 'europe'),
  'latam-row': versusRest((country) => country.region === 'latam'),
  'spain-row': versusRest((country) => country.value === 'Spain'),
}

export function generateTeams(
  players: Player[],
  mode: ModeId,
  previous: Teams | null = null,
  rng: Rng = Math.random,
  lastMatch: Teams | null = null,
): GenerationResult {
  if (players.length < 2) throw new Error('Se necesitan al menos 2 jugadores')
  const previousKey = previous ? splitKey(previous) : null
  let teams: Teams
  let reinforcements = 0

  const regionSide = REGION_SIDES[mode]
  if (regionSide) {
    const sides = players.map((player) => regionSide(getCountry(player.nationality)))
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
  } else if (mode === 'tall-rest') {
    teams = splitByHeight(players)
  } else if (mode === 'random') {
    teams = randomSplit(players, rng)
    for (let attempt = 0; attempt < 12 && previousKey === splitKey(teams); attempt++) {
      teams = randomSplit(players, rng)
    }
  } else {
    teams = pickSplit(players, balanceObjective(players), previous, rng, lastMatch)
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
