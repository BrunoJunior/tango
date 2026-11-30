import { describe, expect, it } from 'vitest'
import type { Card } from '../card.ts'
import { kanjiMeaningCardKey, wordJpFrCardKey } from '../card-key.ts'
import { completionPercent, jlptCompletion } from '../completion.ts'
import type { Rating } from '../review.ts'

function card(cardKey: string, stability: number, lastRating: Rating = 'Good'): Card {
  return {
    cardKey,
    state: 'review',
    due: new Date(2026, 11, 5, 9, 0),
    stability,
    difficulty: 5,
    scheduledDays: 6,
    learningSteps: 0,
    reps: 3,
    lapses: 0,
    lastReview: new Date(2026, 10, 29, 9, 0),
    lastRating,
  }
}

function kanjiCard(character: string, stability: number, lastRating?: Rating): Card {
  return card(kanjiMeaningCardKey(character), stability, lastRating)
}

const KANJI = [
  { character: '人', jlpt: 'N5' },
  { character: '見', jlpt: 'N5' },
  { character: '日', jlpt: 'N5' },
  { character: '働', jlpt: 'N4' },
  { character: '的', jlpt: null },
] as const

describe('jlptCompletion', () => {
  it('gives every level from N5 to N1, then the kanji without a level, even when empty', () => {
    expect(jlptCompletion(KANJI, [])).toEqual([
      { level: 'N5', completed: 0, total: 3 },
      { level: 'N4', completed: 0, total: 1 },
      { level: 'N3', completed: 0, total: 0 },
      { level: 'N2', completed: 0, total: 0 },
      { level: 'N1', completed: 0, total: 0 },
      { level: null, completed: 0, total: 1 },
    ])
  })

  it('counts a kanji as completed from the known status on', () => {
    const cards = [
      kanjiCard('人', 7),
      kanjiCard('見', 21),
      kanjiCard('日', 6.9),
      kanjiCard('的', 30),
    ]

    const [n5, , , , , withoutLevel] = jlptCompletion(KANJI, cards)

    expect(n5).toEqual({ level: 'N5', completed: 2, total: 3 })
    expect(withoutLevel).toEqual({ level: null, completed: 1, total: 1 })
  })

  it('does not count a kanji whose last review was Again, whatever its stability', () => {
    const [n5] = jlptCompletion(KANJI, [kanjiCard('人', 30, 'Again')])

    expect(n5?.completed).toBe(0)
  })

  it('ignores word cards and cards of kanji missing from the reference', () => {
    const cards = [card(wordJpFrCardKey(1), 30), kanjiCard('鬱', 30)]

    expect(jlptCompletion(KANJI, cards).every(({ completed }) => completed === 0)).toBe(true)
  })
})

describe('completionPercent', () => {
  it('rounds down, so that 100 % means every kanji is completed', () => {
    expect(completionPercent(2, 79)).toBe(2)
    expect(completionPercent(78, 79)).toBe(98)
    expect(completionPercent(985, 985)).toBe(100)
    expect(completionPercent(984, 985)).toBe(99)
  })

  it('gives 0 for an empty level', () => {
    expect(completionPercent(0, 0)).toBe(0)
  })
})
