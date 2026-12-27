import type { Kanji } from '../reference/kanji.ts'
import { hasReadingFacet, type Word } from '../reference/word.ts'
import { isDue, type Card } from '../card/card.ts'
import {
  kanjiMeaningCardKey,
  wordFrJpCardKey,
  wordJpFrCardKey,
  wordReadingCardKey,
  type WordFacet,
} from '../card/card-key.ts'
import { cardStatus, isKnownOrBetter, type Status } from '../card/status.ts'
import type { MultipleChoice } from './multiple-choice.ts'
import type { SessionQuestion } from './session-record.ts'
import { studyDay } from '../card/study-day.ts'
import type { Settings } from '../settings/settings.ts'
import { isWordAvailable } from './unlock.ts'

type SessionSettings = Pick<
  Settings,
  | 'dailyNewKanji'
  | 'dailyNewWords'
  | 'dailyNewFrJp'
  | 'dailyNewReading'
  | 'maxSessionQuestions'
  | 'dailyMaxReviews'
>

type RankedKanji = Pick<Kanji, 'character' | 'introductionRank'>
type UnlockableWord = Pick<Word, 'rank' | 'prerequisiteKanji'>

interface KanjiItem<K> {
  readonly kind: 'kanji'
  readonly cardKey: string
  readonly kanji: K
}

export type { WordFacet }

const WORD_CARD_KEY: Readonly<Record<WordFacet, (rank: number) => string>> = {
  jp_fr: wordJpFrCardKey,
  fr_jp: wordFrJpCardKey,
  reading: wordReadingCardKey,
}

// Of due facets reviewed at the same time, the hardest first: producing the word, then its reading,
// then recognising it (D103, D117).
const TIE_ORDER: Readonly<Record<WordFacet, number>> = { fr_jp: 0, reading: 1, jp_fr: 2 }

interface WordItem<W> {
  readonly kind: 'word'
  readonly facet: WordFacet
  readonly cardKey: string
  readonly word: W
}

/**
 * A question of a session: a kanji (meaning card) or a word (jp_fr, fr_jp or reading card), with
 * its card key.
 */
export type SessionItem<K, W> = KanjiItem<K> | WordItem<W>

/**
 * Items of a new session, in priority order: the due kanji and word cards together, most overdue
 * first, then the new words (CSV order, unlocked by the given cards: the statuses at session
 * start), the new fr_jp items (CSV order, words whose jp_fr card is known or better, D102), the
 * new reading items (CSV order, words in kanji with a jp_fr card, D117) and the new kanji
 * (introduction order), each within what is left of its daily quota. Capped at the smaller of the
 * room left today (the daily review limit less the `answeredToday` answers of normal sessions,
 * D127) and the maximum session size: the due cards fill it first, the new words, fr_jp items and
 * readings share what is left once (D62), the new kanji take the rest (D138); empty once the
 * limit is reached. Quotas, limit and cap come from the settings (D88). One facet
 * per word: of several due facets, the one reviewed least recently (D103), and none on the study
 * day another facet of the word was reviewed (D116). Cards of unknown items are ignored.
 */
export function composeSession<K extends RankedKanji, W extends UnlockableWord>(
  kanji: readonly K[],
  words: readonly W[],
  cards: readonly Card[],
  settings: SessionSettings,
  answeredToday: number,
  now: Date,
): readonly SessionItem<K, W>[] {
  return capped(
    onOffer(kanji, words, cards, settings, now),
    Math.min(dailyRoom(settings, answeredToday), settings.maxSessionQuestions),
  )
}

export interface SessionSize {
  /** Questions of the session that would start now. */
  readonly questions: number
  /**
   * The due reviews and the new items still allowed today, within the daily review limit, before
   * the cap (D87, D127).
   */
  readonly available: number
}

/** Size of the session `composeSession` would compose, and what it was chosen from (D87). */
export function sessionSize<K extends RankedKanji, W extends UnlockableWord>(
  kanji: readonly K[],
  words: readonly W[],
  cards: readonly Card[],
  settings: SessionSettings,
  answeredToday: number,
  now: Date,
): SessionSize {
  const offered = onOffer(kanji, words, cards, settings, now)
  const room = dailyRoom(settings, answeredToday)
  return {
    questions: capped(offered, Math.min(room, settings.maxSessionQuestions)).length,
    available: Math.min(
      room,
      offered.due.length +
        offered.newKanji.length +
        offered.newWords.length +
        offered.newFrJp.length +
        offered.newReading.length,
    ),
  }
}

/**
 * The new items still offered over the study day, in priority order (new words, fr_jp items,
 * readings, then kanji, D138): what is left of each daily quota, within the room the daily review
 * limit leaves after the due reviews, shared like a session (D62, D127).
 * Not cut by the maximum session size: the sessions of the day offer them all (D128). Empty when the due reviews fill the room.
 */
export function newItemsToday<K extends RankedKanji, W extends UnlockableWord>(
  kanji: readonly K[],
  words: readonly W[],
  cards: readonly Card[],
  settings: SessionSettings,
  answeredToday: number,
  now: Date,
): readonly SessionItem<K, W>[] {
  const offered = onOffer(kanji, words, cards, settings, now)
  const room = dailyRoom(settings, answeredToday)
  return capped({ ...offered, due: [] }, Math.max(0, room - offered.due.length))
}

/** The answers still allowed today in normal sessions, never negative (D127). */
function dailyRoom(settings: SessionSettings, answeredToday: number): number {
  return Math.max(0, settings.dailyMaxReviews - answeredToday)
}

interface OnOffer<T> {
  /** Most overdue first, uncapped. */
  readonly due: readonly T[]
  readonly newKanji: readonly T[]
  readonly newWords: readonly T[]
  readonly newFrJp: readonly T[]
  readonly newReading: readonly T[]
}

/** What a session is composed from, before the daily review limit and the cap. */
function onOffer<K extends RankedKanji, W extends UnlockableWord>(
  kanji: readonly K[],
  words: readonly W[],
  cards: readonly Card[],
  { dailyNewKanji, dailyNewWords, dailyNewFrJp, dailyNewReading }: SessionSettings,
  now: Date,
): OnOffer<SessionItem<K, W>> {
  const kanjiItems = kanjiInLearningOrder(kanji)
  const cardsByKey = new Map(cards.map((card) => [card.cardKey, card]))
  const asked = oneFacetPerWord(cardsByKey, now, (card) => isDue(card, now), reviewedFirst)
  const wordItems = wordsInCsvOrder(words, 'jp_fr')
  const frJpItems = wordsInCsvOrder(words, 'fr_jp')
  const readingItems = wordsInCsvOrder(words, 'reading')
  const isNew = (item: SessionItem<K, W>) => !cardsByKey.has(item.cardKey)
  const newFrJp = frJpItems
    .filter((item) => isNew(item) && isFrJpUnlocked(item.word, cardsByKey) && asked(item))
    .slice(0, remainingQuota(dailyNewFrJp, frJpItems, cardsByKey, now))
  // Both new facets of a word would be asked on the same day: the fr_jp one first (D117).
  const withNewFrJp = new Set(newFrJp.map((item) => item.word.rank))
  return {
    due: dueItems<SessionItem<K, W>>(
      [...kanjiItems, ...wordItems, ...frJpItems, ...readingItems].filter(asked),
      cards,
      now,
    ),
    newKanji: kanjiItems
      .filter(isNew)
      .slice(0, remainingQuota(dailyNewKanji, kanjiItems, cardsByKey, now)),
    newWords: wordItems
      .filter((item) => isNew(item) && isWordAvailable(item.word, cardsByKey) && asked(item))
      .slice(0, remainingQuota(dailyNewWords, wordItems, cardsByKey, now)),
    newFrJp,
    newReading: readingItems
      .filter(
        (item) =>
          isNew(item) &&
          cardsByKey.has(wordJpFrCardKey(item.word.rank)) &&
          !withNewFrJp.has(item.word.rank) &&
          asked(item),
      )
      .slice(0, remainingQuota(dailyNewReading, readingItems, cardsByKey, now)),
  }
}

/**
 * Whether a word may get its fr_jp card: its jp_fr card is known or better (D16). Not while the
 * jp_fr card is due or was reviewed today either: `oneFacetPerWord` (regles.md §1, D102, D116).
 */
function isFrJpUnlocked(
  word: { readonly rank: number },
  cardsByKey: ReadonlyMap<string, Card>,
): boolean {
  const jpFr = cardsByKey.get(wordJpFrCardKey(word.rank))
  return jpFr !== undefined && isKnownOrBetter(cardStatus(jpFr))
}

/** A session item with what the most failed list shows of its card. */
export type FailedItem<K, W> = SessionItem<K, W> & {
  readonly lapses: number
  /** Reviews the lapse rate is computed on: never fewer than the lapses. */
  readonly reviews: number
  /** Lapses per hundred reviews, rounded down (D123). */
  readonly lapseRate: number
  readonly status: Status
}

/**
 * The items forgotten at least once, highest lapse rate first, at most `max` (the maximum session
 * size): the most failed list and its session (regles.md §11, D96, D123). Ties: most lapses first,
 * then earliest due date, then kanji (introduction order) before words (CSV order). Due or not: a
 * card not due yet is reviewed early. No new item: an item without a card has no lapse. A card
 * passed on the current study day is left out until the next one; a failed one stays (D123). One
 * facet per word: the one with the highest lapse rate, then the most lapses, then the one reviewed
 * least recently (D96, D103), and none on the study day another facet of the word was reviewed
 * (D116). Cards of unknown items are ignored.
 */
export function mostFailedItems<K extends RankedKanji, W extends UnlockableWord>(
  kanji: readonly K[],
  words: readonly W[],
  cards: readonly Card[],
  max: number,
  now: Date,
): FailedItem<K, W>[] {
  const cardsByKey = new Map(cards.map((card) => [card.cardKey, card]))
  const listed = (card: Card) => card.lapses > 0 && !passedToday(card, now)
  const items: SessionItem<K, W>[] = [
    ...kanjiInLearningOrder(kanji),
    ...wordsInCsvOrder(words, 'jp_fr'),
    ...wordsInCsvOrder(words, 'fr_jp'),
    ...wordsInCsvOrder(words, 'reading'),
  ].filter(oneFacetPerWord(cardsByKey, now, listed, failedMore))
  const position = new Map(items.map((item, index) => [item.cardKey, index]))
  const order = (card: Card) => position.get(card.cardKey) ?? 0
  return cards
    .filter((card) => listed(card) && position.has(card.cardKey))
    .sort((a, b) => failedFirst(a, b) || a.due.getTime() - b.due.getTime() || order(a) - order(b))
    .slice(0, max)
    .flatMap((card) => {
      const item = items[order(card)]
      return item
        ? [
            {
              ...item,
              lapses: card.lapses,
              reviews: reviewCount(card),
              lapseRate: lapseRate(card),
              status: cardStatus(card),
            },
          ]
        : []
    })
}

// Passed, a card leaves the list until the next study day; failed, it stays: the most failed
// session can be run again until every card is passed (D123).
function passedToday(card: Card, now: Date): boolean {
  return reviewedToday(card, now) && card.lastRating !== 'Again'
}

// A restored backup only checks reps >= 0: counting at least the lapses keeps the rate within
// 100 % and never divides by zero.
function reviewCount(card: Card): number {
  return Math.max(card.reps, card.lapses)
}

function lapseRate(card: Card): number {
  return card.lapses === 0 ? 0 : Math.floor((card.lapses * 100) / reviewCount(card))
}

/** Negative when `a` comes first: the highest lapse rate, then the most lapses (D123). */
function failedFirst(a: Card, b: Card): number {
  return lapseRate(b) - lapseRate(a) || b.lapses - a.lapses
}

/** A card of a word with the facet it tests. */
interface FacetCard {
  readonly card: Card
  readonly facet: WordFacet
}

/**
 * Whether the item may be asked: a word is asked in one facet per study day (regles.md §1, D103,
 * D116, D117). The item is left out on the study day another facet of the word was reviewed.
 * Otherwise, when the cards of other facets compete (`competes`), the item is kept only if its own
 * card exists and is `preferred` to each of them, or was reviewed today. Decided from the cards
 * before any sort or cut, so the cut at the maximum session size never drops a word because of its
 * other facets.
 */
function oneFacetPerWord(
  cardsByKey: ReadonlyMap<string, Card>,
  now: Date,
  competes: (card: Card) => boolean,
  preferred: (own: FacetCard, other: FacetCard) => boolean,
): <K, W extends { readonly rank: number }>(item: SessionItem<K, W>) => boolean {
  return (item) => {
    if (item.kind !== 'word') return true
    const others = (Object.keys(WORD_CARD_KEY) as WordFacet[])
      .filter((facet) => facet !== item.facet)
      .flatMap((facet) => {
        const card = cardsByKey.get(WORD_CARD_KEY[facet](item.word.rank))
        return card ? [{ card, facet }] : []
      })
    if (others.some((other) => reviewedToday(other.card, now))) return false
    const card = cardsByKey.get(item.cardKey)
    // Reviewed today, this facet leaves the others out: they no longer compete.
    if (card !== undefined && reviewedToday(card, now)) return true
    const competing = others.filter((other) => competes(other.card))
    if (competing.length === 0) return true
    const own = card && { card, facet: item.facet }
    return own !== undefined && competing.every((other) => preferred(own, other))
  }
}

// The facets take turns: the one reviewed least recently first, in TIE_ORDER on a tie (D103).
function reviewedFirst(own: FacetCard, other: FacetCard): boolean {
  const gap = own.card.lastReview.getTime() - other.card.lastReview.getTime()
  return gap < 0 || (gap === 0 && TIE_ORDER[own.facet] < TIE_ORDER[other.facet])
}

function failedMore(own: FacetCard, other: FacetCard): boolean {
  const gap = failedFirst(own.card, other.card)
  return gap < 0 || (gap === 0 && reviewedFirst(own, other))
}

/**
 * The due items first, at most `max`, then the new vocabulary and readings shared in the room left,
 * then the new kanji in what they leave (D138).
 */
function capped<T>({ due, newKanji, newWords, newFrJp, newReading }: OnOffer<T>, max: number): T[] {
  const kept = due.slice(0, max)
  const room = max - kept.length
  const kinds = [newWords, newFrJp, newReading]
  const counts = shareRoom(room, kinds)
  const vocabulary = kinds.flatMap((kind, index) => kind.slice(0, counts[index]))
  return [...kept, ...vocabulary, ...newKanji.slice(0, room - vocabulary.length)]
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
  const items = itemsByCardKey(kanji, words)
  return questions.map(({ cardKey, multipleChoice }) => {
    const item = items.get(cardKey)
    if (!item) throw new Error(`No kanji or word for card ${cardKey}`)
    return { ...item, multipleChoice }
  })
}

/** Every item of the reference, by card key: the kanji and each facet of each word. */
export function itemsByCardKey<K extends RankedKanji, W extends UnlockableWord>(
  kanji: readonly K[],
  words: readonly W[],
): ReadonlyMap<string, SessionItem<K, W>> {
  return new Map<string, SessionItem<K, W>>(
    [
      ...kanji.map((entry) => kanjiItem(entry)),
      ...words.flatMap((word) => [wordItem(word, 'jp_fr'), wordItem(word, 'fr_jp')]),
      ...wordsInCsvOrder(words, 'reading'),
    ].map((item) => [item.cardKey, item]),
  )
}

/** A card of the personal list, and when it was added (D131). */
export interface StudyListEntry {
  readonly cardKey: string
  readonly addedAt: Date
}

/**
 * The items of the personal list, the most recently added first (D131). A card key that matches
 * nothing in the reference is ignored: it stays in the database.
 */
export function studyListItems<K extends RankedKanji, W extends UnlockableWord>(
  entries: readonly StudyListEntry[],
  kanji: readonly K[],
  words: readonly W[],
): SessionItem<K, W>[] {
  const items = itemsByCardKey(kanji, words)
  return [...entries]
    .sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime())
    .flatMap(({ cardKey }) => items.get(cardKey) ?? [])
}

function kanjiInLearningOrder<K extends RankedKanji>(kanji: readonly K[]): KanjiItem<K>[] {
  return [...kanji]
    .sort((a, b) => a.introductionRank - b.introductionRank)
    .map((entry) => kanjiItem(entry))
}

/** The words asked in the facet, in CSV order: only those written in kanji for the reading. */
function wordsInCsvOrder<W extends UnlockableWord>(
  words: readonly W[],
  facet: WordFacet,
): WordItem<W>[] {
  return words
    .filter((word) => facet !== 'reading' || hasReadingFacet(word))
    .sort((a, b) => a.rank - b.rank)
    .map((word) => wordItem(word, facet))
}

/** The item of a kanji: its meaning card. */
export function kanjiItem<K extends RankedKanji>(kanji: K): KanjiItem<K> {
  return { kind: 'kanji', cardKey: kanjiMeaningCardKey(kanji.character), kanji }
}

function wordItem<W extends UnlockableWord>(word: W, facet: WordFacet): WordItem<W> {
  return { kind: 'word', facet, cardKey: WORD_CARD_KEY[facet](word.rank), word }
}

/**
 * The items whose card is due, most overdue first. Ties (e.g. imported cards replayed at the same
 * quiz time, D52) follow the order of `items`, not the storage order.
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
  return card.reps === 1 && reviewedToday(card, now)
}

// Every answer reschedules its card, so its last review is the latest answer (D116).
function reviewedToday(card: Card, now: Date): boolean {
  return studyDay(card.lastReview) === studyDay(now)
}

// How many items of each kind fit in the room: in proportion to what each kind offers, so that none
// starves when room is short (D62). Each kind takes its share rounded down; the places left go to
// the largest remainders, a tie to the earliest kind: words, fr_jp, then readings (D127, D138).
function shareRoom(room: number, kinds: readonly (readonly unknown[])[]): number[] {
  const offered = kinds.reduce((sum, kind) => sum + kind.length, 0)
  if (offered <= room) return kinds.map((kind) => kind.length)
  const counts = kinds.map((kind) => Math.floor((room * kind.length) / offered))
  const remainder = (index: number) => (room * (kinds[index]?.length ?? 0)) % offered
  const placesLeft = room - counts.reduce((sum, count) => sum + count, 0)
  const byRemainder = kinds.map((_, index) => index).sort((a, b) => remainder(b) - remainder(a))
  return counts.map((count, index) => count + (byRemainder.indexOf(index) < placesLeft ? 1 : 0))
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
