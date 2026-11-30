import { describe, expect, it } from 'vitest'
import type { Card } from '../card.ts'
import {
  composeSession,
  DAILY_NEW_KANJI_QUOTA,
  MAX_SESSION_QUESTIONS,
  shuffle,
} from '../session.ts'

/** Distinct characters, listed in introduction order. */
const CHARACTERS = Array.from({ length: 80 }, (_, index) => String.fromCodePoint(0x4e00 + index))
const KANJI = kanjiList(CHARACTERS)

// Evening of study day 2026-11-29.
const NOW = new Date(2026, 10, 29, 20, 0)
const YESTERDAY = new Date(2026, 10, 28, 20, 0)

function kanjiList(
  characters: readonly string[],
): { character: string; introductionRank: number }[] {
  return characters.map((character, index) => ({ character, introductionRank: index + 1 }))
}

function character(index: number): string {
  const found = CHARACTERS[index]
  if (found === undefined) throw new Error(`no character at index ${index}`)
  return found
}

function card(cardKey: string, fields: Partial<Card> = {}): Card {
  return {
    cardKey,
    state: 'review',
    due: new Date(2026, 10, 30, 20, 0),
    stability: 1,
    difficulty: 5,
    scheduledDays: 1,
    learningSteps: 0,
    reps: 2,
    lapses: 0,
    lastReview: YESTERDAY,
    lastRating: 'Good',
    ...fields,
  }
}

function kanjiCard(index: number, fields: Partial<Card> = {}): Card {
  return card(`kanji:${character(index)}:meaning`, fields)
}

/** A kanji card due at `due`, answered on an earlier day. */
function dueCard(index: number, due: Date): Card {
  return kanjiCard(index, { due })
}

/** A kanji card answered for the first time at `answeredAt`. */
function firstAnsweredCard(index: number, answeredAt: Date): Card {
  return kanjiCard(index, { reps: 1, lastReview: answeredAt, due: new Date(2026, 11, 2, 20, 0) })
}

function sessionCharacters(...args: Parameters<typeof composeSession>): string[] {
  return composeSession(...args).map((entry) => entry.character)
}

describe('composeSession', () => {
  it('takes 20 new kanji in introduction order when nothing was answered yet', () => {
    expect(DAILY_NEW_KANJI_QUOTA).toBe(20)
    expect(sessionCharacters(KANJI, [], NOW)).toEqual(CHARACTERS.slice(0, 20))
  })

  it('follows the introduction rank, not the input order', () => {
    expect(sessionCharacters([...KANJI].reverse(), [], NOW)).toEqual(CHARACTERS.slice(0, 20))
  })

  it('puts the due reviews first, the most overdue first', () => {
    const cards = [
      dueCard(40, new Date(2026, 10, 28, 9, 0)),
      dueCard(41, new Date(2026, 10, 25, 9, 0)),
      dueCard(42, new Date(2026, 10, 29, 23, 0)),
    ]

    expect(sessionCharacters(KANJI, cards, NOW).slice(0, 3)).toEqual([
      character(41),
      character(40),
      character(42),
    ])
  })

  it('breaks due date ties by introduction order', () => {
    const sameDue = new Date(2026, 10, 28, 19, 0)
    const cards = [dueCard(5, sameDue), dueCard(3, sameDue)]

    expect(sessionCharacters(KANJI, cards, NOW).slice(0, 2)).toEqual([character(3), character(5)])
  })

  it('adds the remaining daily quota of new kanji after the due reviews', () => {
    const cards = [dueCard(0, YESTERDAY), dueCard(1, YESTERDAY)]

    expect(sessionCharacters(KANJI, cards, NOW)).toEqual([
      character(0),
      character(1),
      ...CHARACTERS.slice(2, 22),
    ])
  })

  it('leaves out the cards not due yet', () => {
    const cards = [kanjiCard(0, { due: new Date(2026, 10, 30, 4, 0) })]

    expect(sessionCharacters(KANJI, cards, NOW)).toEqual(CHARACTERS.slice(1, 21))
  })

  it('takes a card due before the 4 a.m. rollover as due today', () => {
    const cards = [kanjiCard(0, { due: new Date(2026, 10, 30, 3, 59) })]

    expect(sessionCharacters(KANJI, cards, NOW)[0]).toBe(character(0))
  })

  it('takes the new kanji from those with no card yet', () => {
    const cards = [kanjiCard(0), kanjiCard(2)]

    expect(sessionCharacters(KANJI, cards, NOW)).toEqual([character(1), ...CHARACTERS.slice(3, 22)])
  })

  it('deducts the kanji first answered today from the daily quota', () => {
    const cards = [
      firstAnsweredCard(0, new Date(2026, 10, 29, 9, 0)),
      firstAnsweredCard(1, new Date(2026, 10, 29, 9, 1)),
    ]

    expect(sessionCharacters(KANJI, cards, NOW)).toEqual(CHARACTERS.slice(2, 20))
  })

  it('does not deduct a due card reviewed today from the quota', () => {
    const cards = [kanjiCard(0, { reps: 3, lastReview: new Date(2026, 10, 29, 9, 0) })]

    expect(sessionCharacters(KANJI, cards, NOW)).toHaveLength(20)
  })

  it('does not deduct the kanji first answered on an earlier study day', () => {
    // 3:59 a.m. still belongs to study day 2026-11-28.
    const cards = [firstAnsweredCard(0, new Date(2026, 10, 29, 3, 59))]

    expect(sessionCharacters(KANJI, cards, NOW)).toHaveLength(20)
  })

  it('counts a first answer after midnight for the study day before 4 a.m.', () => {
    const lateNight = new Date(2026, 10, 30, 1, 0)
    const cards = [firstAnsweredCard(0, new Date(2026, 10, 29, 22, 0))]

    expect(sessionCharacters(KANJI, cards, lateNight)).toHaveLength(19)
  })

  it('adds no new kanji once the daily quota is used up', () => {
    const answeredToday = Array.from({ length: 20 }, (_, index) =>
      firstAnsweredCard(index, new Date(2026, 10, 29, 9, 0)),
    )
    const due = dueCard(30, YESTERDAY)

    expect(sessionCharacters(KANJI, [...answeredToday, due], NOW)).toEqual([character(30)])
  })

  it('is empty when nothing is due and the daily quota is used up', () => {
    const answeredToday = Array.from({ length: 20 }, (_, index) =>
      firstAnsweredCard(index, new Date(2026, 10, 29, 9, 0)),
    )

    expect(composeSession(KANJI, answeredToday, NOW)).toEqual([])
  })

  it('caps the session at 50 questions, the due reviews filling it first', () => {
    expect(MAX_SESSION_QUESTIONS).toBe(50)
    const due = Array.from({ length: 40 }, (_, index) => dueCard(index, YESTERDAY))

    expect(sessionCharacters(KANJI, due, NOW)).toEqual(CHARACTERS.slice(0, 50))
  })

  it('keeps the most overdue reviews when more than 50 are due', () => {
    const due = Array.from({ length: 60 }, (_, index) =>
      dueCard(index, new Date(2026, 10, 28, 0, 60 - index)),
    )

    expect(sessionCharacters(KANJI, due, NOW)).toEqual(CHARACTERS.slice(10, 60).reverse())
  })

  it('ignores the cards of other kinds', () => {
    const cards = [
      card('word:1:jp_fr', { due: YESTERDAY }),
      card('word:2:jp_fr', { reps: 1, lastReview: new Date(2026, 10, 29, 9, 0) }),
    ]

    expect(sessionCharacters(KANJI, cards, NOW)).toEqual(CHARACTERS.slice(0, 20))
  })

  it('returns fewer new kanji when fewer are left to learn', () => {
    const kanji = kanjiList(CHARACTERS.slice(0, 3))

    expect(sessionCharacters(kanji, [kanjiCard(1)], NOW)).toEqual([character(0), character(2)])
  })
})

describe('shuffle', () => {
  it('draws each position from the random source', () => {
    // Fisher-Yates from the end: a zero draw swaps each position with the first one.
    expect(shuffle(['a', 'b', 'c', 'd'], () => 0)).toEqual(['b', 'c', 'd', 'a'])
  })

  it('keeps the order when each draw picks the current position', () => {
    expect(shuffle(['a', 'b', 'c', 'd'], () => 0.999)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('returns a new array and leaves the input untouched', () => {
    const items = ['a', 'b', 'c']

    expect(shuffle(items, () => 0)).not.toBe(items)
    expect(items).toEqual(['a', 'b', 'c'])
  })
})
