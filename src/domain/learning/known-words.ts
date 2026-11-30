import type { Word } from '../reference/word.ts'
import type { Card } from './card.ts'
import { wordJpFrCardKey } from './card-key.ts'
import { cardStatus, isKnownOrBetter } from './status.ts'

/** How many known words the correction of a kanji shows at most (regles.md §13). */
export const MAX_KNOWN_WORDS_SHOWN = 3

/**
 * The words that need the kanji and whose jp_fr card is known or better, most frequent first (CSV
 * rank), at most MAX_KNOWN_WORDS_SHOWN. A kana word needs no kanji, so it never shows (D73).
 */
export function knownWordsWithKanji<W extends Pick<Word, 'rank' | 'prerequisiteKanji'>>(
  character: string,
  words: readonly W[],
  cardsByKey: ReadonlyMap<string, Card>,
): readonly W[] {
  return words
    .filter(
      (word) =>
        word.prerequisiteKanji.includes(character) &&
        isKnownOrBetter(cardStatus(cardsByKey.get(wordJpFrCardKey(word.rank)))),
    )
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MAX_KNOWN_WORDS_SHOWN)
}
