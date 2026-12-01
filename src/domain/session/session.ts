import type { Kanji } from '../reference/kanji.ts'
import type { Word } from '../reference/word.ts'
import { isDue, type Card } from '../card/card.ts'
import { kanjiMeaningCardKey, wordFrJpCardKey, wordJpFrCardKey } from '../card/card-key.ts'
import { cardStatus, type Status } from '../card/status.ts'
import type { MultipleChoice } from './multiple-choice.ts'
import type { SessionQuestion } from './session-record.ts'
import { studyDay } from '../card/study-day.ts'
import type { Settings } from '../settings/settings.ts'
import { isWordAvailable } from './unlock.ts'

type SessionSettings = Pick<Settings, 'dailyNewKanji' | 'dailyNewWords' | 'maxSessionQuestions'>

type RankedKanji = Pick<Kanji, 'character' | 'introductionRank'>
type UnlockableWord = Pick<Word, 'rank' | 'prerequisiteKanji'>

interface KanjiItem<K> {
  readonly kind: 'kanji'
  readonly cardKey: string
  readonly kanji: K
}

/** The way a word is asked: from Japanese to French, or from French to Japanese (D16). */
export type WordFacet = 'jp_fr' | 'fr_jp'

interface WordItem<W> {
  readonly kind: 'word'
  readonly facet: WordFacet
  readonly cardKey: string
  readonly word: W
}

/** A question of a session: a kanji (meaning card) or a word (jp_fr or fr_jp card), with its card key. */
export type SessionItem<K, W> = KanjiItem<K> | WordItem<W>

/**
 * Items of a new session, in priority order: the due kanji and word cards together, most overdue
 * first, then the new kanji (introduction order) and the new words (CSV order, unlocked by the
 * given cards: the statuses at session start), each within what is left of its daily quota.
 * Capped at the maximum session size: the due cards fill it first, the new items share what is
 * left (D62). Quotas and cap come from the settings (D88). A due fr_jp card is a due review, outside
 * the quotas, and replaces the jp_fr card of its word: never both facets of a word (regles.md §9,
 * D101). Cards of unknown items are ignored.
 */
export function composeSession<K extends RankedKanji, W extends UnlockableWord>(
  kanji: readonly K[],
  words: readonly W[],
  cards: readonly Card[],
  settings: SessionSettings,
  now: Date,
): readonly SessionItem<K, W>[] {
  return capped(onOffer(kanji, words, cards, settings, now), settings.maxSessionQuestions)
}

export interface SessionSize {
  /** Questions of the session that would start now. */
  readonly questions: number
  /** All the due reviews and the new items still allowed today, before the cap (D87). */
  readonly available: number
}

/** Size of the session `composeSession` would compose, and what it was chosen from (D87). */
export function sessionSize<K extends RankedKanji, W extends UnlockableWord>(
  kanji: readonly K[],
  words: readonly W[],
  cards: readonly Card[],
  settings: SessionSettings,
  now: Date,
): SessionSize {
  const offered = onOffer(kanji, words, cards, settings, now)
  return {
    questions: capped(offered, settings.maxSessionQuestions).length,
    available: offered.due.length + offered.newKanji.length + offered.newWords.length,
  }
}

interface OnOffer<T> {
  /** Most overdue first, uncapped. */
  readonly due: readonly T[]
  readonly newKanji: readonly T[]
  readonly newWords: readonly T[]
}

/** What a session is composed from, before the cap. */
function onOffer<K extends RankedKanji, W extends UnlockableWord>(
  kanji: readonly K[],
  words: readonly W[],
  cards: readonly Card[],
  { dailyNewKanji, dailyNewWords }: SessionSettings,
  now: Date,
): OnOffer<SessionItem<K, W>> {
  const kanjiItems = kanjiInLearningOrder(kanji)
  const wordItems = wordsInCsvOrder(words, 'jp_fr')
  const cardsByKey = new Map(cards.map((card) => [card.cardKey, card]))
  const due = dueItems<SessionItem<K, W>>(
    [...kanjiItems, ...wordItems, ...wordsInCsvOrder(words, 'fr_jp')],
    cards,
    now,
  )
  const askedOnce = oneFacetPerWord(due)
  return {
    due: due.filter(askedOnce),
    newKanji: kanjiItems
      .filter((item) => !cardsByKey.has(item.cardKey))
      .slice(0, remainingQuota(dailyNewKanji, kanjiItems, cardsByKey, now)),
    newWords: wordItems
      .filter(
        (item) =>
          !cardsByKey.has(item.cardKey) &&
          isWordAvailable(item.word, cardsByKey) &&
          askedOnce(item),
      )
      .slice(0, remainingQuota(dailyNewWords, wordItems, cardsByKey, now)),
  }
}

/** A session item with what the most failed list shows of its card. */
export type FailedItem<K, W> = SessionItem<K, W> & {
  readonly lapses: number
  readonly status: Status
}

/**
 * The items forgotten at least once, most lapses first, at most `max` (the maximum session size):
 * the most failed list and its session (regles.md §11, D96). Ties: earliest due date first, then
 * kanji (introduction order) before words (CSV order). Due or not: a card not due yet is reviewed
 * early. No new item: an item without a card has no lapse. A fr_jp card replaces the jp_fr card
 * of its word, as in `composeSession`. Cards of unknown items are ignored.
 */
export function mostFailedItems<K extends RankedKanji, W extends UnlockableWord>(
  kanji: readonly K[],
  words: readonly W[],
  cards: readonly Card[],
  max: number,
): FailedItem<K, W>[] {
  const items: SessionItem<K, W>[] = [
    ...kanjiInLearningOrder(kanji),
    ...wordsInCsvOrder(words, 'jp_fr'),
    ...wordsInCsvOrder(words, 'fr_jp'),
  ]
  const position = new Map(items.map((item, index) => [item.cardKey, index]))
  const order = (card: Card) => position.get(card.cardKey) ?? 0
  const failed = cards
    .filter((card) => card.lapses > 0 && position.has(card.cardKey))
    .sort((a, b) => b.lapses - a.lapses || a.due.getTime() - b.due.getTime() || order(a) - order(b))
    .flatMap((card) => {
      const item = items[order(card)]
      return item ? [{ ...item, lapses: card.lapses, status: cardStatus(card) }] : []
    })
  return failed.filter(oneFacetPerWord(failed)).slice(0, max)
}

/**
 * Whether an item may be asked along `items`: not the jp_fr item of a word whose fr_jp item is
 * among them, since a session never asks both facets of a word and fr_jp replaces jp_fr (regles.md
 * §1, D101).
 */
function oneFacetPerWord<K, W extends { readonly rank: number }>(
  items: readonly SessionItem<K, W>[],
): (item: SessionItem<K, W>) => boolean {
  const frJpRanks = new Set(
    items.flatMap((item) =>
      item.kind === 'word' && item.facet === 'fr_jp' ? [item.word.rank] : [],
    ),
  )
  return (item) => item.kind !== 'word' || item.facet === 'fr_jp' || !frJpRanks.has(item.word.rank)
}

/** The due items first, at most `max`, then the new items in the room left. */
function capped<T>({ due, newKanji, newWords }: OnOffer<T>, max: number): T[] {
  const kept = due.slice(0, max)
  return [...kept, ...shareRoom(max - kept.length, newKanji, newWords)]
}

/**
 * The stored questions of an interrupted session as items again, in their order, each with its
 * stored choices (D78). Throws on a card key that matches no kanji or word of the reference.
 */
export function resumedItems<K extends RankedKanji, W extends UnlockableWord>(
  questions: readonly SessionQuestion[],
  kanji: readonly K[],
  words: readonly W[],
): (SessionItem<K, W> & { readonly multipleChoice: MultipleChoice })[] {
  const items = new Map<string, SessionItem<K, W>>(
    [
      ...kanji.map((entry) => kanjiItem(entry)),
      ...words.flatMap((word) => [wordItem(word, 'jp_fr'), wordItem(word, 'fr_jp')]),
    ].map((item) => [item.cardKey, item]),
  )
  return questions.map(({ cardKey, multipleChoice }) => {
    const item = items.get(cardKey)
    if (!item) throw new Error(`No kanji or word for card ${cardKey}`)
    return { ...item, multipleChoice }
  })
}

function kanjiInLearningOrder<K extends RankedKanji>(kanji: readonly K[]): KanjiItem<K>[] {
  return [...kanji]
    .sort((a, b) => a.introductionRank - b.introductionRank)
    .map((entry) => kanjiItem(entry))
}

function wordsInCsvOrder<W extends UnlockableWord>(
  words: readonly W[],
  facet: WordFacet,
): WordItem<W>[] {
  return [...words].sort((a, b) => a.rank - b.rank).map((word) => wordItem(word, facet))
}

function kanjiItem<K extends RankedKanji>(kanji: K): KanjiItem<K> {
  return { kind: 'kanji', cardKey: kanjiMeaningCardKey(kanji.character), kanji }
}

function wordItem<W extends UnlockableWord>(word: W, facet: WordFacet): WordItem<W> {
  const cardKey = facet === 'jp_fr' ? wordJpFrCardKey(word.rank) : wordFrJpCardKey(word.rank)
  return { kind: 'word', facet, cardKey, word }
}

/**
 * The items whose card is due, most overdue first. Ties (e.g. cards replayed at the same legacy
 * quiz time) follow the order of `items`, not the storage order.
 */
function dueItems<T extends { readonly cardKey: string }>(
  items: readonly T[],
  cards: readonly Card[],
  now: Date,
): T[] {
  const position = new Map(items.map((item, index) => [item.cardKey, index]))
  const order = (card: Card) => position.get(card.cardKey) ?? 0
  return cards
    .filter((card) => position.has(card.cardKey) && isDue(card, now))
    .sort((a, b) => a.due.getTime() - b.due.getTime() || order(a) - order(b))
    .flatMap((card) => items[order(card)] ?? [])
}

function remainingQuota(
  quota: number,
  items: readonly { readonly cardKey: string }[],
  cardsByKey: ReadonlyMap<string, Card>,
  now: Date,
): number {
  const answeredToday = items.filter((item) => {
    const card = cardsByKey.get(item.cardKey)
    return card !== undefined && isFirstAnsweredToday(card, now)
  }).length
  // A quota lowered below the new items already answered today leaves none, never fewer (D90).
  return Math.max(0, quota - answeredToday)
}

// A card exists from its first answer and counts every answer: with a single one, that answer is
// its last review. A new card is answered once on its first day: D27 schedules it on a later one,
// and a most failed session asks only forgotten cards, which have at least two answers (D96).
function isFirstAnsweredToday(card: Card, now: Date): boolean {
  return card.reps === 1 && studyDay(card.lastReview) === studyDay(now)
}

// In proportion to what each kind offers, so that neither starves when room is short (D62).
function shareRoom<T>(room: number, newKanji: readonly T[], newWords: readonly T[]): T[] {
  const offered = newKanji.length + newWords.length
  if (offered <= room) return [...newKanji, ...newWords]
  const kanjiCount = Math.round((room * newKanji.length) / offered)
  return [...newKanji.slice(0, kanjiCount), ...newWords.slice(0, room - kanjiCount)]
}

/** Fisher-Yates shuffle into a new array; `random` returns a number in [0, 1), like Math.random. */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const shuffled = [...items]
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    ;[shuffled[index], shuffled[other]] = [shuffled[other] as T, shuffled[index] as T]
  }
  return shuffled
}
