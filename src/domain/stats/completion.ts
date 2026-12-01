import { JLPT_LEVELS, type KanjiEntry } from '../reference/kanji.ts'
import type { Card } from '../card/card.ts'
import { kanjiMeaningCardKey } from '../card/card-key.ts'
import { cardStatus, isKnownOrBetter } from '../card/status.ts'

/** Completed kanji of a JLPT level, or of the kanji without a level (`null`). */
export interface LevelCompletion {
  readonly level: KanjiEntry['jlpt']
  readonly completed: number
  readonly total: number
}

/**
 * Completion of each JLPT level, N5 to N1, then of the kanji without a level (regles.md §11): a
 * kanji is completed once its meaning card is known or better. Words have no JLPT level.
 */
export function jlptCompletion(
  kanji: readonly Pick<KanjiEntry, 'character' | 'jlpt'>[],
  cards: readonly Card[],
): readonly LevelCompletion[] {
  const cardsByKey = new Map(cards.map((card) => [card.cardKey, card]))
  return [...JLPT_LEVELS, null].map((level) => {
    const ofLevel = kanji.filter((entry) => entry.jlpt === level)
    const completed = ofLevel.filter(({ character }) =>
      isKnownOrBetter(cardStatus(cardsByKey.get(kanjiMeaningCardKey(character)))),
    ).length
    return { level, completed, total: ofLevel.length }
  })
}

/** Name of a level in the legend and the table; the kanji without a level are « Extra » (D119). */
export function jlptLevelName(
  level: KanjiEntry['jlpt'],
): NonNullable<KanjiEntry['jlpt']> | 'Extra' {
  return level ?? 'Extra'
}

/**
 * Percent of completed kanji, rounded down: 100 only once every kanji is completed (D95); the
 * share filled on a level's ring (D119). 0 for a level without kanji.
 */
export function completionPercent(completed: number, total: number): number {
  return total === 0 ? 0 : Math.floor((completed * 100) / total)
}

/**
 * Share of completed kanji, rounded down: 100 % only once every kanji is completed, and « < 1 % »
 * rather than 0 % once one is (D95).
 */
export function completionPercentText(completed: number, total: number): string {
  const percent = completionPercent(completed, total)
  return percent === 0 && completed > 0 ? '<\u00a01\u00a0%' : `${percent}\u00a0%`
}
