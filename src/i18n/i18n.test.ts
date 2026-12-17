import { describe, expect, it } from 'vitest'
import { MESSAGES } from '.'

type Tree = { [key: string]: unknown }

/** Every leaf path, with its value, e.g. ["teams.title", "Equipos del miércoles"]. */
function leaves(tree: Tree, prefix = ''): Array<[string, unknown]> {
  return Object.entries(tree).flatMap(([key, value]) =>
    value && typeof value === 'object' ? leaves(value as Tree, `${prefix}${key}.`) : [[`${prefix}${key}`, value]],
  )
}

const spanish = leaves(MESSAGES.es)

describe('translations', () => {
  it.each(Object.keys(MESSAGES))('%s has exactly the Spanish keys', (lang) => {
    const keys = leaves(MESSAGES[lang as keyof typeof MESSAGES]).map(([key]) => key)
    expect(keys.sort()).toEqual(spanish.map(([key]) => key).sort())
  })

  it.each(Object.keys(MESSAGES))('%s has no empty texts', (lang) => {
    for (const [key, value] of leaves(MESSAGES[lang as keyof typeof MESSAGES])) {
      const texts = typeof value === 'function'
        ? [0, 1, 2].map((n) => (value as (...args: unknown[]) => string)(n, 'x', n, n))
        : [value]
      for (const text of texts) expect(typeof text === 'string' && text.trim().length > 0, key).toBe(true)
    }
  })
})
