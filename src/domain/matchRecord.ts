import type { ModeId } from './types'

export interface MatchLineupEntry {
  id: number
  playerId: string | null
  name: string
  team: 'black' | 'white'
}

export interface MatchRecord {
  id: string
  playedOn: string
  mode: ModeId
  blackScore: number | null
  whiteScore: number | null
  mvpId: number | null
  lineup: MatchLineupEntry[]
}
