import { describe, expect, it } from 'vitest'
import { kanjiMeaningCardKey } from '../card-key.ts'

describe('kanjiMeaningCardKey', () => {
  it('identifies the meaning card of a kanji', () => {
    expect(kanjiMeaningCardKey('言')).toBe('kanji:言:meaning')
  })
})
