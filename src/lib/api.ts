import fallbackPlayers from '../data/players.json'
import type { Rating } from '../domain/ratingResults'
import type { ModeId, Player, Teams } from '../domain/types'
import type { MatchRecord } from '../domain/matchRecord'
import { queryMatches } from './matchQuery'
import { supabase } from './supabase'

const PLAYER_COLUMNS = 'id, name, height, weight, position, nationality, attack, defense, rebounding, endurance'

export type { MatchLineupEntry, MatchRecord } from '../domain/matchRecord'

function fail(error: { message: string } | null): asserts error is null {
  if (error) throw new Error(error.message)
}

function client() {
  if (!supabase) throw new Error('Supabase no está configurado.')
  return supabase
}

/** Local copy of the roster, used when Supabase is not configured or unreachable. */
export const localPlayers = fallbackPlayers as Player[]

export async function fetchPlayers(): Promise<Player[]> {
  if (!supabase) return localPlayers
  const { data, error } = await supabase.from('players').select(PLAYER_COLUMNS).order('name')
  fail(error)
  return data as Player[]
}

/** Creates a player (guests get a fresh id) or updates an existing one. */
export async function savePlayer(player: Player, isNew: boolean): Promise<Player> {
  const { id, ...fields } = player
  const query = isNew
    ? client().from('players').insert(fields)
    : client().from('players').update(fields).eq('id', id)
  const { data, error } = await query.select(PLAYER_COLUMNS).single()
  if (error?.code === '23505') throw new Error(`Ya existe un jugador llamado «${player.name}».`)
  fail(error)
  return data as Player
}

export async function saveMatch(mode: ModeId, teams: Teams, players: Map<string, Player>) {
  const lineup = (['black', 'white'] as const).flatMap((team) =>
    teams[team].flatMap((id) => {
      const player = players.get(id)
      if (!player) return []
      return [{ player_id: id.startsWith('guest-') ? null : id, name: player.name, team }]
    }),
  )
  const { data, error } = await client().rpc('save_match', { p_mode: mode, p_lineup: lineup })
  fail(error)
  return data as string
}

export async function fetchMatches(): Promise<MatchRecord[]> {
  if (!supabase) return []
  return queryMatches(supabase)
}

export interface MatchResult {
  playedOn: string
  blackScore: number | null
  whiteScore: number | null
  mvpId: number | null
}

export async function updateResult(id: string, { playedOn, blackScore, whiteScore, mvpId }: MatchResult) {
  const { error } = await client()
    .from('matches')
    .update({ played_on: playedOn, black_score: blackScore, white_score: whiteScore, mvp_id: mvpId })
    .eq('id', id)
  fail(error)
}

export async function deleteMatch(id: string) {
  const { error } = await client().from('matches').delete().eq('id', id)
  fail(error)
}

// ---- Votación de fin de temporada ----

export interface RatingForm {
  roundName: string
  closesAt: string
  raterName: string
  status: 'open' | 'submitted' | 'closed'
  players: Array<Pick<Player, 'id' | 'name' | 'nationality'>>
}

export interface RatingRound {
  id: string
  name: string
  closesAt: string
}

export interface RatingInvite {
  token: string
  playerId: string
  submitted: boolean
}

/** Public: anyone with the token can read their form. */
export async function fetchRatingForm(token: string): Promise<RatingForm> {
  const { data, error } = await client().rpc('get_rating_form', { p_token: token })
  fail(error)
  return data as RatingForm
}

/** Public: stores the ballots of a token, only once. */
export async function submitRatings(token: string, ratings: Rating[]) {
  const payload = ratings.map(({ ratedPlayerId, ...values }) => ({ player_id: ratedPlayerId, ...values }))
  const { error } = await client().rpc('submit_ratings', { p_token: token, p_ratings: payload })
  fail(error)
}

export async function createRatingRound(name: string, closesAt: Date): Promise<string> {
  const { data, error } = await client().rpc('create_rating_round', { p_name: name, p_closes_at: closesAt.toISOString() })
  fail(error)
  return data as string
}

export async function fetchRatingRounds(): Promise<RatingRound[]> {
  const { data, error } = await client().from('rating_rounds').select('id, name, closes_at').order('created_at', { ascending: false })
  fail(error)
  return data.map((row) => ({ id: row.id, name: row.name, closesAt: row.closes_at }))
}

export async function fetchRatingInvites(roundId: string): Promise<RatingInvite[]> {
  const { data, error } = await client().from('rating_invites').select('token, player_id, submitted').eq('round_id', roundId)
  fail(error)
  return data.map((row) => ({ token: row.token, playerId: row.player_id, submitted: row.submitted }))
}

export async function fetchRatings(roundId: string): Promise<Rating[]> {
  const { data, error } = await client()
    .from('ratings')
    .select('rated_player_id, attack, defense, rebounding, endurance, position')
    .eq('round_id', roundId)
  fail(error)
  return data.map(({ rated_player_id, ...values }) => ({ ratedPlayerId: rated_player_id, ...values }) as Rating)
}

export async function closeRatingRound(id: string) {
  const { error } = await client().from('rating_rounds').update({ closes_at: new Date().toISOString() }).eq('id', id)
  fail(error)
}

export async function deleteRatingRound(id: string) {
  const { error } = await client().from('rating_rounds').delete().eq('id', id)
  fail(error)
}

// ---- Preguntas sobre estadísticas (solo admin) ----

export type AskErrorCode = 'unauthorized' | 'not_configured' | 'rate_limited' | 'refused' | 'generic'

export class AskError extends Error {
  constructor(public code: AskErrorCode) {
    super(code)
  }
}

/** Sends the question to the Netlify function, which checks the admin session and asks Claude. */
export async function askStats(question: string, lang: string): Promise<string> {
  const { data } = await client().auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new AskError('unauthorized')
  let response: Response
  try {
    response = await fetch('/.netlify/functions/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ question, lang }),
    })
  } catch {
    throw new AskError('generic')
  }
  const body = (await response.json().catch(() => null)) as { answer?: string; error?: string } | null
  if (response.ok && body?.answer) return body.answer
  const code = body?.error
  if (response.status === 401 || response.status === 403) throw new AskError('unauthorized')
  if (code === 'not_configured' || code === 'rate_limited' || code === 'refused') throw new AskError(code)
  throw new AskError('generic')
}
