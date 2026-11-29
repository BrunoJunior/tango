import type { Kanji } from '../reference/kanji.ts'
import { kanjiMeaningCardKey } from './card-key.ts'

export const KANJI_PER_SESSION = 20

/**
 * Kanji of a new session: the first ones in introduction order whose meaning card has not been
 * reviewed on the current study day.
 */
export function composeSession<K extends Pick<Kanji, 'character' | 'introductionRank'>>(
  kanji: readonly K[],
  cardKeysReviewedToday: ReadonlySet<string>,
): readonly K[] {
  return kanji
    .filter((entry) => !cardKeysReviewedToday.has(kanjiMeaningCardKey(entry.character)))
    .sort((a, b) => a.introductionRank - b.introductionRank)
    .slice(0, KANJI_PER_SESSION)
}
