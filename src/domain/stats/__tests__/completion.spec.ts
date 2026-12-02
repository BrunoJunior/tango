import { describe, expect, it } from 'vitest'
import type { Card } from '../../card/card.ts'
import { kanjiMeaningCardKey, wordJpFrCardKey } from '../../card/card-key.ts'
import {
  completionPercent,
  completionPercentText,
  jlptCompletion,
  jlptLevelName,
} from '../completion.ts'
import type { Rating } from '../../card/review.ts'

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
      { level: 'N5', completed: 0, inProgress: 0, mastered: 0, total: 3 },
      { level: 'N4', completed: 0, inProgress: 0, mastered: 0, total: 1 },
      { level: 'N3', completed: 0, inProgress: 0, mastered: 0, total: 0 },
      { level: 'N2', completed: 0, inProgress: 0, mastered: 0, total: 0 },
      { level: 'N1', completed: 0, inProgress: 0, mastered: 0, total: 0 },
      { level: null, completed: 0, inProgress: 0, mastered: 0, total: 1 },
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

    expect(n5).toEqual({ level: 'N5', completed: 1, inProgress: 1, mastered: 1, total: 3 })
    expect(withoutLevel).toEqual({ level: null, completed: 0, inProgress: 0, mastered: 1, total: 1 })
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

describe('jlptLevelName', () => {
  it('names a level by itself, and the kanji without a level « Extra »', () => {
    expect(jlptLevelName('N5')).toBe('N5')
    expect(jlptLevelName(null)).toBe('Extra')
  })
})

// The share filled on a ring (D119).
describe('completionPercent', () => {
  it('rounds down to the percent, so that 100 means every kanji is completed', () => {
    expect(completionPercent(65, 79)).toBe(82)
    expect(completionPercent(984, 985)).toBe(99)
    expect(completionPercent(985, 985)).toBe(100)
  })

  it('gives 0 under 1 %, and for an empty level', () => {
    expect(completionPercent(9, 985)).toBe(0)
    expect(completionPercent(0, 0)).toBe(0)
  })

  it('keeps an exact percent whole', () => {
    expect(completionPercent(7, 700)).toBe(1)
    expect(completionPercent(29, 100)).toBe(29)
  })
})

// Non-breaking spaces: « < 1 % » never wraps.
describe('completionPercentText', () => {
  it('rounds down, so that 100 % means every kanji is completed', () => {
    expect(completionPercentText(2, 79)).toBe('2\u00a0%')
    expect(completionPercentText(78, 79)).toBe('98\u00a0%')
    expect(completionPercentText(985, 985)).toBe('100\u00a0%')
    expect(completionPercentText(984, 985)).toBe('99\u00a0%')
  })

  it('shows « < 1 % » when some kanji are completed but less than 1 %', () => {
    expect(completionPercentText(3, 367)).toBe('<\u00a01\u00a0%')
    expect(completionPercentText(9, 985)).toBe('<\u00a01\u00a0%')
    expect(completionPercentText(10, 985)).toBe('1\u00a0%')
  })

  it('shows 0 % when no kanji is completed, or the level is empty', () => {
    expect(completionPercentText(0, 79)).toBe('0\u00a0%')
    expect(completionPercentText(0, 0)).toBe('0\u00a0%')
  })
})
