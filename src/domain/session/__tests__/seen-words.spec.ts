import { describe, expect, it } from 'vitest'
import type { Card } from '../../card/card.ts'
import { kanjiMeaningCardKey, wordJpFrCardKey } from '../../card/card-key.ts'
import { seenWordsWithKanji } from '../seen-words.ts'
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

function wordCard(rank: number, stability: number, lastRating?: Rating): Card {
  return card(wordJpFrCardKey(rank), stability, lastRating)
}

function cardsByKey(...cards: Card[]): ReadonlyMap<string, Card> {
  return new Map(cards.map((entry) => [entry.cardKey, entry]))
}

const IU = { rank: 25, prerequisiteKanji: ['言'] }
const KOTOBA = { rank: 300, prerequisiteKanji: ['言'] }
const HATSUGEN = { rank: 1364, prerequisiteKanji: ['発', '言'] }
const GENGO = { rank: 1770, prerequisiteKanji: ['言', '語'] }
const NIHONGO = { rank: 120, prerequisiteKanji: ['日', '本', '語'] }

describe('seenWordsWithKanji', () => {
  it.each([
    ['seen', 30, 'Again'],
    ['in progress', 2, 'Good'],
    ['known', 7, 'Good'],
    ['mastered', 21, 'Good'],
  ] as const)('keeps a word using the kanji once it is %s', (_status, stability, lastRating) => {
    const cards = cardsByKey(wordCard(IU.rank, stability, lastRating))

    expect(seenWordsWithKanji('言', [IU], cards)).toEqual([IU])
  })

  it('leaves out a word never answered', () => {
    expect(seenWordsWithKanji('言', [IU], cardsByKey())).toEqual([])
  })

  it('leaves out a seen word that does not use the kanji', () => {
    const cards = cardsByKey(wordCard(NIHONGO.rank, 30))

    expect(seenWordsWithKanji('言', [NIHONGO], cards)).toEqual([])
  })

  it('reads the card of the word, not of the kanji', () => {
    const cards = cardsByKey(card(kanjiMeaningCardKey('言'), 30))

    expect(seenWordsWithKanji('言', [IU], cards)).toEqual([])
  })

  it('keeps the 3 most frequent seen words, by CSV rank', () => {
    const cards = cardsByKey(
      wordCard(IU.rank, 30),
      wordCard(KOTOBA.rank, 30),
      wordCard(HATSUGEN.rank, 30),
      wordCard(GENGO.rank, 30),
    )

    expect(seenWordsWithKanji('言', [GENGO, HATSUGEN, KOTOBA, IU], cards)).toEqual([
      IU,
      KOTOBA,
      HATSUGEN,
    ])
  })
})
