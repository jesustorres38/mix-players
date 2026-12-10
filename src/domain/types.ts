export type Position =
  | 'Point Guard'
  | 'Shooting Guard'
  | 'Small Forward'
  | 'Power Forward'
  | 'Center'

export interface Player {
  id: string
  name: string
  height: number | null
  weight: number | null
  position: Position | null
  nationality: string | null
  speed: number | null
  strength: number | null
  endurance: number | null
  shooting: number | null
  rebounding: number | null
}

export type Section = 'main' | 'bench'

export interface ParsedEntry {
  number: number
  name: string
  emoji: string
  section: Section
}

export interface ParsedMessage {
  entries: ParsedEntry[]
  openSlots: number
  versions: number
}

export type EntryStatus = 'registered' | 'suggested' | 'unrecognized' | 'guest'

export interface RosterEntry {
  key: string
  rawName: string
  emoji: string
  section: Section
  status: EntryStatus
  player: Player | null
  suggestions: Player[]
}

export type ModeId =
  | 'balanced'
  | 'random'
  | 'tall-rest'
  | 'europe-latam'
  | 'europe-row'
  | 'latam-row'
  | 'spain-row'

export interface Teams {
  black: string[]
  white: string[]
}
