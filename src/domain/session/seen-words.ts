import type { Word } from '../reference/word.ts'
import type { Card } from '../card/card.ts'
import { wordJpFrCardKey } from '../card/card-key.ts'

/** How many seen words the correction of a kanji shows at most (regles.md §13). */
export const MAX_SEEN_WORDS_SHOWN = 3

/**
 * The words that need the kanji and have been seen (their jp_fr card exists, so their status is
 * anything but new), most frequent first (CSV rank), at most MAX_SEEN_WORDS_SHOWN. A kana word
 * needs no kanji, so it never shows (D73).
 */
export function seenWordsWithKanji<W extends Pick<Word, 'rank' | 'prerequisiteKanji'>>(
  character: string,
  words: readonly W[],
  cardsByKey: ReadonlyMap<string, Card>,
): readonly W[] {
  return words
    .filter(
      (word) =>
        word.prerequisiteKanji.includes(character) && cardsByKey.has(wordJpFrCardKey(word.rank)),
    )
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MAX_SEEN_WORDS_SHOWN)
}
