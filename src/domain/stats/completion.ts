import { JLPT_LEVELS, type Kanji, type KanjiEntry } from '../reference/kanji.ts'
import { hasReadingFacet, type Word } from '../reference/word.ts'
import { writtenForm } from '../reference/question-form.ts'
import { splitMeanings } from '../session/typed-answer.ts'
import type { Card } from '../card/card.ts'
import {
  kanjiMeaningCardKey,
  WORD_CARD_KEY,
  wordFrJpCardKey,
  wordJpFrCardKey,
  wordReadingCardKey,
  type WordFacet,
} from '../card/card-key.ts'
import { cardStatus, type Status } from '../card/status.ts'

/**
 * Items of a group, a JLPT level or a facet, by status: the completed ones are the known and the
 * mastered ones (D95, D124).
 */
export interface GroupCompletion {
  readonly inProgress: number
  readonly known: number
  readonly mastered: number
  readonly total: number
}

/** Kanji of a JLPT level, or of the kanji without a level (`null`), by status. */
export interface LevelCompletion extends GroupCompletion {
  readonly level: KanjiEntry['jlpt']
}

/** What the facet completion tells apart: the meaning of a kanji, or a facet of a word (D125). */
export type CompletionFacet = 'meaning' | WordFacet

/** Items that can have a facet, by the status of their card of that facet (D125). */
export interface FacetCompletion extends GroupCompletion {
  readonly facet: CompletionFacet
}

/**
 * Completion of each JLPT level, N5 to N1, then of the kanji without a level (regles.md §11): the
 * kanji whose meaning card is in progress, known or mastered. Words have no JLPT level.
 */
export function jlptCompletion(
  kanji: readonly Pick<KanjiEntry, 'character' | 'jlpt'>[],
  cards: readonly Card[],
): readonly LevelCompletion[] {
  const cardsByKey = indexByKey(cards)
  return [...JLPT_LEVELS, null].map((level) => ({
    level,
    ...groupCompletion(
      kanji.filter((entry) => entry.jlpt === level).map(({ character }) => character),
      kanjiMeaningCardKey,
      cardsByKey,
    ),
  }))
}

/** A kanji of the grid of its level, with the status of its meaning card (D133). */
export interface GridKanji {
  readonly character: string
  readonly status: Status
}

/** A JLPT level, or the kanji without a level (`null`), with its kanji in grid order (D133). */
export interface LevelGrid extends LevelCompletion {
  readonly kanji: readonly GridKanji[]
}

// The order of the grid: the most advanced first; seen kanji go with the new ones (D133).
const GRID_GROUP: Readonly<Record<Status, number>> = {
  mastered: 0,
  known: 1,
  inProgress: 2,
  seen: 3,
  new: 3,
}

/**
 * The completion of each level, as `jlptCompletion`, with its kanji: mastered, known, in progress,
 * then the new and seen ones together, each group by introduction rank (regles.md §11, D133).
 */
export function jlptKanjiGrid(
  kanji: readonly Pick<Kanji, 'character' | 'jlpt' | 'introductionRank'>[],
  cards: readonly Card[],
): readonly LevelGrid[] {
  const cardsByKey = indexByKey(cards)
  const ranked = kanji.map(({ character, jlpt, introductionRank }) => ({
    character,
    jlpt,
    rank: introductionRank,
    status: cardStatus(cardsByKey.get(kanjiMeaningCardKey(character))),
  }))
  return jlptCompletion(kanji, cards).map((completion) => ({
    ...completion,
    kanji: ranked
      .filter(({ jlpt }) => jlpt === completion.level)
      .sort(inGridOrder)
      .map(({ character, status }) => ({ character, status })),
  }))
}

/** An item of the grid of a facet: its card, the text of its button and its status (#167). */
export interface GridItem {
  readonly cardKey: string
  readonly text: string
  readonly status: Status
}

/** A facet with its completion, as `facetCompletion`, and its items in grid order (#167). */
export interface FacetGrid extends FacetCompletion {
  readonly items: readonly GridItem[]
}

/**
 * The items of a facet in the order of the JLPT grid (D133), each group by learning order: kanji by
 * introduction rank, words by CSV rank. A kanji shows its character, a word its written form, or
 * the first meaning of its translation for FR → JP (#167). Same items as `facetCompletion`.
 */
export function facetGrid(
  facet: CompletionFacet,
  kanji: readonly Pick<Kanji, 'character' | 'introductionRank'>[],
  words: readonly GridWord[],
  cards: readonly Card[],
): FacetGrid {
  const cardsByKey = indexByKey(cards)
  const ranked = (facet === 'meaning' ? kanjiGridItems(kanji) : wordGridItems(facet, words)).map(
    (item) => ({ ...item, status: cardStatus(cardsByKey.get(item.cardKey)) }),
  )
  return {
    facet,
    ...statusCounts(ranked.map(({ status }) => status)),
    items: ranked.sort(inGridOrder).map(({ cardKey, text, status }) => ({ cardKey, text, status })),
  }
}

function kanjiGridItems(kanji: readonly Pick<Kanji, 'character' | 'introductionRank'>[]) {
  return kanji.map(({ character, introductionRank }) => ({
    cardKey: kanjiMeaningCardKey(character),
    rank: introductionRank,
    text: character,
  }))
}

type GridWord = Pick<
  Word,
  | 'rank'
  | 'prerequisiteKanji'
  | 'translation'
  | 'kanjiForm'
  | 'reading'
  | 'kanaUsual'
  | 'homograph'
  | 'nonJoyo'
>

function wordGridItems(facet: WordFacet, words: readonly GridWord[]) {
  return words
    .filter((word) => facet !== 'reading' || hasReadingFacet(word))
    .map((word) => ({
      cardKey: WORD_CARD_KEY[facet](word.rank),
      rank: word.rank,
      text: facet === 'fr_jp' ? (splitMeanings(word.translation)[0] ?? '') : writtenForm(word),
    }))
}

/** Mastered, known, in progress, then the new and seen ones together, each by rank (D133). */
function inGridOrder(
  a: { readonly status: Status; readonly rank: number },
  b: { readonly status: Status; readonly rank: number },
): number {
  return GRID_GROUP[a.status] - GRID_GROUP[b.status] || a.rank - b.rank
}

/**
 * Completion of each facet, from the centre of the rings outwards: kanji meaning, FR → JP, reading,
 * JP → FR (regles.md §11, D125). Each counts every item that can have it, card or not: every kanji,
 * every word for FR → JP and JP → FR, the words with a reading to ask for the reading (D117).
 */
export function facetCompletion(
  kanji: readonly Pick<KanjiEntry, 'character'>[],
  words: readonly Pick<Word, 'rank' | 'prerequisiteKanji'>[],
  cards: readonly Card[],
): readonly FacetCompletion[] {
  const cardsByKey = indexByKey(cards)
  const characters = kanji.map(({ character }) => character)
  const ranks = words.map(({ rank }) => rank)
  const readingRanks = words.filter(hasReadingFacet).map(({ rank }) => rank)
  return [
    { facet: 'meaning', ...groupCompletion(characters, kanjiMeaningCardKey, cardsByKey) },
    { facet: 'jp_fr', ...groupCompletion(ranks, wordJpFrCardKey, cardsByKey) },
    { facet: 'fr_jp', ...groupCompletion(ranks, wordFrJpCardKey, cardsByKey) },
    { facet: 'reading', ...groupCompletion(readingRanks, wordReadingCardKey, cardsByKey) },
  ]
}

function indexByKey(cards: readonly Card[]): ReadonlyMap<string, Card> {
  return new Map(cards.map((card) => [card.cardKey, card]))
}

/** The items of a group by the status of their card; a card of an item outside it is ignored. */
function groupCompletion<T>(
  items: readonly T[],
  cardKey: (item: T) => string,
  cardsByKey: ReadonlyMap<string, Card>,
): GroupCompletion {
  return statusCounts(items.map((item) => cardStatus(cardsByKey.get(cardKey(item)))))
}

function statusCounts(statuses: readonly Status[]): GroupCompletion {
  const count = (status: Status) => statuses.filter((itemStatus) => itemStatus === status).length
  return {
    inProgress: count('inProgress'),
    known: count('known'),
    mastered: count('mastered'),
    total: statuses.length,
  }
}

/** Name of a level in the legend and the table; the kanji without a level are « Extra » (D119). */
export function jlptLevelName(
  level: KanjiEntry['jlpt'],
): NonNullable<KanjiEntry['jlpt']> | 'Extra' {
  return level ?? 'Extra'
}

// Non-breaking spaces: « FR → JP » never wraps in the table at 320 px.
const FACET_NAMES: Readonly<Record<CompletionFacet, string>> = {
  meaning: 'Kanji',
  fr_jp: 'FR\u00a0→\u00a0JP',
  reading: 'Lecture',
  jp_fr: 'JP\u00a0→\u00a0FR',
}

/** Name of a facet in the legend and the table (D125). */
export function completionFacetName(facet: CompletionFacet): string {
  return FACET_NAMES[facet]
}

/**
 * Percent of completed items, rounded down: 100 only once every item is completed (D95); the
 * share filled on a ring (D119). 0 for a group without items.
 */
export function completionPercent(completed: number, total: number): number {
  return total === 0 ? 0 : Math.floor((completed * 100) / total)
}

/** Where each shade of a ring ends, in percent of the ring from 12 o'clock (D124). */
export interface RingBounds {
  readonly mastered: number
  readonly known: number
  readonly inProgress: number
}

/**
 * Cumulative bounds, each rounded down from the items counted so far: the mastered shade ends at
 * the mastered share, the known one at the completion percent of the table, the in progress one
 * at the share of the items in progress or better (D119, D124).
 */
export function ringBounds({ mastered, known, inProgress, total }: GroupCompletion): RingBounds {
  return {
    mastered: completionPercent(mastered, total),
    known: completionPercent(mastered + known, total),
    inProgress: completionPercent(mastered + known + inProgress, total),
  }
}

/**
 * Share of completed items, rounded down: 100 % only once every item is completed, and « < 1 % »
 * rather than 0 % once one is (D95).
 */
export function completionPercentText(completed: number, total: number): string {
  const percent = completionPercent(completed, total)
  return percent === 0 && completed > 0 ? '<\u00a01\u00a0%' : `${percent}\u00a0%`
}

/**
 * The table cell of a group: « 62 / 79 (78 %), dont 45 assimilés ; 10 en cours ». The completed
 * items, of which the mastered ones, then the items in progress, outside the completed ones; a part
 * whose count is 0 is left out (D95, D124, D125).
 */
export function completionText({ mastered, known, inProgress, total }: GroupCompletion): string {
  const completed = known + mastered
  // Non-breaking spaces: a count never wraps away from its noun, nor « ; » to a new line.
  const ofWhichMastered =
    mastered === 0 ? '' : `, dont ${mastered}\u00a0${mastered === 1 ? 'assimilé' : 'assimilés'}`
  const thenInProgress = inProgress === 0 ? '' : `\u00a0; ${inProgress}\u00a0en\u00a0cours`
  return `${completed} / ${total} (${completionPercentText(completed, total)})${ofWhichMastered}${thenInProgress}`
}
