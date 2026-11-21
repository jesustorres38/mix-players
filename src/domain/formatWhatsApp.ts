export interface TeamLine {
  name: string
  emoji: string
}

const formatLine = ({ name, emoji }: TeamLine) => ` · ${name}${emoji ? ` ${emoji}` : ''}`

export function formatWhatsApp(black: TeamLine[], white: TeamLine[]): string {
  return [
    '*⚫ Equipo Negro*',
    ...black.map(formatLine),
    '',
    '*⚪ Equipo Blanco*',
    ...white.map(formatLine),
  ].join('\n')
}
