import { JLPT_LEVELS, type KanjiEntry } from '../reference/kanji.ts'
import type { Card } from '../card/card.ts'
import { kanjiMeaningCardKey } from '../card/card-key.ts'
import { cardStatus, type Status } from '../card/status.ts'

/**
 * Kanji of a JLPT level, or of the kanji without a level (`null`), by status: the completed ones
 * are the known and the mastered ones (D95, D124).
 */
export interface LevelCompletion {
  readonly level: KanjiEntry['jlpt']
  readonly inProgress: number
  readonly known: number
  readonly mastered: number
  readonly total: number
}

/**
 * Completion of each JLPT level, N5 to N1, then of the kanji without a level (regles.md §11): the
 * kanji whose meaning card is in progress, known or mastered. Words have no JLPT level.
 */
export function jlptCompletion(
  kanji: readonly Pick<KanjiEntry, 'character' | 'jlpt'>[],
  cards: readonly Card[],
): readonly LevelCompletion[] {
  const cardsByKey = new Map(cards.map((card) => [card.cardKey, card]))
  return [...JLPT_LEVELS, null].map((level) => {
    const ofLevel = kanji.filter((entry) => entry.jlpt === level)
    const count = (status: Status) =>
      ofLevel.filter(
        ({ character }) => cardStatus(cardsByKey.get(kanjiMeaningCardKey(character))) === status,
      ).length
    return {
      level,
      inProgress: count('inProgress'),
      known: count('known'),
      mastered: count('mastered'),
      total: ofLevel.length,
    }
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

/** Where each shade of a level's ring ends, in percent of the ring from 12 o'clock (D124). */
export interface RingBounds {
  readonly mastered: number
  readonly known: number
  readonly inProgress: number
}

/**
 * Cumulative bounds, each rounded down from the kanji counted so far: the mastered shade ends at
 * the mastered share, the known one at the completion percent of the table, the in progress one
 * at the share of the kanji in progress or better (D119, D124).
 */
export function ringBounds({ mastered, known, inProgress, total }: LevelCompletion): RingBounds {
  return {
    mastered: completionPercent(mastered, total),
    known: completionPercent(mastered + known, total),
    inProgress: completionPercent(mastered + known + inProgress, total),
  }
}

/**
 * Share of completed kanji, rounded down: 100 % only once every kanji is completed, and « < 1 % »
 * rather than 0 % once one is (D95).
 */
export function completionPercentText(completed: number, total: number): string {
  const percent = completionPercent(completed, total)
  return percent === 0 && completed > 0 ? '<\u00a01\u00a0%' : `${percent}\u00a0%`
}

/**
 * The table cell of a level: « 62 / 79 (78 %), dont 45 assimilés ; 10 en cours ». The completed
 * kanji, of which the mastered ones, then the kanji in progress, outside the completed ones; a part
 * whose count is 0 is left out (D95, D124).
 */
export function completionText({ mastered, known, inProgress, total }: LevelCompletion): string {
  const completed = known + mastered
  // Non-breaking spaces: a count never wraps away from its noun, nor « ; » to a new line.
  const ofWhichMastered =
    mastered === 0 ? '' : `, dont ${mastered}\u00a0${mastered === 1 ? 'assimilé' : 'assimilés'}`
  const thenInProgress = inProgress === 0 ? '' : `\u00a0; ${inProgress}\u00a0en\u00a0cours`
  return `${completed} / ${total} (${completionPercentText(completed, total)})${ofWhichMastered}${thenInProgress}`
}
