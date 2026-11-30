import type { Word } from '../reference/word.ts'
import type { Card } from '../card/card.ts'
import { kanjiMeaningCardKey, wordJpFrCardKey } from '../card/card-key.ts'
import { cardStatus, isKnownOrBetter } from '../card/status.ts'

/**
 * Whether the word may be asked (regles.md §5): once introduced (it has a card), it stays so even
 * if one of its kanji drops below known; before that, every prerequisite kanji must be known or
 * better. A kana word has no prerequisite kanji, so it is always available.
 */
export function isWordAvailable(
  word: Pick<Word, 'rank' | 'prerequisiteKanji'>,
  cardsByKey: ReadonlyMap<string, Card>,
): boolean {
  return cardsByKey.has(wordJpFrCardKey(word.rank)) || isUnlocked(word, cardsByKey)
}

function isUnlocked(
  word: Pick<Word, 'prerequisiteKanji'>,
  cardsByKey: ReadonlyMap<string, Card>,
): boolean {
  return word.prerequisiteKanji.every((character) =>
    isKnownOrBetter(cardStatus(cardsByKey.get(kanjiMeaningCardKey(character)))),
  )
}
