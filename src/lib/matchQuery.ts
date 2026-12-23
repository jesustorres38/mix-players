import type { SupabaseClient } from '@supabase/supabase-js'
import type { MatchRecord } from '../domain/matchRecord'
import type { ModeId } from '../domain/types'

// No import.meta.env here: the Netlify function shares this module with the browser.

/** The whole history, newest first. */
export async function queryMatches(client: SupabaseClient): Promise<MatchRecord[]> {
  const { data, error } = await client
    .from('matches')
    .select('id, played_on, mode, black_score, white_score, mvp_id, match_players!match_players_match_id_fkey (id, player_id, name, team)')
    .order('played_on', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data.map((row) => ({
    id: row.id,
    playedOn: row.played_on,
    mode: row.mode as ModeId,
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
