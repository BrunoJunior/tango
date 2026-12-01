import { describe, expect, it } from 'vitest'
import {
  isCardKey,
  kanjiMeaningCardKey,
  wordFrJpCardKey,
  wordJpFrCardKey,
  wordReadingCardKey,
} from '../card-key.ts'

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

describe('wordFrJpCardKey', () => {
  it('identifies the French to Japanese card of a word by its rank', () => {
    expect(wordFrJpCardKey(25)).toBe('word:25:fr_jp')
  })
})

describe('wordReadingCardKey', () => {
  it('identifies the reading card of a word by its rank', () => {
    expect(wordReadingCardKey(25)).toBe('word:25:reading')
  })
})

describe('isCardKey', () => {
  it.each([
    'kanji:言:meaning',
    'kanji:𠮟:meaning',
    'word:25:jp_fr',
    'word:1:fr_jp',
    'word:25:reading',
  ])('accepts %s', (key) => {
    expect(isCardKey(key)).toBe(true)
  })

  it.each([
    'kanji:言語:meaning',
    'kanji:a:meaning',
    'kanji:言:reading',
    'word:0:jp_fr',
    'word:07:jp_fr',
    'word:25:meaning',
    'word:25:readings',
    'word:x:jp_fr',
    ' kanji:言:meaning',
    '',
  ])('rejects "%s"', (key) => {
    expect(isCardKey(key)).toBe(false)
  })
})
