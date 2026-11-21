import { EMOJI_PATTERN } from './normalize'
import type { ParsedEntry, ParsedMessage, Section } from './types'

const CHAT_PREFIX =
  /^\s*(?:\[[^\]]*\d{1,2}[:.]\d{2}[^\]]*\]\s*[^:]{1,60}:\s*|\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4},?\s+\d{1,2}[:.]\d{2}(?:\s?[ap]\.?m\.?)?\s+-\s+[^:]{1,60}:\s*)/i
const BENCH_LABEL = /^[^\p{L}\d]*(?:bench|banquillo|suplentes?|reservas?)\b\s*:?\s*/iu
// A separator followed by a time ("11- 20h", "11 - 20:00") belongs to a date header.
const ITEM_MARKER = /(?<![\p{L}\d])(\d{1,2})\s*[-–—.:)](?!\s*\d{1,2}(?:\s*h\b|[:.]\d{2}))\s*/gu
const STARTS_WITH_ITEM = /^\d{1,2}\s*[-–—.:)](?!\s*\d{1,2}(?:\s*h\b|[:.]\d{2}))/
const FIRST_ITEM = /(?<![\p{L}\d])1\s*[-–—.:)](?!\s*\d{1,2}(?:\s*h\b|[:.]\d{2}))/u

interface Slot {
  number: number
  name: string
  emoji: string
  section: Section
}

function cleanItem(text: string): { name: string; emoji: string } {
  const emoji = (text.match(EMOJI_PATTERN) ?? []).join('')
  const name = text
    .replace(EMOJI_PATTERN, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^[^\p{L}]+|[^\p{L}\p{M}\d]+$/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  return /\p{L}/u.test(name) ? { name, emoji } : { name: '', emoji: '' }
}

function readItems(line: string): Array<{ number: number; text: string }> {
  const markers = [...line.matchAll(ITEM_MARKER)]
  return markers.map((marker, index) => {
    const start = marker.index + marker[0].length
    const end = markers[index + 1]?.index ?? line.length
    return { number: Number(marker[1]), text: line.slice(start, end) }
  })
}

export function parseMessage(message: string): ParsedMessage {
  const versions: Slot[][] = []
  let current: Slot[] = []
  let section: Section = 'main'

  for (const rawLine of message.split(/\r?\n/)) {
    let line = rawLine.replace(CHAT_PREFIX, '').replace(/[*_~`‎‏]/g, '').trim()
    if (!line) continue

    const benchLabel = line.match(BENCH_LABEL)
    if (benchLabel) {
      section = 'bench'
      line = line.slice(benchLabel[0].length).trim()
      if (!line) continue
    }

    if (!STARTS_WITH_ITEM.test(line)) {
      // Header text can share a line with a flattened list, so resume at item 1.
      const first = line.search(FIRST_ITEM)
      if (first === -1) continue
      line = line.slice(first)
    }

    // A flattened message can carry the bench label mid-line.
    const parts = line.split(/\b(?=(?:bench|banquillo|suplentes?|reservas?)\b\s*:)/i)
    for (const part of parts) {
      let segment = part
      const midLabel = segment.match(BENCH_LABEL)
      if (midLabel) {
        section = 'bench'
        segment = segment.slice(midLabel[0].length)
      }
      for (const item of readItems(segment)) {
        if (item.number === 1 && current.length > 0) {
          versions.push(current)
          current = []
          section = 'main'
        }
        current.push({ number: item.number, section, ...cleanItem(item.text) })
      }
    }
  }
  if (current.length > 0) versions.push(current)

  const latest = versions.at(-1) ?? []
  const entries: ParsedEntry[] = latest.filter((slot) => slot.name)
  return {
    entries,
    openSlots: latest.filter((slot) => !slot.name && slot.section === 'main').length,
    versions: versions.length,
  }
}
