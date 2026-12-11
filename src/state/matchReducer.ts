import { createGuest } from '../domain/matchPlayers'
import type { ModeId, Player, RosterEntry, Teams } from '../domain/types'

export interface MatchState {
  message: string
  identified: boolean
  roster: RosterEntry[]
  openSlots: number
  mode: ModeId
  teams: Teams | null
  generatedMode: ModeId | null
  reinforcements: number
  teamsOutdated: boolean
}

export const initialState: MatchState = {
  message: '',
  identified: false,
  roster: [],
  openSlots: 0,
  mode: 'balanced',
  teams: null,
  generatedMode: null,
  reinforcements: 0,
  teamsOutdated: false,
}

export type MatchAction =
  | { type: 'setMessage'; message: string }
  | { type: 'identify'; roster: RosterEntry[]; openSlots: number }
  | { type: 'clear' }
  | { type: 'setMode'; mode: ModeId }
  | { type: 'confirmSuggestion'; key: string; player: Player }
  | { type: 'addGuest'; key: string }
  | { type: 'updateGuest'; key: string; player: Player }
  | { type: 'savePlayer'; key: string; player: Player }
  /** A registered player was edited elsewhere: refresh every entry that uses it. */
  | { type: 'refreshPlayer'; player: Player }
  | { type: 'setTeams'; teams: Teams; mode: ModeId; reinforcements: number }
  | { type: 'move'; id: string }

const rosterChanged = (state: MatchState, roster: RosterEntry[]): MatchState => ({
  ...state,
  roster,
  teams: null,
  teamsOutdated: state.teams !== null,
})

const updateEntry = (
  roster: RosterEntry[],
  key: string,
  change: (entry: RosterEntry) => RosterEntry,
) => roster.map((entry) => (entry.key === key ? change(entry) : entry))

export function matchReducer(state: MatchState, action: MatchAction): MatchState {
  switch (action.type) {
    case 'setMessage':
      return { ...state, message: action.message }
    case 'identify':
      return {
        ...state,
        identified: true,
        roster: action.roster,
        openSlots: action.openSlots,
        teams: null,
        teamsOutdated: false,
      }
    case 'clear':
      return { ...initialState, mode: state.mode }
    case 'setMode':
      return { ...state, mode: action.mode }
    case 'confirmSuggestion':
      if (state.roster.some((entry) => entry.player?.id === action.player.id)) return state
      return rosterChanged(
        state,
        updateEntry(state.roster, action.key, (entry) => ({
          ...entry,
          status: 'registered',
          player: action.player,
          suggestions: [],
        })),
      )
    case 'addGuest':
      return rosterChanged(
        state,
        updateEntry(state.roster, action.key, (entry) => ({
          ...entry,
          status: 'guest',
          player: createGuest(entry.key, entry.rawName),
          suggestions: [],
        })),
      )
    case 'updateGuest':
      // Team lists hold ids, so an edited guest stays in place.
      return {
        ...state,
        roster: updateEntry(state.roster, action.key, (entry) => ({ ...entry, player: action.player })),
      }
    case 'savePlayer': {
      // A stored guest gets a new id: swap it in the team lists so nobody moves.
      const previous = state.roster.find((entry) => entry.key === action.key)?.player?.id
      const swap = (ids: string[]) => ids.map((id) => (id === previous ? action.player.id : id))
      return {
        ...state,
        roster: updateEntry(state.roster, action.key, (entry) => ({ ...entry, status: 'registered', player: action.player })),
        teams: state.teams && { black: swap(state.teams.black), white: swap(state.teams.white) },
      }
    }
    case 'refreshPlayer':
      return {
        ...state,
        roster: state.roster.map((entry) => (entry.player?.id === action.player.id ? { ...entry, player: action.player } : entry)),
      }
    case 'setTeams':
      return {
        ...state,
        teams: action.teams,
        generatedMode: action.mode,
        reinforcements: action.reinforcements,
        teamsOutdated: false,
      }
    case 'move': {
      if (!state.teams) return state
      const { black, white } = state.teams
      const teams = black.includes(action.id)
        ? { black: black.filter((id) => id !== action.id), white: [...white, action.id] }
        : { black: [...black, action.id], white: white.filter((id) => id !== action.id) }
      return { ...state, teams }
    }
  }
}
