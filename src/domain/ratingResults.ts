import type { Position } from './types'

export const RATING_KEYS = ['speed', 'strength', 'endurance', 'shooting', 'rebounding'] as const
export type RatingKey = (typeof RATING_KEYS)[number]

/** One anonymous ballot about one player. Missing values mean "No sé". */
export type Rating = { ratedPlayerId: string; position: Position | null } & Record<RatingKey, number | null>

export interface PlayerRatingResult {
  playerId: string
  /** Ballots that rated this player in at least one aspect. */
  votes: number
  averages: Record<RatingKey, number | null>
  /** Most voted position; null when nobody chose one or there is a tie. */
  position: Position | null
}

/** Rounds an average to the 1–10 scale stored in player profiles. */
export const toRatingValue = (average: number | null) =>
  average === null ? null : Math.min(10, Math.max(1, Math.round(average)))

export function aggregateRatings(ratings: Rating[]): Map<string, PlayerRatingResult> {
  const groups = new Map<string, Rating[]>()
  for (const rating of ratings) {
    groups.set(rating.ratedPlayerId, [...(groups.get(rating.ratedPlayerId) ?? []), rating])
  }

  const results = new Map<string, PlayerRatingResult>()
  for (const [playerId, rows] of groups) {
    const averages = Object.fromEntries(
      RATING_KEYS.map((key) => {
        const values = rows.flatMap((row) => row[key] ?? [])
        return [key, values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length]
      }),
    ) as Record<RatingKey, number | null>

    const counts = new Map<Position, number>()
    for (const row of rows) if (row.position) counts.set(row.position, (counts.get(row.position) ?? 0) + 1)
    const ranked = [...counts].sort((a, b) => b[1] - a[1])
    const position = ranked.length > 0 && (ranked.length === 1 || ranked[0][1] > ranked[1][1]) ? ranked[0][0] : null

    results.set(playerId, { playerId, votes: rows.length, averages, position })
  }
  return results
}
