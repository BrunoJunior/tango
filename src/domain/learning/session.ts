import type { Kanji } from '../reference/kanji.ts'
import { isDue, type Card } from './card.ts'
import { kanjiMeaningCardKey } from './card-key.ts'
import { studyDay } from './study-day.ts'

// Fixed until the settings screen (D46).
export const DAILY_NEW_KANJI_QUOTA = 20
export const MAX_SESSION_QUESTIONS = 50

type SessionKanji = Pick<Kanji, 'character' | 'introductionRank'>

/**
 * Kanji of a new session, in priority order: the due kanji cards, most overdue first, then the
 * new kanji (no card yet) in introduction order, within what is left of the daily quota. Capped
 * at MAX_SESSION_QUESTIONS, the due cards filling it first. Cards of other kinds are ignored.
 */
export function composeSession<K extends SessionKanji>(
  kanji: readonly K[],
  cards: readonly Card[],
  now: Date,
): readonly K[] {
  const kanjiByCardKey = new Map(
    kanji.map((entry) => [kanjiMeaningCardKey(entry.character), entry]),
  )
  const kanjiCards = cards.filter((card) => kanjiByCardKey.has(card.cardKey))
  // Ties (e.g. cards replayed at the same legacy quiz time) follow the introduction order, not the
  // storage order.
  const rank = (card: Card) => kanjiByCardKey.get(card.cardKey)?.introductionRank ?? 0
  const dueKanji = kanjiCards
    .filter((card) => isDue(card, now))
    .sort((a, b) => a.due.getTime() - b.due.getTime() || rank(a) - rank(b))
    .flatMap((card) => kanjiByCardKey.get(card.cardKey) ?? [])
    .slice(0, MAX_SESSION_QUESTIONS)
  const room = Math.min(
    MAX_SESSION_QUESTIONS - dueKanji.length,
    remainingNewKanjiQuota(kanjiCards, now),
  )
  return [...dueKanji, ...newKanji(kanji, kanjiCards).slice(0, room)]
}

function remainingNewKanjiQuota(kanjiCards: readonly Card[], now: Date): number {
  const answeredToday = kanjiCards.filter((card) => isFirstAnsweredToday(card, now)).length
  return Math.max(0, DAILY_NEW_KANJI_QUOTA - answeredToday)
}

// A card exists from its first answer and counts every answer: with a single one, that answer is
// its last review. A card cannot be answered twice on a study day: D27 schedules it on a later one.
function isFirstAnsweredToday(card: Card, now: Date): boolean {
  return card.reps === 1 && studyDay(card.lastReview) === studyDay(now)
}

/** Kanji never answered (no card yet), in introduction order. */
function newKanji<K extends SessionKanji>(kanji: readonly K[], kanjiCards: readonly Card[]): K[] {
  const answered = new Set(kanjiCards.map((card) => card.cardKey))
  return kanji
    .filter((entry) => !answered.has(kanjiMeaningCardKey(entry.character)))
    .sort((a, b) => a.introductionRank - b.introductionRank)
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
