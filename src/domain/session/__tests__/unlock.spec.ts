import { describe, expect, it } from 'vitest'
import type { Card } from '../../card/card.ts'
import { kanjiMeaningCardKey, wordJpFrCardKey } from '../../card/card-key.ts'
import type { Rating } from '../../card/review.ts'
import { isWordAvailable } from '../unlock.ts'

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

function cardsByKey(...cards: Card[]): ReadonlyMap<string, Card> {
  return new Map(cards.map((entry) => [entry.cardKey, entry]))
}

// 日本 (rank 25 in these tests) needs 日 and 本; a kana word has no prerequisite kanji.
const NIHON = { rank: 25, prerequisiteKanji: ['日', '本'] }
const KANA_WORD = { rank: 3, prerequisiteKanji: [] }

describe('isWordAvailable', () => {
  it('makes a kana word available with no card at all', () => {
    expect(isWordAvailable(KANA_WORD, cardsByKey())).toBe(true)
  })

  it('unlocks a word in kanji once every prerequisite kanji is known or better', () => {
    const cards = cardsByKey(kanjiCard('日', 7), kanjiCard('本', 21))

    expect(isWordAvailable(NIHON, cards)).toBe(true)
  })

  it.each([
    ['never answered', cardsByKey(kanjiCard('日', 30))],
    ['seen', cardsByKey(kanjiCard('日', 30), kanjiCard('本', 30, 'Again'))],
    ['in progress', cardsByKey(kanjiCard('日', 30), kanjiCard('本', 6.99))],
  ])('keeps a word in kanji locked while one of its kanji is %s', (_status, cards) => {
    expect(isWordAvailable(NIHON, cards)).toBe(false)
  })

  it('keeps an introduced word available when one of its kanji drops below known', () => {
    const cards = cardsByKey(
      kanjiCard('日', 30),
      kanjiCard('本', 30, 'Again'),
      card(wordJpFrCardKey(NIHON.rank), 2),
    )

    expect(isWordAvailable(NIHON, cards)).toBe(true)
  })
})
