import { describe, expect, it } from 'vitest'
import { kanjiMeaningCardKey, wordJpFrCardKey } from '../card-key.ts'

describe('kanjiMeaningCardKey', () => {
  it('identifies the meaning card of a kanji', () => {
    expect(kanjiMeaningCardKey('言')).toBe('kanji:言:meaning')
  })
})

describe('wordJpFrCardKey', () => {
  it('identifies the Japanese to French card of a word by its rank', () => {
    expect(wordJpFrCardKey(25)).toBe('word:25:jp_fr')
  })
})
