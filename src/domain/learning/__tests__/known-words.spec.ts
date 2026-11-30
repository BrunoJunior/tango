import { describe, expect, it } from 'vitest'
import type { Card } from '../card.ts'
import { kanjiMeaningCardKey, wordJpFrCardKey } from '../card-key.ts'
import { knownWordsWithKanji } from '../known-words.ts'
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

describe('knownWordsWithKanji', () => {
  it('keeps the words using the kanji whose jp_fr card is known or better', () => {
    const cards = cardsByKey(wordCard(IU.rank, 7), wordCard(KOTOBA.rank, 21))

    expect(knownWordsWithKanji('言', [IU, KOTOBA], cards)).toEqual([IU, KOTOBA])
  })

  it.each([
    ['never answered', cardsByKey()],
    ['seen', cardsByKey(wordCard(IU.rank, 30, 'Again'))],
    ['in progress', cardsByKey(wordCard(IU.rank, 6.99))],
  ])('leaves out a word %s', (_status, cards) => {
    expect(knownWordsWithKanji('言', [IU], cards)).toEqual([])
  })

  it('leaves out a known word that does not use the kanji', () => {
    const cards = cardsByKey(wordCard(NIHONGO.rank, 30))

    expect(knownWordsWithKanji('言', [NIHONGO], cards)).toEqual([])
  })

  it('reads the status of the word, not of the kanji', () => {
    const cards = cardsByKey(card(kanjiMeaningCardKey('言'), 30))

    expect(knownWordsWithKanji('言', [IU], cards)).toEqual([])
  })

  it('keeps the 3 most frequent known words, by CSV rank', () => {
    const cards = cardsByKey(
      wordCard(IU.rank, 30),
      wordCard(KOTOBA.rank, 30),
      wordCard(HATSUGEN.rank, 30),
      wordCard(GENGO.rank, 30),
    )

    expect(knownWordsWithKanji('言', [GENGO, HATSUGEN, KOTOBA, IU], cards)).toEqual([
      IU,
      KOTOBA,
      HATSUGEN,
    ])
  })
})
