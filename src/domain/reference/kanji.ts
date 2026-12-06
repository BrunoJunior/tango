import type { Word } from './word.ts'

export const JLPT_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const
export type JlptLevel = (typeof JLPT_LEVELS)[number]

/** A component of a kanji (a clé, regles.md §13): its real form and its French meaning. */
export interface KanjiPart {
  readonly glyph: string
  readonly meaning: string
}

/** A jōyō kanji as read from the source, before its introduction rank is known. */
export interface KanjiEntry {
  readonly character: string
  readonly meanings: readonly string[]
  readonly onReadings: readonly string[]
  readonly kunReadings: readonly string[]
  readonly strokeCount: number
  readonly jlpt: JlptLevel | null
  readonly frequencyRank: number | null
  readonly parts: readonly KanjiPart[]
}

export interface Kanji extends KanjiEntry {
  /** Position in the learning order, from 1. */
  readonly introductionRank: number
}

/**
 * Sorts kanji in learning order: first appearance in words (by word rank), then the
 * others by JLPT level (N5 to N1, none last), frequency rank (none last) and character.
 */
export function orderIntroduction(
  entries: readonly KanjiEntry[],
  words: readonly Pick<Word, 'rank' | 'prerequisiteKanji'>[],
): readonly Kanji[] {
  const appearance = firstAppearanceIndex(words)
  const byLearningOrder = (a: KanjiEntry, b: KanjiEntry): number =>
    compareNullsLast(appearance.get(a.character), appearance.get(b.character)) ||
    compareNullsLast(jlptIndex(a.jlpt), jlptIndex(b.jlpt)) ||
    compareNullsLast(a.frequencyRank, b.frequencyRank) ||
    (a.character < b.character ? -1 : a.character > b.character ? 1 : 0)
  return [...entries]
    .sort(byLearningOrder)
    .map((entry, index) => ({ ...entry, introductionRank: index + 1 }))
}

function firstAppearanceIndex(
  words: readonly Pick<Word, 'rank' | 'prerequisiteKanji'>[],
): ReadonlyMap<string, number> {
  const kanjiInWordOrder = [...words]
    .sort((a, b) => a.rank - b.rank)
    .flatMap((word) => word.prerequisiteKanji)
  return new Map([...new Set(kanjiInWordOrder)].map((character, index) => [character, index]))
}

function jlptIndex(level: JlptLevel | null): number | null {
  return level === null ? null : JLPT_LEVELS.indexOf(level)
}

function compareNullsLast(a: number | null | undefined, b: number | null | undefined): number {
  if (a == null) return b == null ? 0 : 1
  if (b == null) return -1
  return a - b
}
