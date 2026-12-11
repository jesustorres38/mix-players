import fallbackPlayers from '../data/players.json'
import type { ModeId, Player, Teams } from '../domain/types'
import { supabase } from './supabase'

const PLAYER_COLUMNS = 'id, name, height, weight, position, nationality, speed, strength, endurance, shooting, rebounding'

export interface MatchLineupEntry {
  id: number
  playerId: string | null
  name: string
  team: 'black' | 'white'
}

export interface MatchRecord {
  id: string
  playedOn: string
  /** 'manual': teams picked by hand, imported from the WhatsApp chat. */
  mode: ModeId | 'manual'
  blackScore: number | null
  whiteScore: number | null
  mvpId: number | null
  lineup: MatchLineupEntry[]
}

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

export async function fetchMatches(limit = 20): Promise<MatchRecord[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('matches')
    .select('id, played_on, mode, black_score, white_score, mvp_id, match_players!match_players_match_id_fkey (id, player_id, name, team)')
    .order('played_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit)
  fail(error)
  return data.map((row) => ({
    id: row.id,
    playedOn: row.played_on,
    mode: row.mode as MatchRecord['mode'],
    blackScore: row.black_score,
    whiteScore: row.white_score,
    mvpId: row.mvp_id,
    lineup: row.match_players.map((entry) => ({
      id: entry.id,
      playerId: entry.player_id,
      name: entry.name,
      team: entry.team as 'black' | 'white',
    })),
  }))
}

export interface MatchResult {
  blackScore: number | null
  whiteScore: number | null
  mvpId: number | null
}

export async function updateResult(id: string, { blackScore, whiteScore, mvpId }: MatchResult) {
  const { error } = await client()
    .from('matches')
    .update({ black_score: blackScore, white_score: whiteScore, mvp_id: mvpId })
    .eq('id', id)
  fail(error)
}

export async function deleteMatch(id: string) {
  const { error } = await client().from('matches').delete().eq('id', id)
  fail(error)
}
