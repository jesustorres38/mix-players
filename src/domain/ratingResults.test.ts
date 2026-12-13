import { describe, expect, it } from 'vitest'
import { aggregateRatings, toRatingValue, type Rating } from './ratingResults'

const ballot = (ratedPlayerId: string, values: Partial<Rating> = {}): Rating => ({
  ratedPlayerId,
  speed: null,
  strength: null,
  endurance: null,
  shooting: null,
  rebounding: null,
  position: null,
  ...values,
})

describe('aggregateRatings', () => {
  it('averages each aspect per player and counts ballots', () => {
    const results = aggregateRatings([
      ballot('p-a', { speed: 6, shooting: 8 }),
      ballot('p-a', { speed: 9 }),
      ballot('p-b', { strength: 4 }),
    ])
    expect(results.get('p-a')).toMatchObject({ votes: 2, averages: { speed: 7.5, shooting: 8, strength: null } })
    expect(results.get('p-b')?.votes).toBe(1)
  })

  it('ignores "No sé" answers in the average', () => {
    const results = aggregateRatings([ballot('p-a', { speed: 4 }), ballot('p-a', { speed: null, rebounding: 7 })])
    expect(results.get('p-a')?.averages.speed).toBe(4)
    expect(results.get('p-a')?.averages.rebounding).toBe(7)
  })

  it('picks the most voted position and none on a tie', () => {
    const clear = aggregateRatings([
      ballot('p-a', { position: 'Center' }),
      ballot('p-a', { position: 'Center' }),
      ballot('p-a', { position: 'Power Forward' }),
      ballot('p-a'),
    ])
    expect(clear.get('p-a')?.position).toBe('Center')
    const tie = aggregateRatings([ballot('p-a', { position: 'Center' }), ballot('p-a', { position: 'Point Guard' })])
    expect(tie.get('p-a')?.position).toBeNull()
  })
})

describe('toRatingValue', () => {
  it('rounds to the 1–10 scale', () => {
    expect(toRatingValue(7.5)).toBe(8)
    expect(toRatingValue(7.49)).toBe(7)
    expect(toRatingValue(null)).toBeNull()
    expect(toRatingValue(0.2)).toBe(1)
  })
})
